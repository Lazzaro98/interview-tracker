import { freshState } from "./curriculum.js";
import { validateState } from "./model.js";
import { emptyDesign, recordDefaults, ITEMS } from "./design.js";

export const SYNC_REPO = "Lazzaro98/interview-tracker-data";
const canonical = value => JSON.stringify(value, (_, v) =>
  v && !Array.isArray(v) && typeof v === "object"
    ? Object.fromEntries(Object.keys(v).sort().map(k => [k, v[k]])) : v);
export const equal = (a, b) => canonical(a) === canonical(b);
const object = v => v !== null && typeof v === "object" && !Array.isArray(v);

export class Conflict extends Error {
  constructor(path) { super(`Both devices changed ${path}. Choose which copy to keep.`); }
}

function merge(base, local, remote, path) {
  if (equal(local, remote)) return local;
  if (equal(local, base)) return remote;
  if (equal(remote, base)) return local;
  if (path === "workspace.companyPrep" && base === undefined && object(local) && object(remote))
    return merge({ companies: [], tasks: [] }, local, remote, path);
  if (path === "workspace.systemDesign" && base === undefined && object(local) && object(remote))
    return merge(emptyDesign(), local, remote, path);
  // The same topic/problem record created independently on two devices starts from catalog defaults.
  const created = path.match(/^workspace\.systemDesign\.(?:topics|problems)\[([a-z0-9-]+)\]$/);
  if (created && base === undefined && ITEMS.has(created[1]) && object(local) && object(remote))
    return merge(recordDefaults(created[1]), local, remote, path);
  // Study sessions logged on both devices are appended, not treated as a conflict.
  if (/^workspace\.systemDesign\..*\.sessions$/.test(path) && [base, local, remote].every(Array.isArray)
    && [local, remote].every(list => equal(list.slice(0, base.length), base)))
    return [...base, ...local.slice(base.length), ...remote.slice(base.length)];
  // A topic/problem first started on two devices keeps the earliest start date.
  if (/^workspace\.systemDesign\.(?:topics|problems)\[[a-z0-9-]+\]\.started$/.test(path) && base === null
    && [local, remote].every(v => typeof v === "string"))
    return local < remote ? local : remote;
  if (path.startsWith("workspace.companyPrep.") && path.endsWith(".updated")
    && [local, remote].every(v => typeof v === "string" && !Number.isNaN(Date.parse(v))))
    return Date.parse(local) > Date.parse(remote) ? local : remote;
  if (object(base) && object(local) && object(remote)) {
    return Object.fromEntries([...new Set([...Object.keys(base), ...Object.keys(local), ...Object.keys(remote)])]
      .map(k => [k, merge(base[k], local[k], remote[k], `${path}.${k}`)])
      .filter(([, v]) => v !== undefined));
  }
  if ((["workspace.problems", "workspace.topics", "workspace.documents"].includes(path)
    || (path.startsWith("workspace.companyPrep.") && /\.(companies|tasks|questions|interviews|experiences|sources|plan)$/.test(path))
    || /^workspace\.systemDesign\.(topics|problems|resources|phases|notes|mocks)$/.test(path))
    && [base, local, remote].every(Array.isArray)) {
    const ids = items => items.map(p => p.id);
    const baseIds = ids(base), localIds = ids(local), remoteIds = ids(remote);
    // Existing order changes on both devices need an explicit decision.
    const common = new Set(baseIds.filter(id => localIds.includes(id) && remoteIds.includes(id)));
    const order = merge(baseIds.filter(id => common.has(id)), localIds.filter(id => common.has(id)),
      remoteIds.filter(id => common.has(id)), `${path}.order`);
    const all = [...new Set([...order, ...remoteIds, ...localIds, ...baseIds])];
    return all.map(id => merge(base.find(p => p.id === id), local.find(p => p.id === id),
      remote.find(p => p.id === id), `${path}[${id}]`)).filter(p => p !== undefined);
  }
  throw new Conflict(path);
}

export function mergeStates(base, local, remote) {
  const result = merge(base, local, remote, "workspace");
  try { return validateState(result); }
  catch { throw new Conflict("related records (for example a deleted problem and its study logs)"); }
}

function encode(text) {
  return btoa(Array.from(new TextEncoder().encode(text), byte => String.fromCharCode(byte)).join(""));
}
function decode(text) {
  return new TextDecoder().decode(Uint8Array.from(atob(text.replace(/\s/g, "")), c => c.charCodeAt(0)));
}

