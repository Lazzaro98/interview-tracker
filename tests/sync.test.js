import test from "node:test";
import assert from "node:assert/strict";
import { freshState } from "../site/curriculum.js";
import { GitHubStore, SyncEngine, mergeStates, Conflict, equal } from "../site/sync.js";

test("merges independent problem edits, additions, deletion, and topic order", () => {
  const base = freshState(), local = structuredClone(base), remote = structuredClone(base);
  local.problems[0].notes = "Local notes";
  remote.problems[1].notes = "Cloud notes";
  remote.problems[0].mistakes = "Cloud mistake";
  local.problems.pop();
  remote.topics.reverse();
  const result = mergeStates(base, local, remote);
  assert.equal(result.problems[0].notes, "Local notes");
  assert.equal(result.problems[0].mistakes, "Cloud mistake");
  assert.equal(result.problems[1].notes, "Cloud notes");
  assert.equal(result.problems.length, 112);
  assert.deepEqual(result.topics, remote.topics);
  const added = structuredClone(base.problems[0]); added.id = 9999;
  local.problems.push(added);
  assert(mergeStates(base, local, remote).problems.some(p => p.id === 9999));
});

test("conflicting notes, delete versus edit, and dependent records never silently overwrite", () => {
  const base = freshState(), local = structuredClone(base), remote = structuredClone(base);
  local.problems[0].notes = "Local";
  remote.problems[0].notes = "Remote";
  assert.throws(() => mergeStates(base, local, remote), Conflict);
  local.problems.shift();
  assert.throws(() => mergeStates(base, local, remote), Conflict);
  remote.problems[0].notes = base.problems[0].notes;
  remote.sessions.push({ problemId: base.problems[0].id, minutes: 10, date: "2026-01-01" });
  assert.throws(() => mergeStates(base, local, remote), Conflict);
});

function fixture(base = freshState(), cloud = freshState()) {
  let local = structuredClone(base ?? freshState());
  let remote = cloud ? { state: structuredClone(cloud), sha: "one" } : null;
  let saved = 0, reported = [], remembered;
  const store = {
    async load() { return structuredClone(remote); },
    async save(state, sha) {
      assert.equal(sha, remote?.sha);
      saved++;
      remote = { state: structuredClone(state), sha: String(saved) };
      return remote.sha;
    }
  };
  const engine = new SyncEngine({
    store, base, read: () => local,
    apply: next => { local = structuredClone(next); },
    remember: next => { remembered = structuredClone(next); },
    report: (message, kind) => reported.push({ message, kind })
  });
  return { engine, store, get local() { return local; }, get remote() { return remote; },
    get saved() { return saved; }, get remembered() { return remembered; }, reported };
}
async function run(f, action) {
  try { await action(f); } finally { f.engine.stop(); }
}

test("new device downloads cloud progress without uploading an empty curriculum", async () => {
  const cloud = freshState(); cloud.problems[0].status = "DONE";
  await run(fixture(null, cloud), async f => {
    await f.engine.sync();
    assert.equal(f.local.problems[0].status, "DONE");
    assert.equal(f.saved, 0);
    assert.deepEqual(f.remembered, cloud);
  });
});

test("first connection to a legacy workspace adds its library without a false conflict or deleting guides", async () => {
  const cloud = freshState();
  cloud.problems[0].status = "DONE";
  cloud.documents = [{ id: "doc-example", title: "My guide", source: "Guide.md", topicId: null,
    markdown: "# Guide", links: [] }];
  await run(fixture(null, cloud), async f => {
    f.local.problems[0].status = "DONE";
    await f.engine.sync();
    assert.equal(f.engine.conflict, null);
    assert.deepEqual(f.local.documents, cloud.documents);
    assert.equal(f.saved, 0);
  });
  await run(fixture(null, cloud), async f => {
    f.local.problems[1].notes = "Unsent notes";
    await f.engine.sync();
    assert(f.engine.conflict);
    await f.engine.sync("local");
    assert.equal(f.remote.state.problems[1].notes, "Unsent notes");
    assert.deepEqual(f.remote.state.documents, cloud.documents);
  });
});

test("uploads local changes, avoids redundant commits, and pulls later edits", async () => {
  await run(fixture(), async f => {
    f.local.problems[0].notes = "Changed";
    await f.engine.sync();
    assert.equal(f.remote.state.problems[0].notes, "Changed");
    await f.engine.sync();
    assert.equal(f.saved, 1);
    f.remote.state.problems[1].notes = "Another device";
    await f.engine.sync();
    assert.equal(f.local.problems[1].notes, "Another device");
    assert.equal(f.saved, 1);
  });
});

