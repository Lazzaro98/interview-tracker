import { problemDefaults } from "./curriculum.js";
import { validateState, completed, today, addDays, minutesFor } from "./model.js";
import { ensureItem } from "./design.js";

export const CATEGORIES = ["Coding", "System Design", "Technical", "Behavioral & HR", "Probability & Reasoning"];
export const RELIABILITY = ["Official Company Source", "Firsthand Candidate Report", "Multiple Independent Reports",
  "Interview Preparation Aggregator", "Unverified Report", "Suggested Practice Question"];
export const PROVENANCE = ["Our interview", "Internet report", "Suggested practice"];
export const APPLICATIONS = ["Not recorded", "Preparing", "Applied", "Interviewing", "Offer", "Rejected", "Withdrawn"];
export const ROUND_TYPES = ["Recruiter / HR", "Coding", "Practical engineering", "System Design", "Technical", "Hiring Manager", "Culture fit", "Other"];
export const uid = prefix => `${prefix}-${crypto.randomUUID()}`;
export const emptyPrep = () => ({ companies: [], tasks: [] });
export function companyDefaults(name = "") {
  return { id: uid("company"), name, logo: "", role: "", location: "", status: "Not recorded",
    info: "", process: "", priorities: "", notes: "", preparation: "", documentIds: [],
    interviews: [], questions: [], experiences: [], sources: [], plan: [], updated: new Date().toISOString() };
}
export function taskDefaults(title = "") {
  const task = problemDefaults(1, title, "M", "topic-1");
  delete task.topicId; delete task.group; delete task.url;
  return { ...task, id: uid("task"), difficulty: "Unknown", description: "", solution: "", followUps: "",
    designDecisions: "", tradeOffs: "", diagrams: [], sessions: [], leetcodeId: null, leetcodeUrl: "" };
}
export const sourceDefaults = () => ({ id: uid("source"), platform: "", url: "", date: null,
  reliability: "Unverified Report", reportId: "", notes: "" });
export function questionDefaults() {
  return { id: uid("question"), taskId: null, curriculumId: null, designId: null, category: "Coding",
    provenance: "Internet report", reliability: "Unverified Report", priority: "Medium",
    technologies: "", round: "", reportedRole: "", reportedDate: null, companyNotes: "", description: "", sources: [], group: "" };
}
export const designLink = q => q.designId ?? null;
export const getTask = (s, q) => designLink(q) !== null ? s.systemDesign?.problems.find(p => p.id === q.designId)
  : q.curriculumId !== null ? s.problems.find(p => p.id === q.curriculumId) : s.companyPrep?.tasks.find(p => p.id === q.taskId);
export const taskMinutes = (s, q) => q.curriculumId !== null && designLink(q) === null ? minutesFor(s, q.curriculumId)
  : (getTask(s, q)?.historicalMinutes || 0) + (getTask(s, q)?.sessions || []).reduce((sum, x) => sum + x.minutes, 0);
export const upcoming = (c, date = today()) => c.interviews.filter(i => i.status === "Scheduled" && i.date && i.date >= date)
  .sort((a, b) => a.date.localeCompare(b.date))[0]?.date || null;
export const interviewedHere = c => c.interviews.some(i => i.status === "Completed")
  || c.experiences.some(x => x.kind === "Our interview") || c.questions.some(q => q.provenance === "Our interview");