export class GitHubStore {
  constructor(token, fetcher = fetch) {
    this.token = token;
    this.fetcher = fetcher.bind(globalThis);
    this.url = `https://api.github.com/repos/${SYNC_REPO}`;
  }
  async request(path, options = {}) {
    const response = await this.fetcher(this.url + path, {
      ...options, cache: "no-store", signal: AbortSignal.timeout(20000),
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${this.token}`,
        "X-GitHub-Api-Version": "2022-11-28",
        ...(options.body ? { "Content-Type": "application/json" } : {})
      }
    });
    if (response.ok) return response.json();
    const error = new Error(response.status === 401 ? "GitHub token expired or invalid. Reconnect in Data & settings."
      : response.status === 403 ? "GitHub denied access or rate-limited sync. Check Contents: Read and write permission; retry later."
      : response.status === 404 ? "Sync repository or file is unavailable. Check the token's selected repository."
      : [409, 422].includes(response.status) ? "The cloud copy changed during upload. Retrying safely."
      : `GitHub sync is unavailable (HTTP ${response.status}). Your changes remain on this device.`);
    error.status = response.status;
    throw error;
  }
  async load() {
    const repo = await this.request("");
    if (!repo.private) throw new Error("This sync store must remain private to avoid publishing personal notes.");
    try {
      const file = await this.request("/contents/progress.json?ref=main");
      if (file.encoding !== "base64" || file.size > 900000) throw new Error("Cloud data is too large or unsupported.");
      return { state: validateState(JSON.parse(decode(file.content))), sha: file.sha };
    } catch (error) {
      if (error.status === 404) return null;
      throw error;
    }
  }
  async save(state, sha) {
    const text = JSON.stringify(validateState(state));
    if (new TextEncoder().encode(text).length > 900000) throw new Error("Workspace exceeds the sync size limit. Export a JSON backup.");
    const result = await this.request("/contents/progress.json", {
      method: "PUT", body: JSON.stringify({
        message: "Sync interview progress", content: encode(text), branch: "main", ...(sha ? { sha } : {})
      })
    });
    return result.content.sha;
  }
}

export class SyncEngine {
  constructor({ store, read, apply, remember, base = null, canSync = () => true, report = () => {} }) {
    Object.assign(this, { store, read, apply, remember, base, canSync, report });
    this.busy = false;
    this.stopped = false;
    this.conflict = null;
    this.failures = 0;
  }
  schedule(delay = 2000) {
    if (this.stopped || this.conflict) return;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.sync(), delay);
  }
  stop() { this.stopped = true; clearTimeout(this.timer); }
  async sync(choice = null) {
    if (this.stopped || this.busy || (this.conflict && !choice)) return;
    clearTimeout(this.timer);
    if (!this.canSync()) {
      this.report("Waiting for editing to finish");
      this.schedule(3000); return;
    }
    this.busy = true;
    this.report("Syncing…");
    let delay = 30000;
    try {
      const local = validateState(this.read());
      const remote = await this.store.load();
      const withCloudLibrary = { ...local };
      for (const key of ["documents", "companyPrep", "systemDesign"])
        if (local[key] === undefined && remote?.state[key] !== undefined) withCloudLibrary[key] = remote.state[key];
      if (this.stopped) return;
      if (!equal(local, this.read()) || !this.canSync()) { delay = 1000; return; }
      let next;
      try {
        if (choice && this.conflict && remote?.sha === this.conflict.sha) {
          next = choice === "local" ? withCloudLibrary : remote.state;
        } else if (choice) {
          throw new Conflict("the cloud copy again since the conflict was shown");
        } else if (!remote) {
          if (this.base) throw new Error("Cloud file was removed. Sync paused; export a backup and reconnect.");
          next = local;
        } else if (this.base) {
          next = mergeStates(this.base, local, remote.state);
        } else if (equal(local, freshState()) || equal(withCloudLibrary, remote.state)) {
          next = remote.state;
        } else {
          throw new Conflict("the initial workspace (this device already has progress)");
        }
      } catch (error) {
        if (!(error instanceof Conflict)) throw error;
        this.conflict = { local, remote: remote?.state, sha: remote?.sha };
        this.report(error.message, "conflict"); return;
      }
      let sha = remote?.sha;
      if (!remote || !equal(next, remote.state)) sha = await this.store.save(next, sha);
      if (this.stopped) return;
      // Do not advance the baseline until remote changes have been applied locally.
      if (!equal(local, this.read()) || !this.canSync()) {
        delay = 1000; this.report("Local changes waiting to sync"); return;
      }
      if (!equal(next, local)) this.apply(next);
      this.remember(next, sha);
      this.base = structuredClone(next);
      this.conflict = null;
      this.failures = 0;
      if (!equal(next, this.read())) {
        delay = 1000;
        this.report("Local changes waiting to sync");
      } else {
        this.report("Synced · " + new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
      }
    } catch (error) {
      this.failures++;
      delay = Math.min(300000, 5000 * 2 ** Math.min(this.failures - 1, 6));
      if (choice && this.conflict) {
        this.report("Cloud changed or upload failed. Your copies are preserved; try your choice again.", "conflict");
      } else {
        this.report(error.status || error.message?.startsWith("Cloud") || error.message?.includes("sync")
          ? error.message : "Offline or sync unavailable. Local progress is safe; retrying automatically.", "error");
      }
    } finally {
      this.busy = false;
      this.schedule(delay);
    }
  }
}
