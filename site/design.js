import { CATEGORIES, PROBLEM_GROUPS, PHASES, RESOURCES, slug } from "./design-catalog.js";
import { completed, today } from "./model.js";

// Note: model.js imports this module too; model.js imports are only used inside functions.
export const SD_STATUS_LABEL = { "TODO": "Not Started", "IN PROGRESS": "In Progress", "DONE": "Completed", "REVIEW": "Needs Review" };
export const SD_STATUSES = Object.keys(SD_STATUS_LABEL);
export const SD_UNDERSTANDING = ["Not Learned", "Familiar", "Understood", "Can Explain Independently", "Can Apply Independently", "Mastered"];
export const LEVELS = ["Beginner", "Intermediate", "Advanced"];
export const PRIORITIES = ["High", "Medium", "Low"];
export const RESOURCE_TYPES = ["Book", "Course", "Article", "YouTube video", "Documentation", "Website"];
export const TOPIC_CHECKS = ["I can explain it without notes", "I can apply it in a design", "I can discuss its trade-offs", "I can answer follow-up questions"];
export const PROBLEM_CHECKS = ["I can drive the design end to end", "I can justify components and trade-offs", "I can estimate capacity and find bottlenecks", "I can handle follow-ups and failure scenarios"];
export const PATTERN_FIELDS = [["problem", "Problem it solves"], ["whenToUse", "When to use it"], ["whenNotToUse", "When not to use it"],
  ["implementation", "Implementation notes"], ["cppExample", "C++ example"], ["realWorld", "Real-world example"],
  ["advantages", "Advantages"], ["disadvantages", "Disadvantages"], ["related", "Related patterns"]];
export const DISTRIBUTED_FIELDS = [["problem", "Problem it solves"], ["howItWorks", "How it works"], ["guarantees", "Guarantees"],
  ["limitations", "Limitations"], ["tradeOffs", "Trade-offs"], ["failureScenarios", "Failure scenarios"], ["useCases", "Real-world use cases"]];
export const PROBLEM_FIELDS = [["requirements", "Requirements"], ["approach", "My approach"], ["architectureNotes", "Architecture notes"],
  ["apiDesign", "API design"], ["dataModel", "Data model"], ["cppImplementation", "C++ implementation (if applicable)"],
  ["designDecisions", "Design decisions"], ["tradeOffs", "Trade-offs"], ["failureScenarios", "Failure scenarios"],
  ["mistakes", "Mistakes"], ["followUps", "Interview follow-up questions"], ["notes", "Personal notes"]];
const TOPIC_MINUTES = { Beginner: 30, Intermediate: 45, Advanced: 60 }, PROBLEM_MINUTES = { Beginner: 90, Intermediate: 120, Advanced: 150 };

// ---------- Catalog index ----------
export const GROUPS = [], TOPICS = [], PROBLEMS = [];
const byKey = new Map();
for (const category of CATEGORIES) for (const g of category.groups) {
  const group = { id: g.id, name: g.name, category: category.id, page: category.page, kind: g.kind || null, topicIds: [] };
  GROUPS.push(group);
  for (const [title, description, extra = {}] of g.topics) {
    const topic = { id: `sd-${g.id}-${slug(title)}`, type: "topic", title, description, group: g.id, category: category.id,
      kind: group.kind, difficulty: extra.d || g.difficulty, priority: extra.p || g.priority, prerequisiteKeys: extra.pre || [] };
    TOPICS.push(topic); group.topicIds.push(topic.id); byKey.set(`${g.id}:${title}`, topic.id);
  }
}
for (const g of PROBLEM_GROUPS) for (const [title, description, related] of g.problems)
  PROBLEMS.push({ id: `sdp-${g.type.toLowerCase()}-${slug(title.replace(/^Design /, ""))}`, type: "problem", title, description,
    problemType: g.type, difficulty: g.level, priority: g.level === "Advanced" ? "Medium" : "High", relatedKeys: related });
const resolve = key => { const id = byKey.get(key); if (!id) throw new Error(`Unknown System Design reference: ${key}`); return id; };
for (const t of TOPICS) t.prerequisites = t.prerequisiteKeys.map(resolve);
for (const p of PROBLEMS) p.related = p.relatedKeys.map(resolve);
export const ITEMS = new Map([...TOPICS, ...PROBLEMS].map(x => [x.id, x]));
export const GROUP = new Map(GROUPS.map(g => [g.id, g]));
export const isTopic = id => id?.startsWith("sd-") && ITEMS.has(id);
export const isProblem = id => id?.startsWith("sdp-") && ITEMS.has(id);

