import test from "node:test";
import assert from "node:assert/strict";
import { freshState } from "../site/curriculum.js";
import { validateState, carryForward, addToPlan, today, addDays, statistics } from "../site/model.js";
import { mergeStates } from "../site/sync.js";
import { companyDefaults, emptyPrep, addQuestion, getTask, companyStats, exportCompany, importResearch } from "../site/companies.js";
import { CATEGORIES } from "../site/design-catalog.js";
import { TOPICS, PROBLEMS, ITEMS, GROUP, ensureItem, recordOf, view, dashboard, phases, movePhase, recommend,
  setUnderstanding, logDesignTime, linkQuestionToDesign, exportDesign, importDesign, emptyDesign, progressOf } from "../site/design.js";

test("catalog contains every requested topic and problem once, with resolvable prerequisites", () => {
  const counts = Object.fromEntries(CATEGORIES.flatMap(c => c.groups.map(g => [g.id, g.topics.length])));
  assert.deepEqual(counts, { ood: 12, principles: 10, creational: 5, structural: 7, behavioral: 11, concurrency: 18, networking: 10,
    apis: 13, scalability: 11, lb: 8, databases: 25, caching: 18, messaging: 15, ds: 23, dsp: 18, reliability: 14, ratelimit: 7,
    architecture: 12, observability: 9, method: 17, ai: 21 });
  assert.equal(PROBLEMS.filter(p => p.problemType === "LLD").length, 12);
  assert.equal(PROBLEMS.filter(p => p.problemType === "HLD").length, 16);
  assert.equal(ITEMS.size, TOPICS.length + PROBLEMS.length, "Ids are unique");
  for (const t of TOPICS) for (const id of t.prerequisites) assert(ITEMS.has(id));
  for (const p of PROBLEMS) for (const id of p.related) assert(ITEMS.has(id));
  assert(ITEMS.has("sdp-hld-pdf-to-markdown-service") && ITEMS.has("sd-creational-singleton"));
});

test("legacy workspaces validate and everything starts Not Started / Not Learned", () => {
  const s = validateState(freshState());
  assert.equal(s.systemDesign, undefined);
  for (const x of [...TOPICS, ...PROBLEMS]) {
    const r = recordOf(s, x.id);
    assert.equal(r.status, "TODO"); assert.equal(r.understanding, "Not Learned");
  }
  const d = dashboard(s);
  assert.equal(d.theory.done, 0); assert.equal(d.practical.total, 28); assert.equal(d.minutes, 0);
  assert.equal(recommend(s), "sd-ood-classes-and-objects");
  assert.equal(s.systemDesign, undefined, "Reading does not create state");
});

test("Completed is not Mastered; mastery needs completion and all checks", () => {
  const s = freshState(), r = ensureItem(s, "sd-ds-raft");
  assert.throws(() => setUnderstanding(r, "Mastered"), /Mastered requires/);
  r.status = "DONE";
  assert.throws(() => setUnderstanding(r, "Mastered"), /Mastered requires/);
  r.masteryChecks = [true, true, true, true];
  setUnderstanding(r, "Mastered");
  const d = dashboard(s);
  assert.equal(d.theory.done, 1); assert.equal(d.theory.mastered, 1);
  validateState(s);
  r.understanding = "Mastered"; r.status = "IN PROGRESS";
  assert.throws(() => validateState(s));
});

test("time logs start an item and count in statistics; overrides are stored only when changed", () => {
  const s = freshState();
  logDesignTime(s, "sdp-lld-parking-lot", today(), 30);
  const r = recordOf(s, "sdp-lld-parking-lot");
  assert.equal(r.status, "IN PROGRESS"); assert.equal(r.started, today());
  assert.equal(statistics(s).activity[today()], 30);
  assert.equal(view(s, "sdp-lld-parking-lot").difficulty, "Beginner");
  r.difficulty = "Advanced";
  assert.equal(view(s, "sdp-lld-parking-lot").difficulty, "Advanced");
  validateState(s);
});

test("phases are reorderable and never gate later topics", () => {
  const s = freshState();
  const before = phases(s).map(p => p.id);
  movePhase(s, before[0], 1);
  assert.deepEqual(phases(s).map(p => p.id).slice(0, 2), [before[1], before[0]]);
  ensureItem(s, "sd-ai-kv-cache").status = "DONE";
  assert.equal(progressOf(s, GROUP.get("ai").topicIds).done, 1);
  validateState(s);
});

