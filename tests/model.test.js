import { test } from "node:test";
import assert from "node:assert/strict";
import { freshState } from "../site/curriculum.js";
import { validateState, statistics, recordReview, queueReview, startAttempt, carryForward, deleteProblem, csvExport, addDays, minutesFor } from "../site/model.js";

test("curriculum contains all 100 unique problems in 14 ordered topics", () => {
  const state = validateState(freshState());
  assert.equal(state.problems.length, 100);
  assert.equal(state.topics.length, 14);
  assert.deepEqual(state.problems.slice(0, 7).map(p => p.id), [217, 242, 1, 49, 238, 128, 560]);
  assert.equal(state.problems.find(p => p.id === 380).url, "https://leetcode.com/problems/insert-delete-getrandom-o1/");
  assert.equal(state.problems.find(p => p.id === 167).url, "https://leetcode.com/problems/two-sum-ii-input-array-is-sorted/");
  assert.equal(statistics(state).done, 0);
});
test("completion, hints, independence, and mastery remain distinct", () => {
  const s = freshState();
  Object.assign(s.problems[0], { status: "DONE", independence: "Independently Solved", understanding: "Understood" });
  Object.assign(s.problems[1], { status: "REVIEW", assistanceKnown: true, reviewRequired: true });
  const stats = statistics(s, "2026-12-15");
  assert.equal(stats.done, 2);
  assert.equal(stats.mastered, 0);
  assert.equal(stats.independent, 1);
  assert.equal(stats.hints, 1);
  assert.equal(stats.due, 0);
  assert.equal(stats.unscheduled, 1);
  assert.equal(stats.undatedCompleted, 2);
});
test("unknown dates and time are not manufactured", () => {
  const s = freshState();
  s.problems[0].status = "DONE";
  const stats = statistics(s, "2026-12-15");
  assert.deepEqual(stats.activity, {});
  assert.equal(stats.streak, 0);
  assert.equal(stats.totalMinutes, 0);
  assert.equal(s.problems[0].completed, null);
});
test("study streak spans month boundaries and allows today not yet studied", () => {
  const s = freshState();
  s.sessions = ["2026-11-30", "2026-12-01", "2026-12-02"].map(date => ({ date, problemId: 217, minutes: 25 }));
  s.problems[0].historicalMinutes = 40;
  assert.equal(statistics(s, "2026-12-03").streak, 3);
  assert.equal(statistics(s, "2026-12-04").streak, 0);
  assert.equal(minutesFor(s, 217), 115);
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
});
test("review outcomes adapt intervals without granting mastery or inventing completion", () => {
  const s = freshState(), p = s.problems[0];
  p.status = "DONE"; queueReview(s, p, "2026-12-15");
  assert.equal(p.nextReview, "2026-12-16");
  recordReview(s, p, "good", "2026-12-16", "No hints.");
  assert.equal(p.nextReview, "2026-12-19");
  recordReview(s, p, "good", "2026-12-19");
  assert.equal(p.nextReview, "2026-12-26");
  recordReview(s, p, "easy", "2026-12-26");
  assert.equal(p.nextReview, "2027-01-25");
  recordReview(s, p, "again", "2027-01-25");
  assert.equal(p.nextReview, "2027-01-26");
  assert.equal(p.status, "REVIEW");
  assert.equal(p.completed, null);
  assert.equal(p.reviews.length, 4);
  assert.equal(p.understanding, "Not Learned");
  assert.equal(p.attempts, 4);
});
test("failed recall revokes a prior mastery claim", () => {
  const s = freshState(), p = s.problems[0];
  Object.assign(p, { status: "DONE", understanding: "Mastered", masteryChecks: [true, true, true, true] });
  recordReview(s, p, "hard", "2026-12-15");
  assert.equal(statistics(s).mastered, 0);
  validateState(s);
});
test("attempts are explicit actions", () => {
  const p = freshState().problems[0];
  startAttempt(p, "2026-12-15");
  assert.equal(p.started, "2026-12-15");
  assert.equal(p.attempts, 1);
  assert.equal(p.independence, null);
});
test("carry-over preserves finished items and merges unfinished same-kind items", () => {
  const s = freshState();
  s.plans["2026-12-15"] = [
    { problemId: 217, kind: "new", minutes: 20, done: false },
    { problemId: 242, kind: "review", minutes: 10, done: true }
  ];
  s.plans["2026-12-16"] = [{ problemId: 217, kind: "new", minutes: 10, done: false }];
  assert.equal(carryForward(s, "2026-12-15"), "2026-12-16");
  assert.equal(s.plans["2026-12-16"][0].minutes, 30);
  assert.equal(s.plans["2026-12-15"].length, 1);
  validateState(s);
});
test("invalid imports are rejected before mutation", () => {
  for (const change of [
    s => s.problems.push(s.problems[0]),
    s => s.problems[0].started = "2026-02-30",
    s => s.problems[0].url = "javascript:alert(1)",
    s => s.problems[0].understanding = "Mastered",
    s => s.problems[0].attempts = -1,
    s => s.settings.intervals = [1, 1, 3],
    s => s.plans.bad = [],
    s => s.sessions.push({ problemId: 999999, date: "2026-12-15", minutes: 20 })
  ]) { const s = freshState(); change(s); assert.throws(() => validateState(s)); }
});
test("delete removes references and CSV quotes text and neutralizes formulas", () => {
  const s = freshState();
  s.problems[0].notes = '=HYPERLINK("bad")';
  assert.match(csvExport(s), /'=HYPERLINK\(""bad""\)/);
  s.sessions.push({ problemId: 217, date: "2026-12-15", minutes: 20 });
  s.plans["2026-12-15"] = [{ problemId: 217, kind: "new", minutes: 20, done: false }];
  deleteProblem(s, 217);
  assert.equal(s.sessions.length, 0);
  assert.equal(s.plans["2026-12-15"].length, 0);
  validateState(s);
});