export const DASHBOARD_GROUPS = [
  ["Low-Level Design", GROUPS.filter(g => g.category === "lld").map(g => g.id)],
  ["High-Level Design", GROUPS.filter(g => g.category === "hld").map(g => g.id)],
  ["Design Patterns", ["creational", "structural", "behavioral"]],
  ["Distributed Systems", ["ds", "dsp"]],
  ["Concurrency", ["concurrency"]],
  ["Interview Methodology", ["method"]],
  ["AI Infrastructure", ["ai"]]
];

// ---------- State ----------
export function emptyDesign() {
  return { version: 1, dailyMinutes: 60, topics: [], problems: [],
    resources: RESOURCES.map(({ linkGroups, ...r }) => ({ ...r,
      itemIds: (linkGroups || []).flatMap(g => GROUP.get(g).topicIds) })),
    phases: PHASES.map(p => ({ id: p.id, start: null, days: null, notes: "" })),
    order: {}, notes: [], mocks: [] };
}
function progressDefaults() {
  return { status: "TODO", understanding: "Not Learned", difficulty: null, priority: null, started: null, completed: null,
    attempts: 0, historicalMinutes: null, sessions: [], notes: "", reviewRequired: false, nextReview: null, reviewStage: -1,
    reviews: [], masteryChecks: [false, false, false, false], plannedDate: null, plannedMinutes: null };
}
export function recordDefaults(id) {
  const meta = ITEMS.get(id);
  if (!meta) throw new Error("Unknown System Design item.");
  if (meta.type === "topic") return { id, ...progressDefaults(), prerequisites: null, details: {} };
  return { id, title: meta.title, ...progressDefaults(), related: null, diagrams: [],
    ...Object.fromEntries(PROBLEM_FIELDS.map(([k]) => [k, ""])) };
}
const fallback = emptyDesign();
/** Read-only view of the workspace; never mutate the returned object when systemDesign is missing. */
export const designOf = s => s.systemDesign || fallback;
export function ensureDesign(s) { s.systemDesign ||= emptyDesign(); return s.systemDesign; }
const list = (sd, id) => id.startsWith("sdp-") ? sd.problems : sd.topics;
export const findRecord = (s, id) => list(designOf(s), id).find(x => x.id === id);
export function ensureItem(s, id) {
  const sd = ensureDesign(s), items = list(sd, id);
  let record = items.find(x => x.id === id);
  if (!record) { record = recordDefaults(id); items.push(record); }
  return record;
}
const defaultsCache = new Map();
/** Record or a frozen-in-spirit default (do not mutate). */
export function recordOf(s, id) {
  const found = findRecord(s, id);
  if (found) return found;
  if (!defaultsCache.has(id)) defaultsCache.set(id, recordDefaults(id));
  return defaultsCache.get(id);
}
export function view(s, id) {
  const meta = ITEMS.get(id), rec = recordOf(s, id);
  return { ...meta, rec, difficulty: rec.difficulty || meta.difficulty, priority: rec.priority || meta.priority,
    prerequisites: meta.type === "topic" ? (rec.prerequisites ?? meta.prerequisites) : [],
    related: meta.type === "problem" ? (rec.related ?? meta.related) : [],
    estimate: rec.plannedMinutes ?? (meta.type === "topic" ? TOPIC_MINUTES : PROBLEM_MINUTES)[rec.difficulty || meta.difficulty] };
}
export const itemMinutes = rec => (rec.historicalMinutes ?? 0) + rec.sessions.reduce((a, x) => a + x.minutes, 0);
export const detailFields = id => ITEMS.get(id)?.kind === "pattern" ? PATTERN_FIELDS : ITEMS.get(id)?.kind === "distributed" ? DISTRIBUTED_FIELDS : [];

