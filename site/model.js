import { validateCompanyPrep, preserveLinkedProblem, validateDiagrams } from "./companies.js";
import { validateSystemDesign, designSessions, findRecord, ensureItem, plannedKey } from "./design.js";
export const STATUSES = ["TODO", "IN PROGRESS", "DONE", "REVIEW"];
export const INDEPENDENCE = ["Not Attempted", "Independently Solved", "Minor Hint", "Major Hint", "Solution Needed"];
export const UNDERSTANDING = ["Not Learned", "Familiar", "Understood", "Can Solve Independently", "Mastered"];
export const completed = p => p.status === "DONE" || p.status === "REVIEW";
export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
export function addDays(date, amount) {
  const d = new Date(`${date}T12:00:00`);
  d.setDate(d.getDate() + amount);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export const attempted = p => p.status !== "TODO" || (p.attempts ?? 0) > 0 || !!p.started;
export const minutesFor = (state, id) => (state.problems.find(p => p.id === id)?.historicalMinutes ?? 0)
  + state.sessions.filter(s => s.problemId === id).reduce((a, s) => a + s.minutes, 0);
export function statistics(state, date = today()) {
  const all = state.problems, done = all.filter(completed);
  const activity = {};
  for (const s of [...state.sessions, ...designSessions(state)]) activity[s.date] = (activity[s.date] || 0) + s.minutes;
  let cursor = activity[date] ? date : addDays(date, -1), streak = 0;
  while (activity[cursor] > 0) { streak++; cursor = addDays(cursor, -1); }
  const rank = new Map(state.topics.map((t, i) => [t.id, i]));
  const ordered = [...all].sort((a, b) => rank.get(a.topicId) - rank.get(b.topicId));
  const next = ordered.find(p => p.status === "IN PROGRESS") || ordered.find(p => p.status === "TODO");
  return {
    total: all.length, done: done.length,
    mastered: done.filter(p => p.understanding === "Mastered").length,
    independent: done.filter(p => p.independence === "Independently Solved").length,
    hints: done.filter(p => p.assistanceKnown || ["Minor Hint", "Major Hint", "Solution Needed"].includes(p.independence)).length,
    due: all.filter(p => p.reviewRequired && p.nextReview && p.nextReview <= date).length,
    unscheduled: all.filter(p => p.reviewRequired && !p.nextReview).length,
    totalMinutes: all.reduce((a, p) => a + minutesFor(state, p.id), 0),
    streak, activity, next,
    undatedCompleted: done.filter(p => !p.completed).length
  };
}
export function startAttempt(p, date = today()) {
  if (!p.started) p.started = date;
  if (!completed(p)) p.status = "IN PROGRESS";
  p.attempts = (p.attempts ?? 0) + 1;
  if (p.independence === "Not Attempted") p.independence = null;
}
export function queueReview(state, p, date = today()) {
  p.reviewRequired = true;
  if (completed(p)) p.status = "REVIEW";
  if (!p.nextReview) {
    p.reviewStage = Math.max(0, p.reviewStage);
    p.nextReview = addDays(date, state.settings.intervals[p.reviewStage]);
  }
}
export function recordReview(state, p, result, date = today(), note = "") {
  if (!["again", "hard", "good", "easy"].includes(result)) throw new Error("Choose a review outcome.");
  const intervals = state.settings.intervals;
  let stage = p.reviewStage;
  if (result === "again") stage = 0;
  if (result === "hard") stage = Math.max(0, stage);
  if (result === "good") stage = Math.min(intervals.length - 1, stage + 1);
  if (result === "easy") stage = Math.min(intervals.length - 1, stage + 2);
  stage = Math.max(0, Math.min(intervals.length - 1, stage));
  p.reviewStage = stage;
  p.reviewRequired = true;
  p.nextReview = addDays(date, intervals[stage]);
  p.attempts = (p.attempts ?? 0) + 1;
  if (completed(p)) p.status = ["again", "hard"].includes(result) ? "REVIEW" : "DONE";
  if (["again", "hard"].includes(result) && p.understanding === "Mastered") {
    p.understanding = "Understood";
    p.masteryChecks = [false, false, false, false];
  }
  p.reviews.push({ date, result, note, nextReview: p.nextReview, interval: intervals[stage] });
}
export function carryForward(state, from) {
  const to = addDays(from, 1);
  const remaining = (state.plans[from] || []).filter(x => !x.done);
  state.plans[to] ||= [];
  for (const item of remaining) {
    const existing = state.plans[to].find(x => plannedKey(x) === plannedKey(item) && x.kind === item.kind);
    if (existing) { existing.minutes += item.minutes; existing.done = false; }
    else state.plans[to].push({ ...item });
  }
  state.plans[from] = (state.plans[from] || []).filter(x => x.done);
  return to;
}
export function addToPlan(state, date, item) {
  const kind = item.kind, minutes = item.minutes;
  if (!["new", "review"].includes(kind) || !Number.isSafeInteger(minutes) || minutes < 0 || minutes > 1440) throw new Error("Invalid plan item.");
  const entry = item.designId ? { designId: item.designId, kind, minutes, done: false } : { problemId: item.problemId, kind, minutes, done: false };
  if (entry.designId) ensureItem(state, entry.designId);
  state.plans[date] ||= [];
  const existing = state.plans[date].find(x => plannedKey(x) === plannedKey(entry) && x.kind === kind);
  if (existing) { existing.minutes = Math.min(1440, existing.minutes + minutes); return existing; }
  state.plans[date].push(entry);
  return entry;
}
export function deleteProblem(state, id) {
  preserveLinkedProblem(state, id);
  state.problems = state.problems.filter(p => p.id !== id);
  state.sessions = state.sessions.filter(s => s.problemId !== id);
  for (const date of Object.keys(state.plans))
    state.plans[date] = state.plans[date].filter(p => p.problemId !== id);
}

const object = x => x && typeof x === "object" && !Array.isArray(x);
const dateOK = x => typeof x === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x)
  && !Number.isNaN(Date.parse(`${x}T12:00:00Z`)) && new Date(`${x}T12:00:00Z`).toISOString().slice(0, 10) === x;