test("mixed planner items merge, validate and carry forward", () => {
  const s = freshState(), date = today();
  addToPlan(s, date, { problemId: 1, kind: "new", minutes: 20 });
  addToPlan(s, date, { designId: "sd-ds-cap-theorem", kind: "new", minutes: 30 });
  addToPlan(s, date, { designId: "sd-ds-cap-theorem", kind: "new", minutes: 15 });
  assert.equal(s.plans[date].length, 2);
  assert.equal(s.plans[date][1].minutes, 45);
  validateState(s);
  carryForward(s, date);
  assert.equal(s.plans[addDays(date, 1)].length, 2);
  s.plans[date] = [{ designId: "sd-nope", kind: "new", minutes: 5, done: false }];
  assert.throws(() => validateState(s));
});

test("sync merges System Design records created and logged on two devices", () => {
  const base = freshState();
  const local = structuredClone(base), remote = structuredClone(base);
  ensureItem(local, "sd-ds-raft").notes = "local note";
  logDesignTime(local, "sdp-hld-url-shortener", "2026-01-01", 20);
  ensureItem(remote, "sd-ds-paxos").status = "IN PROGRESS";
  logDesignTime(remote, "sdp-hld-url-shortener", "2026-01-02", 10);
  const merged = mergeStates(base, local, remote);
  assert.equal(recordOf(merged, "sd-ds-raft").notes, "local note");
  assert.equal(recordOf(merged, "sd-ds-paxos").status, "IN PROGRESS");
  assert.deepEqual(recordOf(merged, "sdp-hld-url-shortener").sessions.map(x => x.minutes).sort(), [10, 20]);
  validateState(merged);

  const next = structuredClone(merged), a = structuredClone(merged), b = structuredClone(merged);
  logDesignTime(a, "sdp-hld-url-shortener", "2026-01-03", 5);
  logDesignTime(b, "sdp-hld-url-shortener", "2026-01-04", 7);
  assert.equal(recordOf(mergeStates(next, a, b), "sdp-hld-url-shortener").sessions.length, 4);
});

test("company questions link to practical problems and share progress", () => {
  const s = freshState(); s.companyPrep = emptyPrep();
  const c = companyDefaults("Example AI"), other = companyDefaults("Other");
  s.companyPrep.companies.push(c, other);
  addQuestion(s, c, { title: "Design an LLM inference service", category: "System Design" });
  const q = c.questions[0], task = getTask(s, q);
  task.status = "IN PROGRESS"; task.notes = "Batching first"; task.sessions.push({ date: "2026-01-01", minutes: 40 });
  linkQuestionToDesign(s, q, "sdp-hld-llm-inference-service");
  assert.equal(q.designId, "sdp-hld-llm-inference-service");
  assert.equal(s.companyPrep.tasks.length, 0);
  const rec = recordOf(s, "sdp-hld-llm-inference-service");
  assert.equal(rec.status, "IN PROGRESS"); assert.equal(rec.notes, "Batching first"); assert.equal(rec.sessions[0].minutes, 40);
  assert.equal(getTask(s, q), rec);
  addQuestion(s, other, { title: "LLM serving", category: "System Design", designId: "sdp-hld-llm-inference-service" });
  rec.status = "DONE";
  assert.equal(companyStats(s, c).done, 1); assert.equal(companyStats(s, other).done, 1);
  validateState(s);

  const exported = JSON.parse(JSON.stringify(exportCompany(s, c)));
  const target = freshState(); target.companyPrep = emptyPrep();
  importResearch(target, exported, null);
  assert.equal(recordOf(target, "sdp-hld-llm-inference-service").notes, "Batching first");
  validateState(target);
});

test("System Design export/import replaces only the module and keeps references valid", () => {
  const s = freshState();
  ensureItem(s, "sd-caching-redis").notes = "Redis";
  const exported = JSON.parse(JSON.stringify(exportDesign(s)));
  const target = freshState();
  target.plans[today()] = [{ designId: "sdp-hld-dropbox", kind: "new", minutes: 30, done: false }];
  target.problems[0].notes = "keep";
  importDesign(target, exported);
  assert.equal(recordOf(target, "sd-caching-redis").notes, "Redis");
  assert.equal(target.problems[0].notes, "keep");
  validateState(target);
  assert.throws(() => importDesign(target, { format: "other" }));
  assert.equal(emptyDesign().resources.length, 6);
});