// ---------- Order and roadmap ----------
export function groupOrder(s, groupId) {
  const defaults = GROUP.get(groupId).topicIds, saved = designOf(s).order[groupId] || [];
  return [...saved.filter(id => defaults.includes(id)), ...defaults.filter(id => !saved.includes(id))];
}
export function moveTopic(s, id, delta) {
  const meta = ITEMS.get(id), order = groupOrder(s, meta.group), i = order.indexOf(id), j = i + delta;
  if (j < 0 || j >= order.length) return;
  [order[i], order[j]] = [order[j], order[i]];
  ensureDesign(s).order[meta.group] = order;
}
export const problemIds = (type = null, level = null) => PROBLEMS.filter(p => (!type || p.problemType === type) && (!level || p.difficulty === level)).map(p => p.id);
export function phaseItemIds(s, item) {
  if (item.groups) return item.groups.flatMap(g => groupOrder(s, g)).filter(id => !(item.exclude || []).some(k => byKey.get(k) === id));
  if (item.topics) return item.topics.map(resolve);
  if (item.problems) return problemIds(item.problems, item.level);
  return [];
}
export function phases(s) {
  return designOf(s).phases.map(saved => {
    const def = PHASES.find(p => p.id === saved.id);
    const items = def.items.map(item => ({ ...item, ids: phaseItemIds(s, item) }));
    return { ...def, ...saved, items, ids: items.flatMap(x => x.ids) };
  });
}
export function movePhase(s, id, delta) {
  const sd = ensureDesign(s), i = sd.phases.findIndex(p => p.id === id), j = i + delta;
  if (i < 0 || j < 0 || j >= sd.phases.length) return;
  [sd.phases[i], sd.phases[j]] = [sd.phases[j], sd.phases[i]];
}
const rank = p => PRIORITIES.indexOf(p);
export function recommend(s) {
  const ordered = phases(s).map(p => p.ids);
  const all = ordered.flat();
  const active = all.find(id => recordOf(s, id).status === "IN PROGRESS");
  if (active) return active;
  for (const ids of ordered) {
    const open = ids.filter(id => recordOf(s, id).status === "TODO");
    if (open.length) return open.reduce((best, id) => rank(view(s, id).priority) < rank(view(s, best).priority) ? id : best);
  }
  return null;
}

// ---------- Progress ----------
export function progressOf(s, ids) {
  const recs = ids.map(id => recordOf(s, id)), done = recs.filter(completed).length;
  return { total: ids.length, done, started: recs.filter(r => r.status !== "TODO").length,
    mastered: recs.filter(r => r.understanding === "Mastered").length, percent: ids.length ? Math.round(done / ids.length * 100) : 0 };
}
export const groupIds = groups => groups.flatMap(g => GROUP.get(g).topicIds);
export const dueItems = (s, date = today()) => [...designOf(s).topics, ...designOf(s).problems]
  .filter(r => ITEMS.has(r.id) && r.reviewRequired && r.nextReview && r.nextReview <= date);
export function dashboard(s, date = today()) {
  const sd = designOf(s), records = [...sd.topics, ...sd.problems].filter(r => ITEMS.has(r.id));
  const next = recommend(s);
  return {
    theory: progressOf(s, TOPICS.map(t => t.id)),
    practical: progressOf(s, PROBLEMS.map(p => p.id)),
    lldProblems: progressOf(s, problemIds("LLD")), hldProblems: progressOf(s, problemIds("HLD")),
    areas: DASHBOARD_GROUPS.map(([name, groups]) => ({ name, ...progressOf(s, groupIds(groups)) })),
    due: dueItems(s, date).length,
    minutes: records.reduce((a, r) => a + itemMinutes(r), 0),
    next, currentGroup: next && (ITEMS.get(next).group ? GROUP.get(ITEMS.get(next).group).name : `${ITEMS.get(next).problemType} Practical Problems`)
  };
}
export const designSessions = s => [...designOf(s).topics, ...designOf(s).problems]
  .flatMap(r => r.sessions.map((x, index) => ({ ...x, designId: r.id, index })));

// ---------- Editing helpers ----------
export function setUnderstanding(rec, level) {
  if (!SD_UNDERSTANDING.includes(level)) throw new Error("Invalid understanding level.");
  if (level === "Mastered" && !(completed(rec) && rec.masteryChecks.every(Boolean)))
    throw new Error("Mastered requires Completed status and all four mastery checks.");
  rec.understanding = level;
}
export function logDesignTime(s, id, date, minutes) {
  if (!date || date > today()) throw new Error("Recorded study cannot be in the future.");
  if (!Number.isSafeInteger(minutes) || minutes < 1 || minutes > 1440) throw new Error("Minutes must be 1–1440.");
  const rec = ensureItem(s, id);
  rec.sessions.push({ date, minutes });
  if (rec.status === "TODO") { rec.status = "IN PROGRESS"; rec.started ||= date; }
}

// ---------- Validation ----------
const object = x => x && typeof x === "object" && !Array.isArray(x);
const text = (x, max = 100000) => typeof x === "string" && x.length <= max;
const dateOK = d => d === null || (typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d)
  && !Number.isNaN(Date.parse(`${d}T12:00:00Z`)) && new Date(`${d}T12:00:00Z`).toISOString().slice(0, 10) === d);
