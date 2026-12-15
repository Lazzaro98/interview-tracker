import { freshState, problemDefaults } from "./curriculum.js";
import { createCompanyUI } from "./company-ui.js";
import { createDesignUI } from "./design-ui.js";
import { linkNewCurriculumProblem } from "./companies.js";
import { descriptionFor } from "./statements.js";
import { GitHubStore, SyncEngine, SYNC_REPO } from "./sync.js";
import { allNotes, canRead, headings, noteKind, noteUrl, renderMarkdown, sectionFor } from "./notes.js";
import { STATUSES, INDEPENDENCE, UNDERSTANDING, completed, attempted, today, addDays,
  minutesFor, statistics, startAttempt, queueReview, recordReview, carryForward, deleteProblem,
  validateState, csvExport, addToPlan } from "./model.js";

const KEY = "interview-atlas-v1";
const $ = s => document.querySelector(s);
const escape = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const e = escape;
let state = freshState(), stored = null, storageBlocked = false, brokenStorage = null;
let view = "overview", selectedDate = today(), editId = null;
let activeNote = null, pendingSection = null, noteSearch = "";
let filters = { text: "", topic: "", status: "", difficulty: "", sort: "curriculum" };
const expanded = new Set();
let toastTimer;
const TOKEN_KEY = "interview-atlas-sync-token";
const BASE_KEY = "interview-atlas-sync-base";
let syncEngine = null, syncMessage = "Sync not connected", syncKind = "";
function reportSync(message, kind = "") {
  syncMessage = message; syncKind = kind;
  $("#sync-status").textContent = kind === "conflict" ? "Sync conflict · open settings"
    : kind === "error" ? "Sync paused · open settings" : message;
  $("#sync-status").title = message;
  const status = $("#sync-detail");
  if (status) status.textContent = message;
  const conflict = $("#sync-conflict");
  if (conflict) conflict.hidden = kind !== "conflict";
}
function startSync(token) {
  syncEngine?.stop();
  let base = null;
  try {
    const record = JSON.parse(localStorage.getItem(BASE_KEY));
    if (record?.repo === SYNC_REPO) base = validateState(record.state);
  } catch { /* Without a baseline, connecting requires an explicit choice if copies differ. */ }
  syncEngine = new SyncEngine({
    store: new GitHubStore(token), base,
    read: () => {
      if (storageBlocked || localStorage.getItem(KEY) !== stored) throw new Error("Reload this tab before syncing.");
      return state;
    },
    canSync: () => !storageBlocked && !$("#editor").open
      && !document.activeElement?.matches("input, textarea, select"),
    apply: next => { persist(next, false, false); render(); },
    remember: (next, sha) => localStorage.setItem(BASE_KEY, JSON.stringify({ repo: SYNC_REPO, state: next, sha })),
    report: reportSync
  });
  syncEngine.schedule(0);
}
function toast(message) {
  $("#toast").textContent = message; $("#toast").classList.add("visible");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => $("#toast").classList.remove("visible"), 5500);
}
function persist(next, force = false, sync = true) {
  const valid = validateState(next);
  if (storageBlocked && !force) throw new Error("Storage is unavailable or damaged. Export your data, then use Import to recover.");
  if (!force && localStorage.getItem(KEY) !== stored) throw new Error("Another tab changed this workspace. Reload before saving.");
  const serialized = JSON.stringify(valid);
  localStorage.setItem(KEY, serialized);
  stored = serialized; state = valid; storageBlocked = false; brokenStorage = null;
  $("#save-state").textContent = "Saved on this device · " + new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  if (sync && syncEngine) {
    if (!syncEngine.conflict) reportSync("Saved locally · waiting to sync");
    syncEngine.schedule();
  }
}
function mutate(fn) {
  try { const copy = structuredClone(state); fn(copy); persist(copy); render(); return true; }
  catch (error) { toast(error.message); return false; }
}
function download(name, data, type) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = document.createElement("a"); a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const option = (value, selected, label = value) => `<option value="${e(value)}"${value === selected ? " selected" : ""}>${e(label)}</option>`;
const choices = (items, value, unknown = false) => (unknown ? option("", value ?? "", "Not recorded") : "") + items.map(x => option(x, value)).join("");
const topicOptions = value => state.topics.map(t => option(t.id, value, t.name)).join("");
const badge = (s, cls = s.toLowerCase().replaceAll(" ", "-")) => `<span class="badge ${e(cls)}">${e(s)}</span>`;
const diff = p => `<span class="difficulty-label"><span class="difficulty-bars" aria-hidden="true">${[0, 1, 2].map(i => `<i${i <= ["E", "M", "H"].indexOf(p.difficulty) ? ' class="filled"' : ""}></i>`).join("")}</span>${e({ E: "Easy", M: "Medium", H: "Hard" }[p.difficulty])}</span>`;
const percent = (n, d) => d ? Math.round(n / d * 100) : 0;
const fmtMinutes = n => n >= 60 ? `${Math.floor(n / 60)}h ${n % 60}m` : `${n}m`;
const field = (label, name, value = "", type = "text", extra = "") => `<label>${e(label)}<input name="${name}" type="${type}" value="${e(value)}" ${extra}></label>`;
const select = (label, name, options) => `<label>${e(label)}<select name="${name}">${options}</select></label>`;
const textArea = (label, name, value) => `<label class="wide">${e(label)}<textarea name="${name}">${e(value)}</textarea></label>`;
function heading(title, description, actions = "") {
  return `<div class="heading"><div><h1>${e(title)}</h1><p>${e(description)}</p></div><div class="actions">${actions}</div></div>`;
}
function progress(label, value, total, note = "") {
  return `<div class="progress-row"><header><span>${e(label)}</span><span>${value}/${total} · ${percent(value, total)}%</span></header><progress aria-label="${e(label)} completion" value="${value}" max="${total || 1}"></progress>${note ? `<small>${e(note)}</small>` : ""}</div>`;
}
function chart() {
  const start = addDays(today(), -27);
  const dates = Array.from({ length: 28 }, (_, i) => addDays(start, i));
  const counts = dates.map(d => state.problems.filter(p => completed(p) && p.completed && p.completed <= d).length);
  const max = Math.max(1, ...counts);
  const points = counts.map((c, i) => `${30 + i * 480 / 27},${130 - c / max * 100}`).join(" ");
  return `<svg class="chart" viewBox="0 0 540 160" role="img" aria-label="Cumulative completions with recorded dates over the last 28 days">
    <path class="axis" d="M30 20V130H520" fill="none"/><polyline class="line" points="${points}"/>
    <text x="6" y="30">${max}</text><text x="13" y="132">0</text><text x="30" y="153">${start}</text><text x="440" y="153">${today()}</text></svg>`;
}
function activityChart(activity) {
  const dates = Array.from({ length: 14 }, (_, i) => addDays(today(), i - 13));
  const max = Math.max(1, ...dates.map(d => activity[d] || 0));
  return `<svg class="chart" viewBox="0 0 540 150" role="img" aria-label="Daily logged study minutes during the last 14 days">${dates.map((d, i) => {
    const min = activity[d] || 0, h = Math.max(2, min / max * 100);
    return `<g><title>${d}: ${min} minutes</title><rect x="${10 + i * 38}" y="${115 - h}" width="25" height="${h}" rx="3" fill="${min ? "#78ddbc" : "#253345"}"/><text x="${10 + i * 38}" y="135">${d.slice(8)}</text></g>`;
  }).join("")}</svg>`;
}
function overview() {
  const stats = statistics(state);
  const metric = (label, value, note) => `<div class="metric"><div class="label">${label}</div><div class="value">${value}</div><small>${note}</small></div>`;
  const topic = state.topics.find(t => t.id === stats.next?.topicId);
  const due = state.problems.filter(p => p.reviewRequired && (!p.nextReview || p.nextReview <= today()));
  return heading("Your practice", "One problem at a time.")
    + `<div class="hero"><div><span class="muted">${e(topic?.name || "Curriculum complete")}</span><h2>${stats.next ? `${stats.next.id}. ${e(stats.next.title)}` : "Keep your understanding fresh."}</h2></div>${stats.next ? `<button class="primary" data-edit="${stats.next.id}">${stats.next.status === "IN PROGRESS" ? "Continue" : "Open problem"} →</button>` : `<button data-view="reviews">Open reviews</button>`}</div>`
    + `<div class="grid metrics overview-metrics">${metric("Completion", `${percent(stats.done, stats.total)}%`, `${stats.done} of ${stats.total} problems`)}
    ${metric("Mastery", `${percent(stats.mastered, stats.total)}%`, `${stats.mastered} mastered`)}
    ${metric("To revisit", due.length, "Ready for another try")}</div>
    ${topic ? `<section class="card focus-progress"><div class="section-heading"><h2>Current topic</h2><button class="ghost" data-view="curriculum">Open practice →</button></div>${progress(topic.name, state.problems.filter(p => p.topicId === topic.id && completed(p)).length, state.problems.filter(p => p.topicId === topic.id).length)}</section>` : ""}
    <section class="card"><div class="section-heading"><h2>Up for review</h2><button class="ghost" data-view="reviews">All reviews →</button></div>
    ${due.length ? due.slice(0, 3).map(p => `<div class="review-row"><div class="review-info"><button class="ghost" data-edit="${p.id}">${e(p.title)}</button><small>${diff(p)} ${p.nextReview ? `Due ${e(p.nextReview)}` : "Ready to revisit"}</small></div><button class="review-action" data-review="${p.id}">Record review</button></div>`).join("") : `<p class="muted">You're all caught up.</p>`}</section>
    <section class="card notes-shortcut space"><div><h2>Your study notes</h2><p class="muted">Explanations, mistakes, and reminders — together.</p></div><button data-view="notes">Open library →</button></section>
    ${designUI.overviewCard()}
    <details class="disclosure space" id="more-stats"><summary>More stats</summary><div class="disclosure-body">
    <div class="grid metrics">${metric("Independently solved", stats.independent, "Completed with recorded independence")}
    ${metric("Solved with assistance", stats.hints, "Completed with hints or a solution")}
    ${metric("Reviews due", stats.due, `${stats.unscheduled} additional reviews need a date`)}
    ${metric("Study streak", `${stats.streak} day${stats.streak === 1 ? "" : "s"}`, "Based only on dated study sessions")}
    ${metric("Total study time", fmtMinutes(stats.totalMinutes), "Logged sessions + recorded earlier time")}
    ${metric("Daily goal", `${state.dailyGoals[today()] ?? state.settings.dailyMinutes} min`, `${stats.activity[today()] || 0} minutes logged today`)}</div>`
    + `<div class="grid two-col"><section class="card"><h2>Progress over time</h2>${chart()}<p class="fine">${stats.undatedCompleted} completed problems have no recorded completion date and are not placed on this timeline.</p></section>
    <section class="card"><h2>By difficulty</h2>${["E", "M", "H"].map(d => {
      const items = state.problems.filter(p => p.difficulty === d);
      return progress({ E: "Easy", M: "Medium", H: "Hard" }[d], items.filter(completed).length, items.length,
        `${items.filter(p => p.understanding === "Mastered").length} mastered`);
    }).join("")}</section></div>
    <div class="grid two-col space"><section class="card"><h2>Your practice topics</h2>${state.topics.map(t => {
      const items = state.problems.filter(p => p.topicId === t.id);
      return progress(t.name, items.filter(completed).length, items.length);
    }).join("")}</section><section class="card"><h2>Daily activity</h2><p class="muted">Actual study minutes, not estimated effort.</p>${activityChart(stats.activity)}
    <h3>Completed ≠ mastered</h3><p class="muted">Mastery means solving independently, explaining the algorithm, analyzing complexity, and answering follow-up questions.</p>
    <div class="notice info">Unknown historical dates, time, attempts, and assistance levels stay blank. A solution file is not proof of mastery.</div>
    <button data-view="reviews">Make room for review →</button></section></div></div></details>`;
}
function filteredProblems() {
  let items = state.problems.filter(p => (!filters.text || `${p.id} ${p.title}`.toLowerCase().includes(filters.text.toLowerCase()))
    && (!filters.topic || p.topicId === filters.topic) && (!filters.status || p.status === filters.status)
    && (!filters.difficulty || p.difficulty === filters.difficulty));
  const sorters = {
    title: (a, b) => a.title.localeCompare(b.title),
    difficulty: (a, b) => ["E", "M", "H"].indexOf(a.difficulty) - ["E", "M", "H"].indexOf(b.difficulty),
    status: (a, b) => STATUSES.indexOf(a.status) - STATUSES.indexOf(b.status),
    priority: (a, b) => ["High", "Medium", "Low", null].indexOf(a.priority) - ["High", "Medium", "Low", null].indexOf(b.priority)
  };
  if (sorters[filters.sort]) items.sort(sorters[filters.sort]);
  return items;
}
function curriculum() {
  const items = filteredProblems();
  return heading("Practice", `${items.length} problems. One topic at a time.`, `<button data-action="add-problem">+ Add problem</button>`)
    + `<div class="search-filters"><label>Search<input id="search" value="${e(filters.text)}" placeholder="Problem name or LeetCode ID"></label>
    <label>Status<select data-filter="status">${option("", filters.status, "All statuses")}${choices(STATUSES, filters.status)}</select></label></div>
    <details class="disclosure filter-options"${filters.topic || filters.difficulty || filters.sort !== "curriculum" ? " open" : ""}><summary>More filters</summary><div class="filters disclosure-body">
    <label>Topic<select data-filter="topic">${option("", filters.topic, "All topics")}${topicOptions(filters.topic)}</select></label>
    <label>Difficulty<select data-filter="difficulty">${option("", filters.difficulty, "All levels")}${["E", "M", "H"].map(x => option(x, filters.difficulty, { E: "Easy", M: "Medium", H: "Hard" }[x])).join("")}</select></label>
    <label>Sort within topic<select data-filter="sort">${["curriculum", "title", "difficulty", "status", "priority"].map(x => option(x, filters.sort, x === "curriculum" ? "Recommended order" : x[0].toUpperCase() + x.slice(1))).join("")}</select></label></div></details>`
    + state.topics.map((t, index) => {
      const rows = items.filter(p => p.topicId === t.id);
      if (!rows.length) return "";
      const all = state.problems.filter(p => p.topicId === t.id), done = all.filter(completed).length;
      const open = expanded.has(t.id) || !!filters.text;
      return `<details class="topic" data-topic="${t.id}"${open ? " open" : ""}><summary><span class="muted topic-number">${String(index + 1).padStart(2, "0")}</span><span class="topic-name"><strong>${e(t.name)}</strong></span><span class="topic-completion"><span><small>${done}/${all.length} complete</small><small>${percent(done, all.length)}%</small></span><progress aria-label="${e(t.name)} completion" max="${all.length || 1}" value="${done}"></progress></span></summary>
      <div class="topic-body">
      ${t.theory.length ? `<details class="topic-theory"><summary>Theory to revisit before this topic</summary><ul>${t.theory.map(x => `<li>${e(x)}</li>`).join("")}</ul></details>` : ""}
      <div class="table-scroll"><table class="problem-list"><thead><tr><th>Problem</th><th>Difficulty</th><th>Status</th></tr></thead><tbody>${rows.map(p => `<tr><td class="name"><button data-edit="${p.id}">${p.id}. ${e(p.title)}</button>${p.group ? `<small>${e(p.group)}</small>` : ""}</td><td>${diff(p)}</td><td>${badge(p.status)}</td></tr>`).join("")}</tbody></table></div>
      <details class="disclosure topic-options"><summary>Topic options</summary><div class="topic-controls disclosure-body"><small>${e(t.note || "Estimates are flexible, not deadlines.")}</small><div class="actions"><button data-topic-edit="${t.id}">Schedule & notes</button><button aria-label="Move ${e(t.name)} up" data-move-topic="${t.id}" data-direction="-1"${index === 0 ? " disabled" : ""}>↑</button><button aria-label="Move ${e(t.name)} down" data-move-topic="${t.id}" data-direction="1"${index === state.topics.length - 1 ? " disabled" : ""}>↓</button></div></div></details>
      </div></details>`;
    }).join("") + (!items.length ? `<div class="empty">No problems match these filters.</div>` : "");
}
function reviews() {
  const queue = state.problems.filter(p => p.reviewRequired).sort((a, b) => (a.nextReview || "").localeCompare(b.nextReview || ""));
  return heading("Review queue", "Rebuild the skill without the hint. A failed recall is useful feedback.", `<button data-view="curriculum">Add from practice</button>`)
    + `<div class="notice info">Intervals: ${state.settings.intervals.join(" → ")} days. Again resets to the first interval; Hard keeps the stage; Good advances one; Easy advances two. Mastery is never awarded automatically.</div>
    <section class="card">${queue.length ? queue.map(p => `<div class="review-row"><div class="review-info"><button class="ghost" data-edit="${p.id}">${p.id}. ${e(p.title)}</button><small>${badge(p.status)} ${p.nextReview ? `${p.nextReview <= today() ? "Due" : "Scheduled"}: ${p.nextReview}` : "Ready to revisit"} · ${p.reviews.length} review${p.reviews.length === 1 ? "" : "s"}</small></div><button class="review-action" data-review="${p.id}">Record review</button></div>`).join("") : `<div class="empty">Your queue is clear. Add a problem through its detail panel.</div>`}</section>${designUI.reviewSection()}`;
}
function notesView() {
  const notes = allNotes(state), doc = notes.find(n => n.id === activeNote);
  const intro = `<div class="notice info">Markdown reminders are kept with your private synced workspace. ${syncEngine ? "They arrive automatically with sync." : '<button data-view="data">Connect sync</button> to load them on this device.'}</div>`;
  if (activeNote) {
    const owner = state.companyPrep?.companies.find(c => c.documentIds.includes(activeNote));
    if (owner) return heading("Company interview preparation", "This guide now lives with its company, separate from technical study notes.")
      + `<a class="card" href="#companies/${e(owner.id)}/notes${pendingSection && pendingSection !== "note-start" ? "/" + e(pendingSection) : ""}">Open ${e(owner.name)} preparation →</a>`;
    if (!doc) return heading("Study notes", "This note is not available on this device yet.", `<button data-view="notes">Back to library</button>`) + intro;
    const linked = [...new Set(doc.links.map(link => link.problemId))].map(id => state.problems.find(p => p.id === id)).filter(Boolean);
    const top = heading(doc.title, state.topics.find(t => t.id === doc.topicId)?.name || "Interview preparation",
      `<button data-view="notes">Back to library</button><button data-action="download-note">Download Markdown</button>`);
    if (!canRead(doc, state)) return top + `<div class="notice">These notes contain solutions. Start the linked problems before opening them.</div><div class="actions">${linked.filter(p => !attempted(p)).map(p => `<button data-edit="${p.id}">${e(p.title)}</button>`).join("")}</div>`;
    const contents = headings(doc.markdown).filter(h => h.level === 2);
    const related = notes.filter(n => n.id !== doc.id && n.topicId === doc.topicId
      && (noteKind(doc) === "reference" ? noteKind(n) === "problem" : noteKind(n) === "reference"));
    return top + `<div class="actions note-problems">${linked.map(p => `<button data-edit="${p.id}">${p.id}. ${e(p.title)}</button>`).join("")}</div>
    ${related.length ? `<nav class="note-related" aria-label="Related notes">${related.map(n => `<a href="${e(noteUrl(n.id))}">${noteKind(n) === "reference" ? "Topic reference · " : ""}${e(n.title)} →</a>`).join("")}</nav>` : ""}
    ${contents.length ? `<details class="disclosure note-contents"><summary>On this page · ${contents.length} sections</summary><nav aria-label="Note contents">${contents.map(h => `<a href="${e(noteUrl(doc.id, h.id))}">${e(h.text)}</a>`).join("")}</nav></details>` : ""}
    <article class="card note-body" id="note-start" tabindex="-1">${renderMarkdown(doc.markdown, doc.id, { skipTitle: true, foldSections: true })}</article>
    <p class="fine space">Source: ${e(doc.source)}. References to local C++ files remain in your Interviews folder.</p>`;
  }
  const query = noteSearch.trim().toLowerCase();
  const filtered = notes.filter(n => `${n.title} ${canRead(n, state) ? n.markdown : ""}`.toLowerCase().includes(query));
  const groups = [...state.topics.map(t => ({ id: t.id, name: t.name })), { id: null, name: "Interview preparation" }];
  const card = n => `<a class="card note-card note-${e(noteKind(n))}" href="${e(noteUrl(n.id))}"><span class="badge">${({ reference: "Topic reference", problem: "Problem notes", archive: "Detailed guide", quick: "Personal reminder", guide: "Study guide" })[noteKind(n)]}</span><h3>${e(n.title)}</h3><small>${canRead(n, state) ? noteKind(n) === "reference" ? "Concepts · C++ syntax · Common mistakes" : `${headings(n.markdown).filter(h => h.level === 2).length} short sections` : "Unlock by starting the linked problems"}</small><span class="note-open">Read notes →</span></a>`;
  return heading("Study notes", "Start with a topic reference. Open a problem when you need its examples or your mistakes.")
    + `<label class="notes-search">Search notes<input id="notes-search" value="${e(noteSearch)}" placeholder="Problem, concept, or a mistake to revisit"></label>`
    + (!(state.documents || []).length ? intro : "")
    + groups.map(group => {
      const docs = filtered.filter(n => n.topicId === group.id);
      const references = docs.filter(n => noteKind(n) === "reference");
      const main = docs.filter(n => ["problem", "guide"].includes(noteKind(n)));
      const extra = docs.filter(n => ["archive", "quick"].includes(noteKind(n)));
      return docs.length ? `<section class="notes-group"><h2>${e(group.name)}</h2>
        ${references.length ? `<div class="grid note-cards topic-references">${references.map(card).join("")}</div>` : ""}
        ${main.length ? `<div class="grid note-cards">${main.map(card).join("")}</div>` : ""}
        ${extra.length ? `<details class="disclosure note-archive"${query ? " open" : ""}><summary>Detailed guides & personal reminders · ${extra.length}</summary><div class="grid note-cards">${extra.map(card).join("")}</div></details>` : ""}</section>` : "";
    }).join("") + (!filtered.length ? `<div class="empty">${notes.length ? "No matching notes." : "Your reminders will appear here after sync. Quick notes from attempted problems appear here too."}</div>` : "");
}
function navigate(nextView, docId = null, section = "") {
  closeMenu();
  view = nextView; activeNote = docId; pendingSection = section || (docId ? "note-start" : null);
  history.pushState(null, "", docId ? noteUrl(docId, section) : `#${nextView}`);
  render();
  if (!docId) window.scrollTo({ top: 0 });
}
function readRoute() {
  const parts = location.hash.slice(1).split("/");
  if (["overview", "curriculum", "reviews", "planner", "data", "notes", "companies", "design"].includes(parts[0])) {
    view = parts[0];
    try { activeNote = view === "notes" && parts[1] ? decodeURIComponent(parts[1]) : null;
      pendingSection = activeNote ? decodeURIComponent(parts[2] || "note-start") : null;
    } catch { activeNote = null; pendingSection = null; }
  } else { view = "overview"; activeNote = null; pendingSection = null; }
}
function planner() {
  const plan = state.plans[selectedDate] || [], goal = state.dailyGoals[selectedDate] ?? state.settings.dailyMinutes;
  const planned = plan.reduce((a, p) => a + p.minutes, 0);
  const actual = state.sessions.filter(s => s.date === selectedDate).reduce((a, s) => a + s.minutes, 0) + designUI.minutesOn(selectedDate);
  return heading("Daily planner", "Balance new problems with spaced repetition. Estimates can move.")
    + `<div class="plan-controls"><label>Study date<input id="plan-date" type="date" value="${selectedDate}"></label><label>Daily goal (minutes)<input id="day-goal" type="number" min="0" max="1440" value="${goal}"></label><button data-action="save-goal">Save goal</button><button data-action="carry">Move unfinished to next day</button></div>
    <div class="grid metrics">${[["Planned", `${planned} min`], ["Logged", `${actual} min`], ["Budget", `${goal} min`], ["Remaining budget", `${Math.max(0, goal - planned)} min`]].map(([k, v]) => `<div class="metric"><div class="label">${k}</div><div class="value">${v}</div></div>`).join("")}</div>
    ${planned > goal ? `<div class="notice">Your plan is ${planned - goal} minutes over budget. Reduce the scope or move an item; the schedule is not a deadline.</div>` : ""}
    <section class="card"><h2>Add to the day</h2><form id="plan-form" class="inline-form">
    <label>Problem or topic<select name="planItem"><optgroup label="Practice problems">${state.problems.map(p => option(String(p.id), "", `${p.id}. ${p.title}`)).join("")}</optgroup>${designUI.planOptions()}</select></label>
    ${select("Session type", "kind", option("new", "new", "New / continue") + option("review", "", "Review"))}
    ${field("Planned minutes", "minutes", 30, "number", 'min="0" max="1440" required')}
    <button class="primary">Add to plan</button></form></section>
    <section class="card space"><h2>Your sessions</h2>${plan.length ? plan.map((item, index) => {
      if (item.designId) return designUI.planRow(item, index);
      const p = state.problems.find(p => p.id === item.problemId);
      return `<div class="plan-row"><input aria-label="Session finished: ${e(p.title)}" type="checkbox" data-plan-done="${index}"${item.done ? " checked" : ""}><div><button class="ghost" data-edit="${p.id}">${e(p.title)}</button><small>${item.kind === "review" ? "Review" : "New / continue"} · ${item.minutes} planned minutes</small></div><div class="actions"><button data-log="${p.id}">Log time</button>${item.kind === "review" ? `<button data-review="${p.id}">Review</button>` : ""}<button class="danger" data-plan-remove="${index}" aria-label="Remove ${e(p.title)} from plan">×</button></div></div>`;
    }).join("") : `<div class="empty">No sessions planned. Try one new problem and one short review.</div>`}<p class="fine space">Checking a session finishes the plan item, not the problem. Update problem status separately.</p></section>
    <section class="card space"><h2>Logged time</h2>${state.sessions.map((s, index) => ({ s, index })).filter(({ s }) => s.date === selectedDate).map(({ s, index }) => `<div class="plan-row"><div>${e(state.problems.find(p => p.id === s.problemId)?.title)}<small> · ${s.minutes} minutes</small></div><button class="danger" data-session-remove="${index}">Remove log</button></div>`).join("") + designUI.sessionRows(selectedDate) || `<p class="muted">No time logged on this date.</p>`}</section>`;
}
function dataView() {
  return heading("Your data, your workspace.", "Local-first storage with optional automatic sync through your GitHub account.")
    + `<section class="card"><h2>Automatic device sync</h2>
    <p id="sync-detail" role="status">${e(syncMessage)}</p>
    <p class="muted">Connect once on each device. Saved edits upload automatically; other connected devices check every 30 seconds while this page is open. Offline changes stay here until you reconnect.</p>
    <div id="sync-conflict"${syncKind === "conflict" ? "" : " hidden"} class="notice">
    <strong>Different copies need your decision.</strong><p>No copy has been overwritten. Download both copies before choosing; the chosen workspace replaces the other one.</p>
    <div class="actions"><button data-action="sync-backup">Download both copies</button><button data-action="sync-local">Keep this device</button><button data-action="sync-cloud">Use cloud copy</button></div></div>
    ${syncEngine ? `<div class="actions"><button data-action="sync-now">Sync now</button><button data-action="sync-disconnect">Disconnect this device</button></div>
    <p class="fine space">Sync target: ${e(SYNC_REPO)}. Disconnecting keeps your local progress and the cloud copy.</p>`
      : `<ol class="list"><li><a href="https://github.com/settings/personal-access-tokens/new?name=Interview+Atlas+sync&amp;target_name=Lazzaro98&amp;expires_in=90&amp;contents=write" target="_blank" rel="noreferrer">Create a fine-grained GitHub token</a>.</li>
    <li>Choose <strong>Only select repositories → interview-tracker-data</strong>, and <strong>Contents → Read and write</strong>. Keep other permissions unchanged; set an expiration.</li>
    <li>Paste it below on each device. Never send the token in chat or put it in a URL.</li></ol>
    <form id="sync-form" class="grid">
    <label>Fine-grained token<input name="token" type="password" autocomplete="off" spellcheck="false" required placeholder="github_pat_…"></label>
    <label><input name="remember" type="checkbox"> Remember on this trusted device</label>
    <p class="fine">Without Remember, the token lasts for this tab's session. Remember stores it unencrypted in browser storage; scripts on this site can access it. Only use a token restricted to the data repository. Your token is sent only to api.github.com, never included in backups or the public site.</p>
    <button class="primary">Connect sync</button></form>`}</section>
    <div class="grid two-col space"><section class="card"><h2>Backup & transfer</h2><p class="muted">JSON backups are still recommended. Clearing browser data removes this device's copy and saved connection. Reconnect to recover your last synced workspace.</p>
    <div class="actions"><button class="primary" data-action="export">Export JSON</button><button data-action="import">Import JSON</button><button data-action="csv">Export CSV</button></div>
    <p class="fine space">JSON is the full, restorable backup, including review history and daily plans. CSV is a spreadsheet report, not a backup. Import replaces this browser's current workspace and is synced when connected.</p>
    ${brokenStorage ? `<button class="danger" data-action="recover">Download damaged stored data</button>` : ""}
    <div class="notice info space">The public application contains a generic curriculum only. A personal setup link decrypts your initial progress in your browser. Keep that link private. It is an initial snapshot, not cross-device sync.</div></section>
    <section class="card"><h2>Study settings</h2><form id="settings-form" class="grid">
    ${field("Default daily budget (minutes)", "dailyMinutes", state.settings.dailyMinutes, "number", 'min="0" max="1440" required')}
    ${field("Review intervals (days, comma-separated)", "intervals", state.settings.intervals.join(", "), "text", "required")}
    <small>Increasing positive whole days. Changes affect future reviews, not existing scheduled dates.</small><button class="primary">Save settings</button></form></section></div>
    <section class="card space help"><h2>What the numbers mean</h2><ul class="list"><li>Completion includes DONE and REVIEW. Mastery additionally requires all four mastery checks.</li><li>Independence is recorded separately from understanding. Unspecified assistance levels remain “Not recorded”.</li><li>Streaks and daily activity use dated time logs. Unknown historical time is never assigned to a made-up day.</li><li>Patterns and personal solution notes are hidden until a problem has been started. Problem titles and theory prerequisites remain visible.</li><li>Review Required is independent of completion. A successful review keeps the next repetition scheduled.</li></ul></section>`;
}
function render() {
  document.querySelectorAll("[data-view]").forEach(b => {
    b.classList.toggle("active", b.dataset.view === view);
    if (b.closest("nav")) b.setAttribute("aria-current", b.dataset.view === view ? "page" : "false");
  });
  $("#review-count").textContent = state.problems.filter(p => p.reviewRequired).length + designUI.reviewCount() || "";
  $("#menu-current").textContent = ({ overview: "Overview", curriculum: "Practice", reviews: "Review queue", notes: "Study notes",
    companies: "Company Interview Prep", design: designUI.label(), planner: "Daily planner", data: "Data & settings" })[view];
  $("#content").innerHTML = (storageBlocked ? `<div class="notice storage-warning">Stored data could not be loaded safely. It has NOT been overwritten. Use Data & settings to export/recover or import a valid backup.</div>` : "")
    + ({ overview, curriculum, reviews, planner, data: dataView, notes: notesView, companies: companyUI.view, design: designUI.view }[view])();
  document.querySelectorAll("details[data-topic]").forEach(d => d.addEventListener("toggle", () => {
    if (d.open) expanded.add(d.dataset.topic); else expanded.delete(d.dataset.topic);
  }));
  if (view === "notes" && pendingSection && $("#note-start")) {
    const target = document.getElementById(pendingSection) || $("#note-start");
    for (let parent = target.parentElement; parent; parent = parent.parentElement)
      if (parent.tagName === "DETAILS") parent.open = true;
    pendingSection = null;
    target.scrollIntoView({ block: "start" }); target.focus({ preventScroll: true });
  }
  if (view === "companies" && location.hash.split("/")[3]) {
    const target = document.getElementById(location.hash.split("/")[3]);
    if (target) {
      for (let parent = target.parentElement; parent; parent = parent.parentElement)
        if (parent.tagName === "DETAILS") parent.open = true;
      target.scrollIntoView({ block: "start" }); target.focus({ preventScroll: true });
    }
  }
}
function openDialog(title, body, className = "") {
  $("#editor").className = className;
  $("#editor").innerHTML = `<div class="dialog-header"><h2 id="dialog-title">${e(title)}</h2><button data-action="close" aria-label="Close dialog">×</button></div>${body}`;
  if (!$("#editor").open) $("#editor").showModal();
}
function editProblem(id = null) {
  editId = id;
  const p = id ? state.problems.find(p => p.id === id) : problemDefaults(1, "", "E", state.topics[0].id);
  const reveal = !id || attempted(p);
  const description = descriptionFor(p);
  const linkedDocs = reveal ? (state.documents || []).filter(doc => doc.links.some(link => link.problemId === id)
    || (doc.topicId === p.topicId && noteKind(doc) === "reference")) : [];
  const identityFields = `${field("LeetCode ID", "id", id || "", "number", `min="1" required ${id ? "readonly" : ""}`)}
    ${field("Problem name", "title", p.title, "text", "required")}
    ${field("Direct LeetCode link", "url", p.url, "url", "required")}
    ${select("Topic", "topicId", topicOptions(p.topicId))}
    ${select("Difficulty", "difficulty", choices(["E", "M", "H"], p.difficulty))}`;
  openDialog(id ? `${p.id}. ${p.title}` : "Add a problem", `
    ${id ? `<div class="problem-meta">${diff(p)}<a href="${e(p.url)}" target="_blank" rel="noopener noreferrer">Open on LeetCode ↗</a></div>` : ""}
    ${id ? `<details class="problem-statement" open><summary>Problem</summary><div class="note-body">
      ${description.text ? renderMarkdown(description.text, `problem-${id}`) : `<p>No description added yet. Add one under More details, or open the original problem.</p>`}
      ${description.example ? `<div class="statement-example"><strong>Example</strong><pre><code>${e(description.example[0])}\nResult: ${e(description.example[1])}</code></pre></div>` : ""}
      <p class="fine">${description.custom ? "Your saved description." : "Short restatement in our own words, not the original wording. Full constraints are on LeetCode."}</p>
      </div></details>` : ""}
    ${linkedDocs.length ? `<div class="linked-notes">${linkedDocs.map(doc => `<a href="${e(noteUrl(doc.id, noteKind(doc) === "problem" ? "" : sectionFor(doc, id)))}">${noteKind(doc) === "reference" ? "Topic reference" : "Study notes"} · ${e(doc.title)} →</a>`).join("")}</div>` : ""}
    <form id="problem-form" class="space"><div class="grid">
    ${!id ? `<div class="form-grid">${identityFields}</div>` : ""}
    ${select("Status", "status", choices(STATUSES, p.status))}
    ${reveal ? textArea("Personal notes (optional)", "notes", p.notes)
      : `<div><p class="fine">Try it first. Your notes unlock when you start.</p><button type="button" data-start="${p.id}">Start an attempt</button></div>`}
    </div>
    <details class="disclosure space" id="problem-details"><summary>More details</summary>
    <div class="disclosure-body"><div class="form-grid">
    ${id ? identityFields : ""}
    ${textArea("Problem description (optional override)", "description", p.description || "")}
    ${select("Priority", "priority", choices(["High", "Medium", "Low"], p.priority, true))}
    ${select("Independence", "independence", choices(INDEPENDENCE, p.independence, true))}
    ${select("Understanding", "understanding", choices(UNDERSTANDING, p.understanding, true))}
    ${field("Attempts (unknown = blank)", "attempts", p.attempts ?? "", "number", 'min="0"')}
    ${field("Date started", "started", p.started || "", "date", `max="${today()}"`)}
    ${field("Date completed", "completed", p.completed || "", "date", `max="${today()}"`)}
    ${field("Earlier unlogged time (minutes)", "historicalMinutes", p.historicalMinutes ?? "", "number", 'min="0"')}
    <div><label>Total recorded time</label><p>${id ? fmtMinutes(minutesFor(state, id)) : "0m"}</p><small>Earlier time + dated session logs. Leave unknown history blank.</small></div>
    ${reveal ? field("Algorithm pattern", "pattern", p.pattern) + field("Time complexity", "timeComplexity", p.timeComplexity)
      + field("Space complexity", "spaceComplexity", p.spaceComplexity)
      + textArea("My solution (shared with company prep)", "solution", p.solution || "")
      + textArea("Follow-up questions", "followUps", p.followUps || "")
      + textArea("Mistakes to revisit", "mistakes", p.mistakes) : ""}
    <label class="check wide"><input type="checkbox" name="assistanceKnown"${p.assistanceKnown ? " checked" : ""}> Assistance was used (even if its level was not recorded)</label>
    <label class="check"><input type="checkbox" name="reviewRequired"${p.reviewRequired ? " checked" : ""}> Review required</label>
    ${field("Next review date", "nextReview", p.nextReview || "", "date")}
    <div class="wide subsection"><h3>Mastery checks</h3><p class="fine">All four must be true to select Mastered. Completion alone is not enough.</p>
    ${["I can solve it independently", "I can explain why the algorithm works", "I can analyze time and space complexity", "I can answer follow-up questions"].map((text, i) => `<label class="check"><input type="checkbox" name="mastery-${i}"${p.masteryChecks[i] ? " checked" : ""}>${text}</label>`).join("")}</div>
    </div>
    ${id ? `<div class="actions subsection">${reveal ? `<button type="button" data-start="${id}">Start an attempt</button>` : ""}<button type="button" data-log="${id}">Log time</button><button type="button" data-review="${id}">Record review</button><button type="button" data-queue="${id}">Add to review queue</button></div>
    <div class="subsection"><h3>Review history</h3>${p.reviews.length ? `<div class="table-scroll"><table><thead><tr><th>Date</th><th>Outcome</th><th>Next review</th><th>Notes</th></tr></thead><tbody>${p.reviews.map(r => `<tr><td>${r.date}</td><td>${e(r.result)}</td><td>${r.nextReview}</td><td>${e(r.note)}</td></tr>`).join("")}</tbody></table></div>` : `<p class="muted">No reviews yet.</p>`}</div>
    <button class="danger" type="button" data-delete="${id}">Delete problem</button>` : ""}
    </div></details>
    <div class="dialog-footer"><button class="primary">Save problem</button></div></form>`, "problem-editor");
}
function reviewDialog(id) {
  editId = id;
  const p = state.problems.find(p => p.id === id);
  openDialog(`Review · ${p.title}`, `<form id="review-form" class="grid">
    ${select("How did independent recall go?", "result", option("again", "", "Again — needed the solution / could not solve")
      + option("hard", "", "Hard — needed hints") + option("good", "good", "Good — solved independently") + option("easy", "", "Easy — fluent independent recall"))}
    ${textArea("What should you remember next time?", "note", "")}
    <details class="disclosure"><summary>More details</summary><div class="grid disclosure-body">
    ${field("Review date", "date", selectedDate && view === "planner" ? selectedDate : today(), "date", `required max="${today()}"`)}
    ${field("Study minutes (optional)", "minutes", "", "number", 'min="1" max="1440"')}
    </div></details>
    <button class="primary">Save review</button></form>`);
}
function logDialog(id) {
  editId = id;
  openDialog("Log focused study time", `<form id="log-form" class="grid">
    ${field("Minutes", "minutes", "", "number", 'min="1" max="1440" required')}
    <details class="disclosure"><summary>Change date</summary><div class="disclosure-body">
    ${field("Date", "date", view === "planner" ? selectedDate : today(), "date", `required max="${today()}"`)}
    </div></details>
    <button class="primary">Save time</button></form>`);
}
function topicDialog(id) {
  const t = state.topics.find(t => t.id === id);
  openDialog(t.name, `<form id="topic-form" data-id="${id}" class="grid">
    ${field("Planned start", "start", t.start || "", "date")}
    ${field("Estimated study days", "days", t.days ?? "", "number", 'min="0"')}
    ${textArea("Topic notes", "note", t.note)}
    <small>Estimates do not force deadlines or change completion dates.</small>
    <button class="primary">Save topic</button></form>`);
}
document.addEventListener("click", async event => {
  const noteLink = event.target.closest('a[href^="#notes/"]');
  if (noteLink) {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    if ($("#editor").open) {
      if ($("#problem-form")?.dataset.dirty === "true" && !confirm("Leave this problem without saving your edits?")) { event.preventDefault(); return; }
      $("#editor").close();
    }
    return;
  }
  if (event.target.closest(".brand")) { event.preventDefault(); navigate("overview"); return; }
  const button = event.target.closest("button");
  if (!button) return;
  const d = button.dataset;
  if (d.view) { navigate(d.view); return; }
  if (d.edit) return editProblem(Number(d.edit));
  if (d.review) return reviewDialog(Number(d.review));
  if (d.log) return logDialog(Number(d.log));
  if (d.topicEdit) return topicDialog(d.topicEdit);
  if (d.start) {
    if (mutate(s => startAttempt(s.problems.find(p => p.id === Number(d.start))))) {
      editProblem(Number(d.start)); toast("Attempt started. Existing unknown history was not backfilled.");
    }
    return;
  }
  if (d.queue) {
    if (mutate(s => queueReview(s, s.problems.find(p => p.id === Number(d.queue))))) editProblem(Number(d.queue));
    return;
  }
  if (d.delete) {
    if (confirm("Delete this problem and its plans, time logs, and review history? Export a backup first if needed.")
      && mutate(s => deleteProblem(s, Number(d.delete)))) $("#editor").close();
    return;
  }
  if (d.moveTopic) {
    mutate(s => { const i = s.topics.findIndex(t => t.id === d.moveTopic), j = i + Number(d.direction);
      if (j >= 0 && j < s.topics.length) [s.topics[i], s.topics[j]] = [s.topics[j], s.topics[i]]; });
    return;
  }
  if (d.planRemove !== undefined) return mutate(s => s.plans[selectedDate].splice(Number(d.planRemove), 1));
  if (d.sessionRemove !== undefined) {
    if (confirm("Remove this time log?")) mutate(s => s.sessions.splice(Number(d.sessionRemove), 1));
    return;
  }
  if (d.action === "close") $("#editor").close();
  if (d.action === "download-note") {
    const doc = allNotes(state).find(n => n.id === activeNote);
    if (doc && canRead(doc, state)) download(`${doc.id}.md`, doc.markdown, "text/markdown;charset=utf-8");
    return;
  }
  if (d.action === "sync-now") { syncEngine?.sync(); return; }
  if (d.action === "sync-disconnect") {
    syncEngine?.stop(); syncEngine = null;
    localStorage.removeItem(TOKEN_KEY); sessionStorage.removeItem(TOKEN_KEY);
    reportSync("Sync disconnected · progress kept on this device"); render(); return;
  }
  if (d.action === "sync-backup" && syncEngine?.conflict) {
    download(`interview-atlas-conflict-${today()}.json`,
      JSON.stringify({ local: state, cloud: syncEngine.conflict.remote }, null, 2), "application/json");
    toast("Both copies downloaded. Each nested workspace can be saved separately and imported."); return;
  }
  if (["sync-local", "sync-cloud"].includes(d.action) && syncEngine?.conflict) {
    if (confirm("Use this entire workspace and replace the other copy? Download both copies first if you need to combine them."))
      await syncEngine.sync(d.action === "sync-local" ? "local" : "cloud");
    return;
  }
  if (d.action === "add-problem") editProblem();
  if (d.action === "export") download(`interview-atlas-${today()}.json`, JSON.stringify(state, null, 2), "application/json");
  if (d.action === "csv") download(`interview-atlas-${today()}.csv`, "\uFEFF" + csvExport(state), "text/csv;charset=utf-8");
  if (d.action === "import") $("#import-file").click();
  if (d.action === "recover") download("interview-atlas-recovery.json", brokenStorage || stored || "", "application/json");
  if (d.action === "save-goal") mutate(s => { s.dailyGoals[selectedDate] = Number($("#day-goal").value); });
  if (d.action === "carry") {
    const from = selectedDate;
    if (mutate(s => carryForward(s, from))) { selectedDate = addDays(from, 1); render(); toast("Unfinished sessions moved to the next day."); }
  }
});
document.addEventListener("change", event => {
  const el = event.target;
  if (el.closest("#problem-form")) $("#problem-form").dataset.dirty = "true";
  if (el.dataset.filter) { filters[el.dataset.filter] = el.value; render(); }
  if (el.id === "plan-date" && el.value) { selectedDate = el.value; render(); }
  if (el.dataset.planDone !== undefined) mutate(s => { s.plans[selectedDate][Number(el.dataset.planDone)].done = el.checked; });
});
document.addEventListener("input", event => {
  if (event.target.closest("#problem-form")) $("#problem-form").dataset.dirty = "true";
  if (event.target.id === "notes-search") {
    noteSearch = event.target.value;
    const position = event.target.selectionStart;
    render(); $("#notes-search").focus(); $("#notes-search").setSelectionRange(position, position); return;
  }
  if (event.target.id !== "search") return;
  filters.text = event.target.value;
  const position = event.target.selectionStart;
  render(); $("#search").focus(); $("#search").setSelectionRange(position, position);
});
document.addEventListener("invalid", event => {
  for (let details = event.target.closest("details"); details; details = details.parentElement?.closest("details"))
    details.open = true;
}, true);
document.addEventListener("submit", event => {
  event.preventDefault();
  const form = event.target, formId = form.getAttribute("id"), f = new FormData(form), val = key => String(f.get(key) ?? "");
  const optionalNumber = key => val(key) === "" ? null : Number(val(key));
  if (formId === "sync-form") {
    try {
      const token = val("token").trim();
      if (!/^github_pat_[A-Za-z0-9_]+$/.test(token)) throw new Error("Use a fine-grained token starting with github_pat_, restricted to interview-tracker-data.");
      localStorage.removeItem(TOKEN_KEY); sessionStorage.removeItem(TOKEN_KEY);
      (f.has("remember") ? localStorage : sessionStorage).setItem(TOKEN_KEY, token);
      form.reset(); startSync(token); render();
    } catch (error) { toast(error.message); }
    return;
  }
  let success = false;
  if (formId === "problem-form") success = mutate(s => {
    const isNew = editId === null;
    let p = isNew ? problemDefaults(Number(val("id")), val("title"), val("difficulty"), val("topicId")) : s.problems.find(p => p.id === editId);
    const oldStatus = p.status;
    for (const key of ["title", "url", "topicId", "difficulty", "status"]) p[key] = val(key).trim();
    for (const key of ["priority", "independence", "understanding", "started", "completed", "nextReview"]) p[key] = val(key) || null;
    p.attempts = optionalNumber("attempts"); p.historicalMinutes = optionalNumber("historicalMinutes");
    if (f.has("pattern")) for (const key of ["pattern", "notes", "mistakes", "timeComplexity", "spaceComplexity"]) p[key] = val(key);
    for (const key of ["solution", "followUps"]) if (f.has(key) && (val(key) || p[key] !== undefined)) p[key] = val(key);
    if (f.has("description") && (val("description") || p.description !== undefined)) p.description = val("description");
    p.assistanceKnown = f.has("assistanceKnown");
    p.reviewRequired = f.has("reviewRequired") || p.status === "REVIEW";
    p.masteryChecks = [0, 1, 2, 3].map(i => f.has(`mastery-${i}`));
    if (!["DONE", "REVIEW"].includes(oldStatus) && completed(p)) {
      p.completed ||= today();
      if (p.assistanceKnown || ["Minor Hint", "Major Hint", "Solution Needed"].includes(p.independence)) queueReview(s, p);
    }
    if (p.status !== "TODO" && p.independence === "Not Attempted") p.independence = null;
    if (!p.reviewRequired) p.nextReview = null;
    if (isNew) { s.problems.push(p); linkNewCurriculumProblem(s, p); }
  });
  if (formId === "review-form") success = mutate(s => {
    const date = val("date");
    if (date > today()) throw new Error("A completed review cannot be in the future.");
    recordReview(s, s.problems.find(p => p.id === editId), val("result"), date, val("note"));
    if (val("minutes")) s.sessions.push({ problemId: editId, date, minutes: Number(val("minutes")) });
  });
  if (formId === "log-form") success = mutate(s => {
    if (val("date") > today()) throw new Error("Actual study time cannot be logged in the future.");
    s.sessions.push({ problemId: editId, date: val("date"), minutes: Number(val("minutes")) });
  });
  if (formId === "topic-form") success = mutate(s => {
    const t = s.topics.find(t => t.id === form.dataset.id);
    t.start = val("start") || null; t.days = optionalNumber("days"); t.note = val("note");
  });
  if (formId === "plan-form") success = mutate(s => {
    s.plans[selectedDate] ||= [];
    const choice = val("planItem"), base = { kind: val("kind"), minutes: Number(val("minutes")) };
    addToPlan(s, selectedDate, choice.startsWith("design:") ? { designId: choice.slice(7), ...base } : { problemId: Number(choice), ...base });
  });
  if (formId === "settings-form") success = mutate(s => {
    s.settings.dailyMinutes = Number(val("dailyMinutes"));
    s.settings.intervals = val("intervals").split(",").map(x => Number(x.trim()));
    for (const p of s.problems) p.reviewStage = Math.min(p.reviewStage, s.settings.intervals.length - 1);
    for (const p of s.companyPrep?.tasks || []) p.reviewStage = Math.min(p.reviewStage, s.settings.intervals.length - 1);
    for (const p of [...(s.systemDesign?.topics || []), ...(s.systemDesign?.problems || [])]) p.reviewStage = Math.min(p.reviewStage, s.settings.intervals.length - 1);
  });
  if (success) { $("#editor").close(); toast("Saved on this device."); }
});
$("#import-file").addEventListener("change", async event => {
  const file = event.target.files[0]; event.target.value = "";
  if (!file) return;
  try {
    if (file.size > 10 * 1024 * 1024) throw new Error("Choose a JSON file smaller than 10 MB.");
    const candidate = validateState(JSON.parse(await file.text()));
    if (candidate.documents === undefined && state.documents) candidate.documents = structuredClone(state.documents);
    if (candidate.companyPrep === undefined && state.companyPrep) candidate.companyPrep = structuredClone(state.companyPrep);
    if (candidate.systemDesign === undefined && state.systemDesign) candidate.systemDesign = structuredClone(state.systemDesign);
    if (!confirm(`Replace this browser's workspace with ${candidate.problems.length} problems from this backup?${syncEngine ? " This change will also sync to connected devices." : ""}`)) return;
    persist(candidate, true); render(); toast(syncEngine ? "Backup imported. Sync scheduled." : "Backup imported. Other devices are unchanged.");
  } catch (error) { toast(`Import failed: ${error.message}`); }
});
window.addEventListener("storage", event => {
  if (event.key === KEY && event.newValue !== stored) {
    $("#save-state").textContent = "Changed in another tab — reload before editing";
    toast("Another tab updated your data. Reload this tab before saving.");
  }
});
async function initialize() {
  try {
    stored = localStorage.getItem(KEY);
    if (stored) state = validateState(JSON.parse(stored));
    $("#save-state").textContent = stored ? "Loaded from this device" : "Local-first · export regularly";
  } catch {
    storageBlocked = true; brokenStorage = stored;
    $("#save-state").textContent = "Storage needs attention";
  }
  const setupKey = new URLSearchParams(location.hash.slice(1)).get("key");
  if (setupKey) {
    try {
      const decode = text => Uint8Array.from(atob(text.replaceAll("-", "+").replaceAll("_", "/")), c => c.charCodeAt(0));
      const response = await fetch("./bootstrap.json", { cache: "no-store" });
      if (!response.ok) throw new Error("Initial progress could not be downloaded.");
      const encrypted = await response.json();
      const key = await crypto.subtle.importKey("raw", decode(setupKey), "AES-GCM", false, ["decrypt"]);
      const clear = await crypto.subtle.decrypt({ name: "AES-GCM", iv: decode(encrypted.iv) }, key, decode(encrypted.data));
      const candidate = validateState(JSON.parse(new TextDecoder().decode(clear)));
      if (!stored || confirm("This device already has progress. Replace it with the initial private snapshot? Export first if you want to keep it.")) persist(candidate, true);
      history.replaceState(null, "", location.pathname + location.search);
    } catch {
      toast("The personal setup link could not be loaded. Keep the link and retry, or import your JSON backup.");
    }
  }
  const next = statistics(state).next;
  if (next) expanded.add(next.topicId);
  readRoute();
  try {
    const token = localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY);
    if (token) startSync(token);
  } catch { reportSync("Sync storage unavailable", "error"); }
  render();
}
window.addEventListener("online", () => syncEngine?.schedule(0));
window.addEventListener("hashchange", () => {
  closeMenu(); readRoute(); render();
  if (view === "companies" && !location.hash.split("/")[3]) window.scrollTo({ top: 0 });
  if (view === "design") window.scrollTo({ top: 0 });
});
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") syncEngine?.schedule(0);
});
$("#editor").addEventListener("close", () => syncEngine?.schedule());
const designUI = createDesignUI({ state: () => state, mutate, dialog: openDialog, close: () => $("#editor").close(), toast, download, render });
const companyUI = createCompanyUI({ state: () => state, mutate, dialog: openDialog, close: () => $("#editor").close(), toast, download, render });
function closeMenu() {
  $(".sidebar").classList.remove("menu-open");
  $("#menu-toggle").setAttribute("aria-expanded", "false");
  $("#menu-toggle").setAttribute("aria-label", "Open navigation");
}
$("#menu-toggle").addEventListener("click", () => {
  const open = $(".sidebar").classList.toggle("menu-open");
  $("#menu-toggle").setAttribute("aria-expanded", String(open));
  $("#menu-toggle").setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
});
document.addEventListener("click", event => { if (!event.target.closest(".sidebar")) closeMenu(); });
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && $(".sidebar").classList.contains("menu-open")) {
    closeMenu(); $("#menu-toggle").focus();
  }
});
await initialize();