const nonnegative = x => Number.isSafeInteger(x) && x >= 0;
const optionalDate = x => x === null || dateOK(x);
const safeText = x => typeof x === "string" && x.length <= 100000;
function requireThat(condition, message) { if (!condition) throw new Error(message); }
export function validateState(input) {
  requireThat(object(input) && input.version === 1, "Unsupported JSON format. Use a tracker JSON export.");
  const s = structuredClone(input);
  requireThat(Array.isArray(s.topics) && s.topics.length > 0 && s.topics.length <= 100, "Invalid topics.");
  const topicIds = new Set();
  for (const t of s.topics) {
    requireThat(object(t) && typeof t.id === "string" && /^topic-[a-z0-9-]+$/.test(t.id) && !topicIds.has(t.id), "Invalid topic ID.");
    topicIds.add(t.id);
    requireThat(safeText(t.name) && t.name.trim() && optionalDate(t.start) && (t.days === null || nonnegative(t.days)), "Invalid topic schedule.");
    requireThat(Array.isArray(t.patterns) && t.patterns.every(safeText) && Array.isArray(t.theory) && t.theory.every(safeText) && safeText(t.note), "Invalid topic description.");
  }
  requireThat(object(s.settings) && nonnegative(s.settings.dailyMinutes) && s.settings.dailyMinutes <= 1440, "Daily goal must be 0–1440 minutes.");
  const iv = s.settings.intervals;
  requireThat(Array.isArray(iv) && iv.length > 0 && iv.length <= 20
    && iv.every((v, i) => Number.isSafeInteger(v) && v > 0 && v <= 3650 && (!i || v > iv[i - 1])), "Review intervals must be increasing positive whole days.");
  requireThat(Array.isArray(s.problems) && s.problems.length <= 5000, "Invalid problem list.");
  const ids = new Set();
  for (const p of s.problems) {
    requireThat(object(p) && Number.isSafeInteger(p.id) && p.id > 0 && !ids.has(p.id), "Problem IDs must be unique positive integers.");
    ids.add(p.id);
    requireThat(topicIds.has(p.topicId) && STATUSES.includes(p.status) && ["E", "M", "H"].includes(p.difficulty), "Invalid problem topic, status, or difficulty.");
    requireThat(["title", "pattern", "group", "notes", "mistakes", "timeComplexity", "spaceComplexity"].every(k => safeText(p[k])) && p.title.trim(), "Invalid problem text.");
    requireThat(["description", "solution", "followUps", "designDecisions", "tradeOffs"].every(k => p[k] === undefined || safeText(p[k])), "Invalid solution notes.");
    if (p.diagrams !== undefined) validateDiagrams(p.diagrams);
    requireThat(typeof p.url === "string" && /^https:\/\/leetcode\.com\/problems\/[a-z0-9-]+\/?$/.test(p.url), "Use a direct HTTPS LeetCode problem link.");
    requireThat(p.priority === null || ["High", "Medium", "Low"].includes(p.priority), "Invalid priority.");
    requireThat(p.independence === null || INDEPENDENCE.includes(p.independence), "Invalid independence level.");
    requireThat(p.understanding === null || UNDERSTANDING.includes(p.understanding), "Invalid understanding level.");
    requireThat(optionalDate(p.started) && optionalDate(p.completed) && optionalDate(p.nextReview), "Invalid problem date.");
    requireThat(!p.started || !p.completed || p.started <= p.completed, "Completion cannot be before the start date.");
    requireThat((p.attempts === null || nonnegative(p.attempts)) && (p.historicalMinutes === null || nonnegative(p.historicalMinutes)), "Attempts and minutes must be nonnegative integers.");
    requireThat(typeof p.assistanceKnown === "boolean" && typeof p.reviewRequired === "boolean", "Invalid review flags.");
    requireThat(Number.isSafeInteger(p.reviewStage) && p.reviewStage >= -1 && p.reviewStage < iv.length, "Invalid review stage.");
    requireThat(Array.isArray(p.masteryChecks) && p.masteryChecks.length === 4 && p.masteryChecks.every(v => typeof v === "boolean"), "Invalid mastery checks.");
    requireThat(p.understanding !== "Mastered" || (completed(p) && p.masteryChecks.every(Boolean)), "Mastery requires completion and all four mastery checks.");
    requireThat(Array.isArray(p.reviews) && p.reviews.every(r => object(r) && dateOK(r.date)
      && ["again", "hard", "good", "easy"].includes(r.result) && safeText(r.note)
      && dateOK(r.nextReview) && nonnegative(r.interval) && r.interval > 0), "Invalid review history.");
  }
  requireThat(Array.isArray(s.sessions) && s.sessions.every(x => object(x) && ids.has(x.problemId)
    && dateOK(x.date) && Number.isSafeInteger(x.minutes) && x.minutes > 0 && x.minutes <= 1440), "Invalid study sessions.");
  requireThat(object(s.plans) && Object.entries(s.plans).every(([date, items]) => dateOK(date)
    && Array.isArray(items) && items.every(x => object(x)
      && (x.designId === undefined ? ids.has(x.problemId) : x.problemId === undefined && !!findRecord(s, x.designId))
      && ["new", "review"].includes(x.kind) && nonnegative(x.minutes) && x.minutes <= 1440 && typeof x.done === "boolean")), "Invalid daily plans.");
  requireThat(object(s.dailyGoals) && Object.entries(s.dailyGoals).every(([d, m]) => dateOK(d) && nonnegative(m) && m <= 1440), "Invalid daily goals.");
  if (s.documents !== undefined) {
    requireThat(Array.isArray(s.documents) && s.documents.length <= 200, "Invalid notes library.");
    const documentIds = new Set();
    for (const doc of s.documents) {
      requireThat(object(doc) && typeof doc.id === "string" && /^doc-[a-z0-9-]+$/.test(doc.id) && !documentIds.has(doc.id), "Invalid document ID.");
      documentIds.add(doc.id);
      requireThat(doc.kind === undefined || ["reference", "problem", "archive", "guide"].includes(doc.kind), "Invalid document kind.");
      requireThat(safeText(doc.title) && doc.title.trim() && safeText(doc.source)
        && typeof doc.markdown === "string" && doc.markdown.length <= 500000, "Invalid document content.");
      requireThat(doc.topicId === null || topicIds.has(doc.topicId), "Invalid document topic.");
      requireThat(Array.isArray(doc.links) && doc.links.length <= 100 && doc.links.every(link => object(link)
        && Number.isSafeInteger(link.problemId) && link.problemId > 0 && safeText(link.heading)), "Invalid document links.");
    }
  }
  validateSystemDesign(s);
  validateCompanyPrep(s);
  return s;
}
export function csvExport(state) {
  const headers = ["ID", "Title", "URL", "Topic", "Pattern", "Difficulty", "Priority", "Status", "Independence",
    "Understanding", "Started", "Completed", "Minutes", "Attempts", "Time complexity", "Space complexity",
    "Notes", "Mistakes", "Review required", "Next review", "Review history"];
  const cell = value => {
    let text = String(value ?? "");
    if (/^[=+\-@\t\r]/.test(text)) text = "'" + text;
    return `"${text.replaceAll('"', '""')}"`;
  };
  const rows = state.problems.map(p => [p.id, p.title, p.url, state.topics.find(t => t.id === p.topicId)?.name,
    p.pattern, p.difficulty, p.priority, p.status, p.independence, p.understanding, p.started, p.completed,
    minutesFor(state, p.id), p.attempts, p.timeComplexity, p.spaceComplexity, p.notes, p.mistakes,
    p.reviewRequired, p.nextReview, JSON.stringify(p.reviews)]);
  return [headers, ...rows].map(row => row.map(cell).join(",")).join("\r\n");
}