const count = x => Number.isSafeInteger(x) && x >= 0;
const urlOK = x => typeof x === "string" && (x === "" || /^https?:\/\/[^\s<>"\\]+$/i.test(x));
const imageOK = x => typeof x === "string" && x.length <= 140000 && /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(x);
function requireThat(ok, message) { if (!ok) throw new Error(message); }
function uniqueIds(items, pattern, label, max) {
  requireThat(Array.isArray(items) && items.length <= max, `Invalid System Design ${label}.`);
  const ids = new Set();
  for (const x of items) {
    requireThat(object(x) && typeof x.id === "string" && pattern.test(x.id) && !ids.has(x.id), `Invalid System Design ${label} ID.`);
    ids.add(x.id);
  }
}
function validateRecord(r, intervals) {
  const label = ITEMS.get(r.id)?.title || r.id;
  requireThat(SD_STATUSES.includes(r.status) && SD_UNDERSTANDING.includes(r.understanding), `Invalid status for ${label}.`);
  requireThat((r.difficulty === null || LEVELS.includes(r.difficulty)) && (r.priority === null || PRIORITIES.includes(r.priority)), `Invalid difficulty or priority for ${label}.`);
  requireThat([r.started, r.completed, r.nextReview, r.plannedDate].every(dateOK) && (!r.started || !r.completed || r.started <= r.completed), `Invalid dates for ${label}.`);
  requireThat(count(r.attempts) && (r.historicalMinutes === null || count(r.historicalMinutes))
    && (r.plannedMinutes === null || (count(r.plannedMinutes) && r.plannedMinutes <= 1440)), `Invalid time values for ${label}.`);
  requireThat(Array.isArray(r.sessions) && r.sessions.length <= 2000 && r.sessions.every(x => object(x) && dateOK(x.date) && x.date
    && Number.isSafeInteger(x.minutes) && x.minutes > 0 && x.minutes <= 1440), `Invalid study sessions for ${label}.`);
  requireThat(text(r.notes) && typeof r.reviewRequired === "boolean", `Invalid notes for ${label}.`);
  requireThat(Number.isSafeInteger(r.reviewStage) && r.reviewStage >= -1 && r.reviewStage < intervals.length, `Invalid review stage for ${label}.`);
  requireThat(Array.isArray(r.masteryChecks) && r.masteryChecks.length === 4 && r.masteryChecks.every(v => typeof v === "boolean"), `Invalid mastery checks for ${label}.`);
  requireThat(r.understanding !== "Mastered" || (completed(r) && r.masteryChecks.every(Boolean)), `${label}: Mastered requires Completed status and all four mastery checks.`);
  requireThat(Array.isArray(r.reviews) && r.reviews.every(x => object(x) && dateOK(x.date) && x.date
    && ["again", "hard", "good", "easy"].includes(x.result) && text(x.note) && dateOK(x.nextReview) && x.nextReview
    && count(x.interval) && x.interval > 0), `Invalid review history for ${label}.`);
}
const idList = (x, valid) => Array.isArray(x) && x.length <= 500 && x.every(id => typeof id === "string" && valid(id));
export function validateSystemDesign(s) {
  if (s.systemDesign === undefined) return;
  const sd = s.systemDesign, intervals = s.settings.intervals;
  requireThat(object(sd) && sd.version === 1, "Unsupported System Design data.");
  requireThat(count(sd.dailyMinutes) && sd.dailyMinutes <= 1440, "System Design daily minutes must be 0–1440.");
  uniqueIds(sd.topics, /^sd-[a-z0-9-]+$/, "topic", 1000);
  uniqueIds(sd.problems, /^sdp-[a-z0-9-]+$/, "problem", 1000);
  for (const r of sd.topics) {
    validateRecord(r, intervals);
    requireThat(r.prerequisites === null || idList(r.prerequisites, isTopic), "Invalid topic prerequisites.");
    requireThat(object(r.details) && Object.values(r.details).every(v => text(v)), "Invalid topic details.");
  }
  for (const r of sd.problems) {
    validateRecord(r, intervals);
    requireThat(text(r.title, 300) && r.title.trim() && PROBLEM_FIELDS.every(([k]) => text(r[k])), "Invalid practical problem notes.");
    requireThat(r.related === null || idList(r.related, isTopic), "Invalid related concepts.");
    requireThat(Array.isArray(r.diagrams) && r.diagrams.length <= 10 && r.diagrams.every(d => object(d) && text(d.caption, 500) && imageOK(d.image)), "Invalid architecture diagram.");
  }
  uniqueIds(sd.resources, /^res-[a-z0-9-]+$/, "resource", 500);
  for (const r of sd.resources) requireThat(text(r.title, 500) && r.title.trim() && RESOURCE_TYPES.includes(r.type) && urlOK(r.url)
    && text(r.author, 300) && text(r.notes) && idList(r.itemIds, id => ITEMS.has(id)), "Invalid learning resource.");
  requireThat(Array.isArray(sd.phases) && sd.phases.length === PHASES.length
    && PHASES.every(p => sd.phases.filter(x => x.id === p.id).length === 1)
    && sd.phases.every(p => object(p) && dateOK(p.start) && (p.days === null || (count(p.days) && p.days <= 3650)) && text(p.notes)), "Invalid roadmap phases.");
  requireThat(object(sd.order) && Object.entries(sd.order).every(([g, ids]) => GROUP.has(g) && idList(ids, id => ITEMS.get(id)?.group === g)), "Invalid topic order.");
  uniqueIds(sd.notes, /^sdnote-[a-z0-9-]+$/, "note", 500);
  for (const n of sd.notes) requireThat(text(n.title, 300) && n.title.trim() && text(n.markdown, 500000)
    && idList(n.itemIds, id => ITEMS.has(id)) && typeof n.updated === "string" && !Number.isNaN(Date.parse(n.updated)), "Invalid System Design note.");
  uniqueIds(sd.mocks, /^mock-[a-z0-9-]+$/, "mock interview", 500);
  for (const m of sd.mocks) requireThat(dateOK(m.date) && m.date && text(m.title, 300) && m.title.trim() && text(m.notes)
    && (m.problemId === null || isProblem(m.problemId)) && (m.rating === null || [1, 2, 3, 4, 5].includes(m.rating)), "Invalid mock interview.");
}

// ---------- Company Interview Prep linking ----------
const untouched = r => r.status === "TODO" && !r.attempts && !r.sessions.length && !r.reviews.length && !r.historicalMinutes
  && PROBLEM_FIELDS.every(([k]) => !r[k]) && !r.diagrams.length;
export function linkQuestionToDesign(s, q, designId) {
  requireThat(isProblem(designId), "Choose a System Design practical problem.");
  const rec = ensureItem(s, designId), task = q.taskId ? s.companyPrep?.tasks.find(t => t.id === q.taskId) : null;
  if (task && untouched(rec)) {
    for (const key of ["status", "started", "completed", "attempts", "historicalMinutes", "reviewRequired", "nextReview",
      "reviewStage", "reviews", "masteryChecks", "notes", "mistakes", "followUps", "designDecisions", "tradeOffs", "diagrams"])
      if (task[key] !== undefined && task[key] !== null) rec[key] = structuredClone(task[key]);
    rec.attempts ??= 0;
    rec.sessions = structuredClone(task.sessions || []);
    rec.understanding = task.understanding === "Can Solve Independently" ? "Can Apply Independently"
      : SD_UNDERSTANDING.includes(task.understanding) ? task.understanding : "Not Learned";
    rec.approach = task.solution || "";
    if (rec.understanding === "Mastered" && !(completed(rec) && rec.masteryChecks.every(Boolean))) rec.understanding = "Can Apply Independently";
  }
  if (task) {
    const reported = task.title && task.title !== rec.title ? `Reported as: ${task.title}` : "";
    q.description = [reported, q.description || task.description || ""].filter(Boolean).join("\n\n");
  }
  q.designId = designId; q.taskId = null; q.curriculumId = null;
  if (task && !s.companyPrep.companies.some(c => c.questions.some(x => x.taskId === task.id)))
    s.companyPrep.tasks = s.companyPrep.tasks.filter(t => t.id !== task.id);
  return rec;
}
export const companyLinks = (s, id) => (s.companyPrep?.companies || []).flatMap(c =>
  c.questions.filter(q => q.designId === id).map(q => ({ company: c, question: q })));

// ---------- JSON import / export ----------
export const exportDesign = s => ({ format: "system-design-v1", exported: new Date().toISOString(), systemDesign: structuredClone(designOf(s)) });
export function importDesign(s, input) {
  requireThat(object(input) && input.format === "system-design-v1" && object(input.systemDesign), "Use a System Design JSON export (system-design-v1).");
  s.systemDesign = structuredClone(input.systemDesign);
  // Keep references from plans and company questions valid.
  for (const items of Object.values(s.plans)) for (const x of items) if (x.designId) ensureItem(s, x.designId);
  for (const c of s.companyPrep?.companies || []) for (const q of c.questions) if (q.designId) ensureItem(s, q.designId);
}
export const plannedKey = x => x.designId ? `design:${x.designId}` : `lc:${x.problemId}`;
