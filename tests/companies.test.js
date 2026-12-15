import test from "node:test";
import assert from "node:assert/strict";
import { freshState, problemDefaults } from "../site/curriculum.js";
import { validateState, startAttempt, recordReview, deleteProblem } from "../site/model.js";
import { emptyPrep, companyDefaults, addQuestion, getTask, companyStats, exportCompany, importResearch, generatePlan, removeQuestion, linkNewCurriculumProblem, interviewedHere } from "../site/companies.js";
import { mergeStates, Conflict, SyncEngine } from "../site/sync.js";
import { allNotes } from "../site/notes.js";

function fixture() {
  const s = freshState();
  s.companyPrep = emptyPrep();
  s.companyPrep.companies.push(companyDefaults("One"), companyDefaults("Two"));
  return s;
}
test("company links share curriculum progress, reviews and solutions, but not source context", () => {
  const s = fixture(), [a, b] = s.companyPrep.companies;
  for (const c of [a, b]) addQuestion(s, c, { title: "LRU Cache", leetcodeId: 146 });
  assert.equal(s.companyPrep.tasks.length, 0);
  const p = getTask(s, a.questions[0]);
  startAttempt(p, "2026-12-15"); p.status = "DONE"; p.solution = "Shared solution";
  recordReview(s, p, "good", "2026-12-15");
  a.questions[0].companyNotes = "Only this company";
  assert.equal(getTask(s, b.questions[0]), p);
  assert.equal(s.problems.find(p => p.id === 146).attempts, 2);
  assert.equal(getTask(s, b.questions[0]).solution, "Shared solution");
  assert.equal(b.questions[0].companyNotes, "");
  validateState(s);
});
test("multi-part problems have independent progress and suggestions are not reported questions", () => {
  const s = fixture(), c = s.companyPrep.companies[0];
  addQuestion(s, c, { title: "Scheduling", description: "Unknown constraints", parts: [{ title: "Part 1" }, { title: "Part 2" }] });
  addQuestion(s, c, { title: "Practice", provenance: "Suggested practice", reliability: "Suggested Practice Question" });
  getTask(s, c.questions[0]).status = "DONE";
  assert.equal(getTask(s, c.questions[1]).status, "TODO");
  assert.equal(c.questions[0].group, "Scheduling");
  assert.equal(companyStats(s, c).reported, 2);
  assert.equal(companyStats(s, c).done, 1);
  validateState(s);
});
test("our firsthand questions count as attendance, another candidate's report does not", () => {
  const s = fixture(), c = s.companyPrep.companies[0];
  addQuestion(s, c, { title: "Reported HR question", reliability: "Firsthand Candidate Report" });
  assert.equal(interviewedHere(c), false);
  c.questions[0].provenance = "Our interview";
  assert.equal(interviewedHere(c), true);
});
test("shared custom LeetCode questions are not duplicated and reposts are not promoted", () => {
  const s = fixture(), [a, b] = s.companyPrep.companies;
  for (const c of [a, b]) addQuestion(s, c, { title: "External exercise", leetcodeId: 912,
    sources: [{ platform: "A", reportId: "same-report" }, { platform: "B", reportId: "same-report" }] });
  assert.equal(getTask(s, a.questions[0]), getTask(s, b.questions[0]));
  assert.equal(a.questions[0].reliability, "Unverified Report");
  addQuestion(s, a, { title: "External exercise", leetcodeId: 912, sources: [{ platform: "A", reportId: "same-report" }] });
  assert.equal(a.questions.length, 1);
  assert.equal(a.questions[0].sources.length, 2);
  validateState(s);
});
test("company exports preserve custom work and do not overwrite existing shared progress", () => {
  const s = fixture(), c = s.companyPrep.companies[0];
  addQuestion(s, c, { title: "LRU Cache", leetcodeId: 146 });
  addQuestion(s, c, { title: "Custom service", category: "System Design" });
  getTask(s, c.questions[1]).solution = "My decisions";
  const out = exportCompany(s, c), target = freshState();
  target.problems.find(p => p.id === 146).notes = "Newer canonical work";
  importResearch(target, out);
  assert.equal(target.problems.find(p => p.id === 146).notes, "Newer canonical work");
  assert.equal(target.companyPrep.tasks[0].solution, "My decisions");
  assert.throws(() => importResearch(target, out), /already exists/);
  validateState(target);
});
test("deleting a curriculum problem preserves linked company solutions, time and reviews", () => {
  const s = fixture(), c = s.companyPrep.companies[0];
  addQuestion(s, c, { title: "LRU", leetcodeId: 146 });
  const p = getTask(s, c.questions[0]); p.solution = "Keep this"; p.status = "DONE";
  recordReview(s, p, "hard", "2026-12-15");
  s.sessions.push({ problemId: 146, date: "2026-12-15", minutes: 20 });
  deleteProblem(s, 146);
  const t = getTask(s, c.questions[0]);
  assert.equal(t.solution, "Keep this");
  assert.equal(t.reviews.length, 1);
  assert.equal(t.sessions[0].minutes, 20);
  assert.equal(c.questions[0].curriculumId, null);
  validateState(s);
});
test("adding an existing company LeetCode task to curriculum promotes rather than resets progress", () => {
  const s = fixture(), c = s.companyPrep.companies[0];
  addQuestion(s, c, { title: "Sort an Array", leetcodeId: 912 });
  const task = getTask(s, c.questions[0]);
  task.status = "DONE"; task.solution = "Existing work"; task.attempts = 3;
  task.sessions.push({ date: "2026-12-15", minutes: 25 });
  const p = problemDefaults(912, "Sort an Array", "M", s.topics[0].id);
  s.problems.push(p); linkNewCurriculumProblem(s, p);
  assert.equal(getTask(s, c.questions[0]), p);
  assert.equal(p.solution, "Existing work"); assert.equal(p.attempts, 3);
  assert.equal(s.companyPrep.tasks.length, 0);
  assert.equal(s.sessions[0].minutes, 25);
  validateState(s);
});
test("date-based plans prioritize unfinished work and preserve existing items", () => {
  const s = fixture(), c = s.companyPrep.companies[0];
  addQuestion(s, c, { title: "Low", priority: "Low" });
  addQuestion(s, c, { title: "High", priority: "High" });
  generatePlan(s, c, "2026-12-18", "2026-12-15");
  assert.equal(c.plan[0].questionId, c.questions[1].id);
  c.plan[0].done = true;
  generatePlan(s, c, "2026-12-18", "2026-12-15");
  assert.equal(c.plan.length, 2);
  assert.equal(c.plan[0].done, true);
  assert(c.plan.every(x => x.date < "2026-12-18"));
  removeQuestion(c, c.questions[1].id);
  assert.equal(c.plan.length, 1);
  assert.throws(() => generatePlan(s, c, "2026-12-01", "2026-12-15"), /today or later/);
  validateState(s);
});
test("company data, source URLs, mastery and document references are validated", () => {
  const s = fixture(), c = s.companyPrep.companies[0];
  addQuestion(s, c, { title: "Test", sources: [{ url: "javascript:alert(1)" }] });
  assert.throws(() => validateState(s), /source/);
  c.questions[0].sources[0].url = "";
  getTask(s, c.questions[0]).understanding = "Mastered";
  assert.throws(() => validateState(s), /Mastery/);
  getTask(s, c.questions[0]).understanding = "Understood";
  c.documentIds = ["doc-missing"];
  assert.throws(() => validateState(s), /document/);
  assert.deepEqual(validateState(freshState()), freshState());
});
test("company-owned preparation moves out of the generic study library without deleting it", () => {
  const s = fixture();
  s.documents = [{ id: "doc-company", title: "Preparation", topicId: null, source: "Personal.md", markdown: "Preserved", links: [] }];
  s.companyPrep.companies[0].documentIds = ["doc-company"];
  assert.equal(allNotes(s).length, 0);
  assert.equal(validateState(s).documents[0].markdown, "Preserved");
});
test("company sync merges independent tasks and companies while rejecting same-field conflicts", () => {
  const base = fixture();
  for (const c of base.companyPrep.companies) addQuestion(base, c, { title: c.name });
  const local = structuredClone(base), remote = structuredClone(base);
  local.companyPrep.tasks[0].solution = "Local";
  remote.companyPrep.tasks[1].solution = "Remote";
  local.companyPrep.companies[0].notes = "Different field";
  remote.companyPrep.companies[0].role = "Engineer";
  local.companyPrep.companies[0].updated = "2026-12-15T01:00:00Z";
  remote.companyPrep.companies[0].updated = "2026-12-15T02:00:00Z";
  const merged = mergeStates(base, local, remote);
  assert.equal(merged.companyPrep.tasks[0].solution, "Local");
  assert.equal(merged.companyPrep.tasks[1].solution, "Remote");
  assert.equal(merged.companyPrep.companies[0].updated, "2026-12-15T02:00:00Z");
  remote.companyPrep.tasks[0].solution = "Conflict";
  assert.throws(() => mergeStates(base, local, remote), Conflict);
});
test("two devices can add their first companies independently", () => {
  const base = freshState(), local = structuredClone(base), remote = structuredClone(base);
  local.companyPrep = { companies: [companyDefaults("Local")], tasks: [] };
  remote.companyPrep = { companies: [companyDefaults("Remote")], tasks: [] };
  assert.equal(mergeStates(base, local, remote).companyPrep.companies.length, 2);
});
test("legacy device first connection receives private companies without false conflict", async () => {
  let local = freshState(); local.problems[0].status = "DONE";
  const cloud = structuredClone(local); cloud.companyPrep = emptyPrep(); cloud.companyPrep.companies.push(companyDefaults("Private"));
  const engine = new SyncEngine({ store: { load: async () => ({ state: cloud, sha: "one" }), save: async () => { throw new Error("No upload expected"); } },
    read: () => local, apply: next => local = next, remember() {}, report() {} });
  await engine.sync(); engine.stop();
  assert.equal(engine.conflict, null);
  assert.equal(local.companyPrep.companies[0].name, "Private");
});