test("offline errors and SHA races preserve unsent local changes", async () => {
  await run(fixture(), async f => {
    f.local.problems[0].notes = "Must survive";
    const original = f.store.load;
    f.store.load = async () => { throw new TypeError("Network failed"); };
    await f.engine.sync();
    assert.equal(f.local.problems[0].notes, "Must survive");
    assert.equal(f.remembered, undefined);
    f.store.load = original;
    const save = f.store.save;
    f.store.save = async () => { const error = new Error("race"); error.status = 409; throw error; };
    await f.engine.sync();
    assert.equal(f.remembered, undefined);
    f.remote.state.problems[1].notes = "Concurrent cloud update";
    f.store.save = save;
    await f.engine.sync();
    assert.equal(f.local.problems[1].notes, "Concurrent cloud update");
    assert.equal(f.remote.state.problems[0].notes, "Must survive");
  });
});

test("same-field conflicts pause and cloud choice explicitly resolves them", async () => {
  await run(fixture(), async f => {
    f.local.problems[0].notes = "Local";
    f.remote.state.problems[0].notes = "Cloud";
    await f.engine.sync();
    assert(f.engine.conflict);
    assert.equal(f.saved, 0);
    assert.equal(f.local.problems[0].notes, "Local");
    await f.engine.sync("cloud");
    assert.equal(f.local.problems[0].notes, "Cloud");
    assert.equal(f.engine.conflict, null);
  });
});

test("first connection with existing progress requires a choice and detects another cloud update", async () => {
  await run(fixture(null), async f => {
    f.local.problems[0].notes = "Existing progress";
    await f.engine.sync();
    assert(f.engine.conflict);
    f.remote.sha = "changed";
    await f.engine.sync("local");
    assert(f.engine.conflict);
    assert.equal(f.saved, 0);
    await f.engine.sync("local");
    assert.equal(f.remote.state.problems[0].notes, "Existing progress");
  });
});

test("editing while uploading cannot discard cloud fields or local changes", async () => {
  await run(fixture(), async f => {
    f.local.problems[0].notes = "Local before upload";
    f.remote.state.problems[1].notes = "Cloud before upload";
    const save = f.store.save;
    f.store.save = async (...args) => {
      const sha = await save(...args);
      f.local.problems[2].notes = "Typed during upload";
      return sha;
    };
    await f.engine.sync();
    assert.equal(f.remembered, undefined);
    f.store.save = save;
    await f.engine.sync();
    for (const s of [f.local, f.remote.state]) {
      assert.equal(s.problems[0].notes, "Local before upload");
      assert.equal(s.problems[1].notes, "Cloud before upload");
      assert.equal(s.problems[2].notes, "Typed during upload");
    }
  });
});

test("open editors defer remote application and disconnect cancels late results", async () => {
  await run(fixture(), async f => {
    f.remote.state.problems[0].notes = "Cloud";
    f.engine.canSync = () => false;
    await f.engine.sync();
    assert.equal(f.local.problems[0].notes, "");
    f.engine.canSync = () => true;
    const load = f.store.load;
    f.store.load = async () => { f.engine.stop(); return load(); };
    await f.engine.sync();
    assert.equal(f.local.problems[0].notes, "");
  });
});

test("GitHub transport uses SHA, preserves Unicode, rejects public repos and invalid data", async () => {
  const state = freshState(); state.problems[0].notes = "Vežbanje — 日本語";
  const calls = [];
  const fetcher = async (url, options) => {
    calls.push({ url, options });
    if (options.method === "PUT") return Response.json({ content: { sha: "next" } });
    if (url.includes("/contents/")) return Response.json({
      size: 100, sha: "before", encoding: "base64",
      content: Buffer.from(JSON.stringify(state)).toString("base64")
    });
    return Response.json({ private: true });
  };
  const store = new GitHubStore("test-only", fetcher);
  assert(equal((await store.load()).state, state));
  assert.equal(await store.save(state, "before"), "next");
  const body = JSON.parse(calls.at(-1).options.body);
  assert.equal(body.sha, "before");
  assert.deepEqual(JSON.parse(Buffer.from(body.content, "base64").toString()), state);
  assert(!JSON.stringify(body).includes("test-only"));
  assert.equal(calls.at(-1).options.headers.Authorization, "Bearer test-only");
  store.fetcher = async () => Response.json({ private: false });
  await assert.rejects(() => store.load(), /remain private/);
  store.fetcher = async url => Response.json(url.includes("/contents/")
    ? { size: 5, encoding: "base64", content: "e30=" } : { private: true });
  await assert.rejects(() => store.load(), /Unsupported JSON/);
});