export function companyStats(s, c, category = "") {
  const questions = c.questions.filter(q => !category || q.category === category);
  const tasks = [...new Map(questions.map(q => [designLink(q) !== null ? q.designId : q.curriculumId !== null ? `lc-${q.curriculumId}` : q.taskId, getTask(s, q)])).values()];
  const done = tasks.filter(completed).length;
  return { total: tasks.length, done, mastered: tasks.filter(t => t.understanding === "Mastered").length,
    reported: questions.filter(q => q.provenance !== "Suggested practice").length,
    due: questions.filter(q => { const t = getTask(s, q); return t.reviewRequired && t.nextReview && t.nextReview <= today(); }),
    high: questions.filter(q => q.priority === "High" && !completed(getTask(s, q))),
    percent: tasks.length ? Math.round(done / tasks.length * 100) : 0 };
}
const object = x => x && typeof x === "object" && !Array.isArray(x);
const text = x => typeof x === "string" && x.length <= 100000;
const dateOK = d => d === null || (typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d)
  && !Number.isNaN(Date.parse(`${d}T12:00:00Z`)) && new Date(`${d}T12:00:00Z`).toISOString().slice(0, 10) === d);
export const safeUrl = x => typeof x === "string" && (x === "" || /^https?:\/\/[^\s<>"\\]+$/i.test(x));
const imageOK = x => typeof x === "string" && (x === "" || (x.length <= 140000 && /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(x)));
function requireThat(ok, message) { if (!ok) throw new Error(message); }
function records(items, label, max = 1000) {
  requireThat(Array.isArray(items) && items.length <= max, `Invalid ${label}.`);
  const ids = new Set();
  for (const item of items) {
    requireThat(object(item) && typeof item.id === "string" && /^[a-z]+-[a-z0-9-]+$/.test(item.id) && !ids.has(item.id), `Invalid ${label} ID.`);
    ids.add(item.id);
  }
}
function validateSources(items) {
  records(items, "sources", 100);
  for (const x of items) requireThat(["platform", "reportId", "notes"].every(k => text(x[k]))
    && safeUrl(x.url) && dateOK(x.date) && RELIABILITY.includes(x.reliability), "Invalid source.");
}
export function validateDiagrams(diagrams) {
  requireThat(Array.isArray(diagrams) && diagrams.length <= 10 && diagrams.every(d =>
    object(d) && text(d.caption) && imageOK(d.image) && d.image), "Invalid diagram.");
}
export function validateCompanyPrep(s) {
  if (s.companyPrep === undefined) return;
  const prep = s.companyPrep;
  requireThat(object(prep), "Invalid company workspace.");
  records(prep.companies, "companies", 100); records(prep.tasks, "company tasks", 3000);
  for (const t of prep.tasks) {
    requireThat(["description", "solution", "followUps", "designDecisions", "tradeOffs"].every(k => text(t[k])), "Invalid task notes.");
    requireThat(["E", "M", "H", "Mixed", "Unknown"].includes(t.difficulty), "Invalid task difficulty.");
    requireThat(t.leetcodeId === null || (Number.isSafeInteger(t.leetcodeId) && t.leetcodeId > 0), "Invalid LeetCode ID.");
    requireThat(t.leetcodeUrl === "" || /^https:\/\/leetcode\.com\/problems\/[a-z0-9-]+\/?$/.test(t.leetcodeUrl), "Invalid LeetCode link.");
    validateDiagrams(t.diagrams);
    requireThat(Array.isArray(t.sessions), "Invalid company study sessions.");
    // Reuse the exact curriculum progress validation, without a company workspace.
    validateState({ version: 1, settings: s.settings, topics: [s.topics[0]],
      problems: [{ ...t, id: 1, group: "", topicId: s.topics[0].id, difficulty: ["E", "M", "H"].includes(t.difficulty) ? t.difficulty : "M",
        url: "https://leetcode.com/problems/custom-practice/" }],
      plans: {}, dailyGoals: {}, sessions: t.sessions.map(x => ({ ...x, problemId: 1 })) });
  }
  for (const c of prep.companies) {
    requireThat(["name", "role", "location", "info", "process", "priorities", "notes", "preparation"].every(k => text(c[k])) && c.name.trim(), "Invalid company profile.");
    requireThat(APPLICATIONS.includes(c.status) && imageOK(c.logo) && typeof c.updated === "string" && !Number.isNaN(Date.parse(c.updated)), "Invalid company metadata.");
    requireThat(Array.isArray(c.documentIds) && c.documentIds.every(x => typeof x === "string" && (s.documents || []).some(d => d.id === x)), "Missing company document.");
    records(c.interviews, "interviews"); records(c.questions, "questions"); records(c.experiences, "experiences"); records(c.plan, "preparation plan");
    validateSources(c.sources);
    for (const i of c.interviews) requireThat(ROUND_TYPES.includes(i.type) && ["Scheduled", "Completed", "Cancelled"].includes(i.status)
      && dateOK(i.date) && text(i.notes), "Invalid interview round.");
    for (const q of c.questions) {
      requireThat([q.curriculumId, q.taskId, designLink(q)].filter(x => x !== null).length === 1, "A question must have exactly one shared task.");
      requireThat(!!getTask(s, q), "Missing shared question progress.");
      requireThat(CATEGORIES.includes(q.category) && PROVENANCE.includes(q.provenance) && RELIABILITY.includes(q.reliability)
        && ["High", "Medium", "Low"].includes(q.priority) && dateOK(q.reportedDate), "Invalid question classification.");
      requireThat(["technologies", "round", "reportedRole", "companyNotes", "group"].every(k => text(q[k]))
        && (q.description === undefined || text(q.description)), "Invalid company question.");
      validateSources(q.sources);
    }
    for (const x of c.experiences) {
      requireThat(["Our interview", "Internet research"].includes(x.kind) && ["title", "role", "round", "body", "notes"].every(k => text(x[k]))
        && x.title.trim() && dateOK(x.date), "Invalid interview experience.");
      validateSources(x.sources);
      requireThat(x.addedAt === undefined || (typeof x.addedAt === "string" && !Number.isNaN(Date.parse(x.addedAt))), "Invalid experience timestamp.");
    }
    for (const x of c.plan) requireThat(dateOK(x.date) && x.date && c.questions.some(q => q.id === x.questionId)
      && typeof x.done === "boolean", "Invalid preparation plan item.");
  }
}
export function addQuestion(s, c, input) {
  s.companyPrep ||= emptyPrep();
  const { parts, ...raw } = input;
  requireThat(object(raw) && text(raw.title) && raw.title.trim(), "Each imported question needs a title.");
  if (parts !== undefined) {
    requireThat(Array.isArray(parts) && parts.length > 0 && parts.length <= 50, "Invalid question parts.");
    for (const part of parts) addQuestion(s, c, { ...raw, ...part, group: raw.title,
      description: [raw.description, part.description].filter(Boolean).join("\n\n") });
    return;
  }
  const q = { ...questionDefaults(), ...Object.fromEntries(Object.keys(questionDefaults()).filter(k => k !== "id").filter(k => raw[k] !== undefined).map(k => [k, raw[k]])) };
  q.sources = (raw.sources || []).map(x => ({ ...sourceDefaults(), ...x }));
  const lc = raw.leetcodeId ? Number(raw.leetcodeId) : raw.curriculumId;
  const main = lc && s.problems.find(p => p.id === lc);
  let task;
  if (raw.designId) {
    requireThat(/^sdp-[a-z0-9-]+$/.test(raw.designId), "Unknown System Design practical problem.");
    ensureItem(s, raw.designId);
    q.designId = raw.designId; q.curriculumId = null; q.taskId = null;
  } else if (main) { q.curriculumId = main.id; q.taskId = null; }
  else {
    task = lc && s.companyPrep.tasks.find(t => t.leetcodeId === lc);
    if (!task) {
      task = taskDefaults(raw.title);
      for (const key of ["description", "difficulty", "pattern", "leetcodeUrl", "solution", "followUps", "designDecisions", "tradeOffs"])
        if (raw[key] !== undefined) task[key] = raw[key];
      task.leetcodeId = lc || null;
      s.companyPrep.tasks.push(task);
    }
    q.taskId = task.id; q.curriculumId = null;
  }
  const duplicate = c.questions.find(x => x.curriculumId === q.curriculumId && x.taskId === q.taskId && designLink(x) === q.designId);
  if (duplicate) {
    duplicate.sources.push(...q.sources.filter(source => !duplicate.sources.some(x =>
      x.url === source.url && x.platform === source.platform && x.reportId === source.reportId)));
  } else c.questions.push(q);
}
export function removeQuestion(c, id) {
  c.questions = c.questions.filter(q => q.id !== id);
  c.plan = c.plan.filter(x => x.questionId !== id);
}
export function preserveLinkedProblem(s, problemId) {
  const linked = s.companyPrep?.companies.flatMap(c => c.questions).filter(q => q.curriculumId === problemId) || [];
  if (!linked.length) return;
  const original = s.problems.find(p => p.id === problemId), task = taskDefaults(original.title);
  for (const key of Object.keys(task)) if (key in original && key !== "id") task[key] = structuredClone(original[key]);
  task.leetcodeId = original.id; task.leetcodeUrl = original.url;
  task.sessions = s.sessions.filter(x => x.problemId === problemId).map(({ date, minutes }) => ({ date, minutes }));
  s.companyPrep.tasks.push(task);
  for (const q of linked) { q.curriculumId = null; q.taskId = task.id; }
}
export function linkNewCurriculumProblem(s, problem) {
  const task = s.companyPrep?.tasks.find(t => t.leetcodeId === problem.id);
  if (!task) return;
  for (const key of ["status", "independence", "understanding", "started", "completed", "attempts", "historicalMinutes",
    "timeComplexity", "spaceComplexity", "notes", "mistakes", "solution", "followUps", "description",
    "assistanceKnown", "reviewRequired", "nextReview", "reviewStage", "reviews", "masteryChecks", "designDecisions", "tradeOffs", "diagrams"])
    problem[key] = structuredClone(task[key]);
  s.sessions.push(...task.sessions.map(x => ({ ...x, problemId: problem.id })));
  for (const c of s.companyPrep.companies) for (const q of c.questions)
    if (q.taskId === task.id) { q.taskId = null; q.curriculumId = problem.id; }
  s.companyPrep.tasks = s.companyPrep.tasks.filter(t => t.id !== task.id);
}
export function generatePlan(s, c, end, start = today()) {
  requireThat(dateOK(end) && end && end >= start, "Choose an interview date today or later.");
  const days = Math.round((Date.parse(end) - Date.parse(start)) / 86400000);
  const questions = c.questions.filter(q => !completed(getTask(s, q)) || getTask(s, q).reviewRequired)
    .sort((a, b) => ["High", "Medium", "Low"].indexOf(a.priority) - ["High", "Medium", "Low"].indexOf(b.priority));
  const existing = new Set(c.plan.map(x => x.questionId));
  const pending = questions.filter(q => !existing.has(q.id));
  pending.forEach((q, i) => c.plan.push({ id: uid("plan"), questionId: q.id, done: false,
    date: addDays(start, Math.min(Math.max(0, days - 1), Math.floor(i * Math.max(1, days) / pending.length))) }));
}
export function exportCompany(s, c) {
  return { format: "company-prep-v1", company: structuredClone(c),
    tasks: s.companyPrep.tasks.filter(t => c.questions.some(q => q.taskId === t.id)),
    linkedProgress: s.problems.filter(p => c.questions.some(q => q.curriculumId === p.id)),
    sessions: s.sessions.filter(x => c.questions.some(q => q.curriculumId === x.problemId)),
    designProblems: (s.systemDesign?.problems || []).filter(p => c.questions.some(q => designLink(q) === p.id)),
    documents: (s.documents || []).filter(d => c.documentIds.includes(d.id)) };
}
export function importResearch(s, input, selectedId = null) {
  requireThat(object(input), "Paste a JSON object.");
  s.companyPrep ||= emptyPrep();
  let c = selectedId && s.companyPrep.companies.find(x => x.id === selectedId);
  if (input.format === "company-prep-v1") {
    requireThat(object(input.company) && Array.isArray(input.tasks) && Array.isArray(input.linkedProgress)
      && Array.isArray(input.documents) && Array.isArray(input.sessions), "Incomplete company export.");
    if (s.companyPrep.companies.some(x => x.id === input.company.id)) throw new Error("This company already exists. Use full backup restore to replace it.");
    c = structuredClone(input.company);
    for (const d of input.documents) {
      s.documents ||= [];
      const existing = s.documents.find(x => x.id === d.id);
      if (existing && existing.markdown !== d.markdown) throw new Error("A document with this ID has different content. Import cancelled.");
      if (!existing) s.documents.push(structuredClone(d));
    }
    for (const q of c.questions) {
      if (designLink(q) !== null) {
        requireThat(/^sdp-[a-z0-9-]+$/.test(q.designId), "Unknown System Design practical problem.");
        if (!s.systemDesign?.problems.some(p => p.id === q.designId)) {
          const exported = (input.designProblems || []).find(p => p.id === q.designId);
          const rec = ensureItem(s, q.designId);
          if (exported) Object.assign(rec, structuredClone(exported));
        }
      } else if (q.curriculumId !== null) {
        if (!s.problems.some(p => p.id === q.curriculumId)) {
          const p = input.linkedProgress.find(p => p.id === q.curriculumId);
          requireThat(!!p, "Missing exported shared task.");
          const task = { ...taskDefaults(p.title), ...p, id: uid("task"), leetcodeId: p.id, leetcodeUrl: p.url,
            sessions: input.sessions.filter(x => x.problemId === p.id).map(({ date, minutes }) => ({ date, minutes })) };
          s.companyPrep.tasks.push(task); q.curriculumId = null; q.taskId = task.id;
        }
      } else {
        const task = input.tasks.find(t => t.id === q.taskId);
        requireThat(!!task, "Missing exported task.");
        const main = task.leetcodeId && s.problems.find(p => p.id === task.leetcodeId);
        const existing = s.companyPrep.tasks.find(t => t.id === task.id || (task.leetcodeId && t.leetcodeId === task.leetcodeId));
        if (main) { q.curriculumId = main.id; q.taskId = null; }
        else if (existing) q.taskId = existing.id;
        else s.companyPrep.tasks.push(structuredClone(task));
      }
    }
    s.companyPrep.companies.push(c);
  } else {
    if (!c) {
      requireThat(object(input.company) && text(input.company.name) && input.company.name.trim(), "Provide company.name or open a company first.");
      c = s.companyPrep.companies.find(x => x.name.toLowerCase() === input.company.name.toLowerCase());
      if (!c) {
        c = companyDefaults(input.company.name);
        for (const key of ["role", "location", "info", "process", "priorities", "preparation", "notes"])
          if (input.company[key] !== undefined) c[key] = input.company[key];
        s.companyPrep.companies.push(c);
      }
    }
    requireThat(Array.isArray(input.questions || []) && (input.questions || []).length <= 1000, "Invalid question import.");
    for (const q of input.questions || []) addQuestion(s, c, q);
    for (const x of input.experiences || []) c.experiences.push({ id: uid("experience"), kind: "Internet research", addedAt: new Date().toISOString(),
      title: "", role: "", round: "", date: null, body: "", notes: "", ...x,
      sources: (x.sources || []).map(source => ({ ...sourceDefaults(), ...source })) });
    if (input.summary) c.experiences.push({ id: uid("experience"), kind: "Internet research", addedAt: new Date().toISOString(), title: "Imported research summary",
      role: "", round: "", date: null, body: input.summary, notes: "", sources: [] });
    c.sources.push(...(input.sources || []).map(x => ({ ...sourceDefaults(), ...x })));
  }
  c.updated = new Date().toISOString();
  validateState(s);
  return c.id;
}
