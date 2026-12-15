import { SD_STATUS_LABEL, SD_STATUSES, SD_UNDERSTANDING, LEVELS, PRIORITIES, RESOURCE_TYPES, TOPIC_CHECKS, PROBLEM_CHECKS,
  PROBLEM_FIELDS, GROUPS, GROUP, TOPICS, PROBLEMS, ITEMS, DASHBOARD_GROUPS, designOf, ensureDesign, ensureItem, recordOf, view as itemView,
  itemMinutes, detailFields, groupOrder, moveTopic, movePhase, phases, recommend, progressOf, groupIds, dueItems, dashboard,
  designSessions, setUnderstanding, logDesignTime, companyLinks, exportDesign, importDesign, problemIds, isTopic } from "./design.js";
import { CATEGORIES, INTRO } from "./design-catalog.js";
import { today, addDays, completed, startAttempt, recordReview, queueReview, addToPlan } from "./model.js";
import { escapeHtml as e, renderMarkdown } from "./notes.js";
import { uid } from "./companies.js";

export const DESIGN_PAGES = [["overview", "Overview"], ["roadmap", "Learning Roadmap"], ["lld", "Low-Level Design"], ["hld", "High-Level Design"],
  ["ai", "AI Infrastructure"], ["problems", "Practical Problems"], ["resources", "Resources"], ["notes", "Notes"]];
const option = (value, selected, label = value) => `<option value="${e(value)}"${value === selected ? " selected" : ""}>${e(label)}</option>`;
const field = (label, name, value = "", type = "text", extra = "") => `<label>${e(label)}<input name="${name}" type="${type}" value="${e(value ?? "")}" ${extra}></label>`;
const area = (label, name, value = "", extra = "") => `<label class="wide">${e(label)}<textarea name="${name}" ${extra}>${e(value ?? "")}</textarea></label>`;
const select = (label, name, values, value, labels = {}) => `<label>${e(label)}<select name="${name}">${values.map(x => option(x, value, labels[x] ?? x)).join("")}</select></label>`;
const sd = (action, label, id = "", extra = "") => `<button type="button" data-sd="${action}" data-id="${e(id)}" ${extra}>${e(label)}</button>`;
const statusBadge = status => `<span class="badge ${{ "TODO": "todo", "IN PROGRESS": "in-progress", "DONE": "done", "REVIEW": "review" }[status]}">${e(SD_STATUS_LABEL[status])}</span>`;
const levelBadge = level => `<span class="badge ${{ Beginner: "easy", Intermediate: "medium", Advanced: "hard" }[level]}">${e(level)}</span>`;
const pct = (n, d) => d ? Math.round(n / d * 100) : 0;
const fmt = n => n >= 60 ? `${Math.floor(n / 60)}h ${n % 60}m` : `${n}m`;
const bar = (label, p, note = "") => `<div class="progress-row"><header><span>${e(label)}</span><span>${p.done}/${p.total} · ${p.percent}%</span></header><progress aria-label="${e(label)} completion" value="${p.done}" max="${p.total || 1}"></progress><small>${p.mastered} mastered${note ? ` · ${e(note)}` : ""}</small></div>`;
const form = (type, id, body, label = "Save") => `<form id="sd-${type}" data-id="${e(id)}" class="grid">${body}<div class="dialog-footer"><button class="primary">${e(label)}</button></div></form>`;
const disclosure = (label, body, open = false) => `<details class="disclosure space"${open ? " open" : ""}><summary>${e(label)}</summary><div class="grid disclosure-body">${body}</div></details>`;
const SORTS = [["order", "Roadmap order"], ["title", "Title"], ["priority", "Priority"], ["difficulty", "Difficulty"], ["status", "Status"], ["review", "Next review"]];
const emptyFilters = () => ({ text: "", status: "", understanding: "", difficulty: "", priority: "", due: false, sort: "order" });

export function createDesignUI({ state: read, mutate, dialog, close, toast, download, render }) {
  let filters = emptyFilters();
  const openGroups = new Set();
  const route = () => location.hash.slice(1).split("/").map(x => { try { return decodeURIComponent(x); } catch { return ""; } });
  const page = () => DESIGN_PAGES.some(([id]) => id === route()[1]) ? route()[1] : "overview";
  const label = () => DESIGN_PAGES.find(([id]) => id === page())[1];
  const update = fn => mutate(s => { ensureDesign(s); fn(s); });
  const v = id => itemView(read(), id);

  // ---------- Shared fragments ----------
  const filtersActive = () => Object.entries(filters).some(([k, x]) => k !== "sort" && x);
  function matches(x) {
    const r = x.rec, q = filters.text.trim().toLowerCase();
    return (!q || `${x.title} ${x.description} ${r.notes}`.toLowerCase().includes(q)) && (!filters.status || r.status === filters.status)
      && (!filters.understanding || r.understanding === filters.understanding) && (!filters.difficulty || x.difficulty === filters.difficulty)
      && (!filters.priority || x.priority === filters.priority) && (!filters.due || (r.reviewRequired && r.nextReview && r.nextReview <= today()));
  }
  function sorted(items) {
    const by = {
      title: (a, b) => a.title.localeCompare(b.title), priority: (a, b) => PRIORITIES.indexOf(a.priority) - PRIORITIES.indexOf(b.priority),
      difficulty: (a, b) => LEVELS.indexOf(a.difficulty) - LEVELS.indexOf(b.difficulty),
      status: (a, b) => SD_STATUSES.indexOf(a.rec.status) - SD_STATUSES.indexOf(b.rec.status),
      review: (a, b) => (a.rec.nextReview || "9999").localeCompare(b.rec.nextReview || "9999")
    }[filters.sort];
    return by ? [...items].sort(by) : items;
  }
  const filterBar = (placeholder = "Topic, description or your notes") => `<div class="search-filters"><label>Search<input name="sd-search" value="${e(filters.text)}" placeholder="${e(placeholder)}"></label>
    <label>Status<select data-sdfilter="status">${option("", filters.status, "All statuses")}${SD_STATUSES.map(x => option(x, filters.status, SD_STATUS_LABEL[x])).join("")}</select></label></div>
    <details class="disclosure filter-options"${["understanding", "difficulty", "priority", "due"].some(k => filters[k]) || filters.sort !== "order" ? " open" : ""}><summary>More filters & sorting</summary><div class="filters sd-filters disclosure-body">
    <label>Understanding<select data-sdfilter="understanding">${option("", filters.understanding, "All levels")}${SD_UNDERSTANDING.map(x => option(x, filters.understanding)).join("")}</select></label>
    <label>Difficulty<select data-sdfilter="difficulty">${option("", filters.difficulty, "All")}${LEVELS.map(x => option(x, filters.difficulty)).join("")}</select></label>
    <label>Priority<select data-sdfilter="priority">${option("", filters.priority, "All")}${PRIORITIES.map(x => option(x, filters.priority)).join("")}</select></label>
    <label>Sort<select data-sdfilter="sort">${SORTS.map(([x, l]) => option(x, filters.sort, l)).join("")}</select></label>
    <label class="check"><input type="checkbox" data-sdfilter="due"${filters.due ? " checked" : ""}>Due for review only</label></div></details>
    <div class="actions sd-filter-actions">${sd("clear-filters", "Clear filters")}${sd("expand", "Expand all")}${sd("collapse", "Collapse all")}</div>`;
  function row(x) {
    const r = x.rec, links = x.type === "problem" ? companyLinks(read(), x.id) : [];
    return `<div class="sd-row"><div class="sd-row-main"><button class="ghost" data-sd="open" data-id="${x.id}">${e(x.title)}</button><small>${e(x.description)}</small>
      ${links.length ? `<small class="sd-company">Asked at: ${e([...new Set(links.map(l => l.company.name))].join(", "))}</small>` : ""}</div>
      <div class="sd-row-meta">${statusBadge(r.status)}${levelBadge(x.difficulty)}<span class="badge priority-${x.priority.toLowerCase()}">${e(x.priority)}</span>
      <small>${e(r.understanding)}${r.nextReview ? ` · Review ${e(r.nextReview)}` : ""}${itemMinutes(r) ? ` · ${fmt(itemMinutes(r))}` : ""}</small></div></div>`;
  }
  function groupSection(group, ids, { number = "", extra = "" } = {}) {
    const all = ids.map(v), shown = sorted(all.filter(matches));
    if (filtersActive() && !shown.length) return "";
    const p = progressOf(read(), ids), open = openGroups.has(group.id) || !!filters.text.trim() || (filtersActive() && shown.length > 0);
    return `<details class="topic sd-group" data-sdgroup="${e(group.id)}"${open ? " open" : ""}><summary>${number ? `<span class="muted topic-number">${number}</span>` : ""}<span class="topic-name"><strong>${e(group.name)}</strong>${group.kind ? `<small>${group.kind === "pattern" ? "Design pattern fields available" : "Distributed-systems fields available"}</small>` : ""}</span>
      <span class="topic-completion"><span><small>${p.done}/${p.total} complete</small><small>${p.percent}%</small></span><progress aria-label="${e(group.name)} completion" max="${p.total || 1}" value="${p.done}"></progress></span></summary>
      <div class="topic-body">${shown.map(row).join("") || `<p class="muted">No items match these filters.</p>`}${extra}</div></details>`;
  }
  const itemOptions = (selected, onlyTopics = true) => GROUPS.map(g => `<optgroup label="${e(g.name)}">${g.topicIds.map(id =>
    `<option value="${id}"${selected.includes(id) ? " selected" : ""}>${e(ITEMS.get(id).title)}</option>`).join("")}</optgroup>`).join("")
    + (onlyTopics ? "" : ["LLD", "HLD"].map(t => `<optgroup label="${t} practical problems">${problemIds(t).map(id =>
      `<option value="${id}"${selected.includes(id) ? " selected" : ""}>${e(ITEMS.get(id).title)}</option>`).join("")}</optgroup>`).join(""));
  const chips = ids => ids.length ? `<div class="sd-chips">${ids.map(id => { const x = v(id); return `<button type="button" data-sd="open" data-id="${id}">${e(x.title)} · ${e(SD_STATUS_LABEL[x.rec.status])}</button>`; }).join("")}</div>` : `<p class="muted">None.</p>`;

  // ---------- Pages ----------
  function header() {
    const descriptions = { overview: "Learn System Design from the foundations: LLD, HLD, distributed systems and interview practice.",
      roadmap: "A flexible phase plan. Every topic stays open — phases are guidance, not gates.",
      lld: "Object-oriented design, design principles, design patterns and concurrency.",
      hld: "Building blocks of large systems, from networking to distributed systems and observability.",
      ai: "Advanced specialization for AI infrastructure roles. Reorder it as your interviews require.",
      problems: "A reusable interview method plus LLD and HLD practice problems. No solutions are prefilled.",
      resources: "Books, courses, articles, videos and documentation — linked to the topics they cover.",
      notes: "Your own System Design notes in Markdown, plus every topic and problem where you wrote something." };
    return `<div class="heading"><div><h1>System Design · ${e(label())}</h1><p>${e(descriptions[page()])}</p></div></div>
      <nav class="sd-subnav" aria-label="System Design sections">${DESIGN_PAGES.map(([id, name]) => `<a href="#design/${id}"${id === page() ? ' aria-current="page"' : ""}>${e(name)}</a>`).join("")}</nav>`;
  }
  function diagram() {
    return `<figure class="sd-diagram" aria-label="How System Design areas connect">
      <div class="sd-node sd-patterns"><strong>Design Patterns</strong><small>reusable code-level solutions</small></div><span class="sd-arrow" aria-hidden="true">→</span>
      <div class="sd-node sd-lld"><strong>Low-Level Design</strong><small>classes · interfaces · concurrency</small></div><span class="sd-arrow sd-arrow-out" aria-hidden="true">↘</span>
      <div class="sd-node sd-practice"><strong>Practical Interview Problems</strong><small>apply both with the interview method</small></div>
      <span class="sd-link" aria-hidden="true">⇅</span><small class="sd-link-text">HLD decides which components exist; LLD decides how one is built</small>
      <div class="sd-node sd-distributed"><strong>Distributed Systems</strong><small>consistency · replication · failures</small></div><span class="sd-arrow" aria-hidden="true">→</span>
      <div class="sd-node sd-hld"><strong>High-Level Design</strong><small>services · storage · caching · messaging</small></div><span class="sd-arrow sd-arrow-out" aria-hidden="true">↗</span>
      <figcaption class="fine">Patterns feed LLD, distributed-systems theory feeds HLD, LLD and HLD inform each other, and practical problems combine both.</figcaption></figure>`;
  }
  function overview() {
    const s = read(), d = dashboard(s), next = d.next && v(d.next), fresh = !designOf(s).topics.length && !designOf(s).problems.length;
    const metric = (labelText, value, note) => `<div class="metric"><div class="label">${e(labelText)}</div><div class="value">${value}</div><small>${e(note)}</small></div>`;
    return `<details class="disclosure card sd-intro"${fresh ? " open" : ""}><summary>Introduction — what System Design is and how to learn it</summary>
      <div class="disclosure-body">${diagram()}<div class="sd-qa">${INTRO.map(([q, a]) => `<section><h3>${e(q)}</h3><p>${e(a)}</p></section>`).join("")}</div></div></details>
      <div class="hero space"><div><span class="muted">Next recommended · ${e(d.currentGroup || "All done")}</span><h2>${next ? e(next.title) : "Everything is completed — keep reviewing."}</h2>
      ${next ? `<p>${e(next.description)}</p>` : ""}</div>${next ? `<button class="primary" data-sd="open" data-id="${next.id}">${next.rec.status === "IN PROGRESS" ? "Continue" : "Open topic"} →</button>` : ""}</div>
      <div class="grid metrics">${metric("Theory completed", `${d.theory.done}/${d.theory.total}`, `${d.theory.percent}% of theory topics`)}
      ${metric("Theory mastered", d.theory.mastered, "Completed ≠ mastered")}
      ${metric("Practical problems", `${d.practical.done}/${d.practical.total}`, `${d.practical.mastered} mastered`)}
      ${metric("Due for review", d.due, "Topics and problems")}
      ${metric("Total study time", fmt(d.minutes), `Goal: ${designOf(s).dailyMinutes} min/day`)}
      ${metric("Current category", `<span class="sd-metric-text">${e(d.currentGroup || "—")}</span>`, "Based on the roadmap order")}</div>
      <div class="grid two-col"><section class="card"><h2>Theory progress</h2>${bar("Overall theory", d.theory)}${d.areas.map(a => bar(a.name, a)).join("")}</section>
      <section class="card"><h2>Practical problems</h2>${bar("LLD problems", d.lldProblems)}${bar("HLD problems", d.hldProblems)}
      ${["LLD", "HLD"].flatMap(t => LEVELS.map(l => bar(`${t} · ${l}`, progressOf(s, problemIds(t, l))))).join("")}
      <a href="#design/problems">Open practical problems →</a></section></div>
      <section class="card space"><h2>Categories and subcategories</h2>${CATEGORIES.map(c => `<details class="disclosure"><summary>${e(c.name)} · ${progressOf(s, groupIds(c.groups.map(g => g.id))).percent}%</summary><div class="disclosure-body">
        ${c.groups.map(g => bar(g.name, progressOf(s, GROUP.get(g.id).topicIds))).join("")}</div></details>`).join("")}</section>
      <section class="card space"><h2>System Design data</h2><p class="muted">Everything here is saved with your workspace, synced with your other devices, and included in the full JSON backup. You can also export or import only the System Design module.</p>
      <div class="actions">${sd("export", "Export System Design JSON")}${sd("import", "Import System Design JSON")}</div></section>`;
  }
  function roadmap() {
    const s = read(), sd0 = designOf(s), list = phases(s), daily = sd0.dailyMinutes || 60;
    return `<section class="card"><form id="sd-settings" class="inline-form sd-settings"><label>Daily System Design time (minutes)<input name="dailyMinutes" type="number" min="0" max="1440" value="${sd0.dailyMinutes}" required></label><button class="primary">Save</button></form>
      <p class="fine">Estimates use ${daily} minutes per day and default effort per difficulty (or your planned minutes). Phases are flexible: open any topic at any time, reorder phases, and set your own dates.</p></section>
      ${list.map((phase, index) => {
        const p = progressOf(s, phase.ids), remaining = phase.ids.filter(id => !completed(recordOf(s, id))).reduce((a, id) => a + v(id).estimate, 0);
        const end = phase.start && phase.days ? addDays(phase.start, phase.days) : null;
        return `<details class="topic sd-phase" data-sdgroup="${phase.id}"${openGroups.has(phase.id) ? " open" : ""}><summary><span class="muted topic-number">${String(index + 1).padStart(2, "0")}</span><span class="topic-name"><strong>Phase ${index + 1} — ${e(phase.title)}</strong><small>${phase.items.map(i => e(i.label)).join(" · ")}</small></span>
        <span class="topic-completion"><span><small>${p.done}/${p.total} complete</small><small>${p.percent}%</small></span><progress aria-label="Phase ${index + 1} completion" max="${p.total || 1}" value="${p.done}"></progress></span></summary>
        <div class="topic-body"><p class="fine">${phase.start ? `Planned start ${e(phase.start)}` : "No start date"}${phase.days ? ` · ${phase.days} planned days${end ? ` (until ${end})` : ""}` : ""} · About ${Math.ceil(remaining / (daily || 60))} study days of remaining effort (${fmt(remaining)})</p>
        ${phase.notes ? `<div class="notice info">${e(phase.notes)}</div>` : ""}
        ${phase.items.map(item => {
          if (item.special === "company") return specialCompany();
          if (item.special === "mocks") return specialMocks();
          const ip = progressOf(s, item.ids);
          return `<details class="disclosure sd-phase-item"><summary>${e(item.label)} · ${ip.done}/${ip.total}</summary><progress aria-label="${e(item.label)} completion" max="${ip.total || 1}" value="${ip.done}"></progress>
            <div class="disclosure-body">${item.ids.map(id => row(v(id))).join("")}</div></details>`;
        }).join("")}
        <div class="actions space">${sd("phase-edit", "Schedule & notes", phase.id)}${sd("phase-up", "↑", phase.id, `aria-label="Move phase ${index + 1} up"${index === 0 ? " disabled" : ""}`)}${sd("phase-down", "↓", phase.id, `aria-label="Move phase ${index + 1} down"${index === list.length - 1 ? " disabled" : ""}`)}</div></div></details>`;
      }).join("")}`;
  }
  function specialCompany() {
    const s = read(), questions = (s.companyPrep?.companies || []).flatMap(c => c.questions.filter(q => q.category === "System Design").map(q => ({ c, q })));
    return `<div class="sd-special"><h3>Company-specific System Design questions</h3><p class="muted">${questions.length} System Design question${questions.length === 1 ? "" : "s"} in Company Interview Prep.
      ${questions.filter(x => x.q.designId).length} linked to practical problems here share progress automatically.</p>
      ${[...new Set(questions.map(x => x.c))].map(c => `<a href="#companies/${e(c.id)}/design">${e(c.name)} System Design →</a>`).join(" ") || `<a href="#companies">Open Company Interview Prep →</a>`}</div>`;
  }
  function specialMocks() {
    const mocks = [...designOf(read()).mocks].sort((a, b) => b.date.localeCompare(a.date));
    return `<div class="sd-special"><div class="section-heading"><h3>Mock interviews</h3>${sd("mock-add", "+ Log mock interview")}</div>
      ${mocks.map(m => `<div class="plan-row"><div><button class="ghost" data-sd="mock-edit" data-id="${m.id}">${e(m.title)}</button><small>${e(m.date)}${m.problemId ? ` · ${e(ITEMS.get(m.problemId).title)}` : ""}${m.rating ? ` · Self-rating ${m.rating}/5` : ""}</small></div></div>`).join("") || `<p class="muted">No mock interviews logged yet.</p>`}</div>`;
  }
  function catalogPage(categoryId) {
    const category = CATEGORIES.find(c => c.id === categoryId), s = read();
    const ids = groupIds(category.groups.map(g => g.id));
    return `<section class="card sd-summary">${bar(`${category.name} — overall`, progressOf(s, ids))}</section>${filterBar()}`
      + category.groups.map((g, i) => groupSection(GROUP.get(g.id), groupOrder(s, g.id), { number: String(i + 1).padStart(2, "0") })).join("")
      + (filtersActive() && !ids.map(v).some(matches) ? `<div class="empty">No topics match these filters.</div>` : "");
  }
  function problemsPage() {
    const s = read(), method = GROUP.get("method");
    const sections = ["LLD", "HLD"].flatMap(t => LEVELS.map(l => ({ id: `problems-${t}-${l}`, name: `${t} · ${l}`, ids: problemIds(t, l) })));
    return `<section class="card"><div class="section-heading"><h2>Interview methodology checklist</h2><span class="muted">${progressOf(s, method.topicIds).done}/${method.topicIds.length} learned</span></div>
      <p class="muted">Use these steps for every System Design problem. Each step is also a trackable topic.</p>
      <ol class="sd-checklist">${groupOrder(s, "method").map(id => { const x = v(id); return `<li><button class="ghost" data-sd="open" data-id="${id}">${e(x.title)}</button> ${statusBadge(x.rec.status)}<small>${e(x.description)}</small></li>`; }).join("")}</ol></section>
      <div class="grid two-col space"><section class="card">${bar("LLD problems", progressOf(s, problemIds("LLD")))}</section><section class="card">${bar("HLD problems", progressOf(s, problemIds("HLD")))}</section></div>
      ${filterBar("Problem, prompt or your notes")}
      ${sections.map(x => groupSection(x, x.ids)).join("")}${filtersActive() && !PROBLEMS.map(p => v(p.id)).some(matches) ? `<div class="empty">No problems match these filters.</div>` : ""}`;
  }
  function resourcesPage() {
    const resources = designOf(read()).resources;
    return `<div class="actions sd-page-actions">${sd("resource-add", "+ Add resource")}</div>
      ${RESOURCE_TYPES.map(type => { const items = resources.filter(r => r.type === type); return items.length ? `<section class="notes-group"><h2>${e(type)}s</h2><div class="grid note-cards">
        ${items.map(r => `<article class="card sd-resource"><span class="badge">${e(r.type)}</span><h3>${e(r.title)}</h3>${r.author ? `<small>${e(r.author)}</small>` : ""}
          ${r.url ? `<a href="${e(r.url)}" target="_blank" rel="noopener noreferrer">${e(r.url.replace(/^https?:\/\//, ""))} ↗</a>` : ""}${r.notes ? `<p class="muted">${e(r.notes)}</p>` : ""}
          <small>${r.itemIds.length ? `Linked to ${r.itemIds.length} topic${r.itemIds.length === 1 ? "" : "s"}/problem${r.itemIds.length === 1 ? "" : "s"}` : "Not linked to topics yet"}</small>
          <div class="actions">${sd("resource-edit", "Edit & link", r.id)}</div></article>`).join("")}</div></section>` : ""; }).join("") || `<div class="empty">No resources yet.</div>`}`;
  }
  function notesPage() {
    const s = read(), sd0 = designOf(s), noteId = route()[2], note = noteId && sd0.notes.find(n => n.id === noteId);
    if (noteId) {
      if (!note) return `<div class="empty">This note is not available. <a href="#design/notes">Back to notes</a></div>`;
      return `<div class="actions sd-page-actions"><a href="#design/notes">← All notes</a>${sd("note-edit", "Edit note", note.id)}</div>
        <article class="card note-body"><h2>${e(note.title)}</h2>${renderMarkdown(note.markdown || "_Empty note._", note.id, { skipTitle: true, sectionUrl: (_, section) => `#design/notes/${encodeURIComponent(note.id)}/${section}` })}</article>
        ${note.itemIds.length ? `<section class="card space"><h3>Linked topics and problems</h3>${chips(note.itemIds)}</section>` : ""}`;
    }
    const q = filters.text.trim().toLowerCase();
    const notes = [...sd0.notes].filter(n => !q || `${n.title} ${n.markdown}`.toLowerCase().includes(q)).sort((a, b) => b.updated.localeCompare(a.updated));
    const written = [...sd0.topics, ...sd0.problems].filter(r => ITEMS.has(r.id) && (r.notes || Object.keys(r.details || {}).length || PROBLEM_FIELDS.some(([k]) => r[k])))
      .map(r => v(r.id)).filter(x => !q || `${x.title} ${x.rec.notes}`.toLowerCase().includes(q));
    return `<div class="sd-notes-toolbar"><label class="notes-search">Search notes<input name="sd-search" value="${e(filters.text)}" placeholder="Title or content"></label>${sd("note-add", "+ New note")}</div>
      <section class="notes-group"><h2>Notes</h2>${notes.length ? `<div class="grid note-cards">${notes.map(n => `<a class="card note-card" href="#design/notes/${encodeURIComponent(n.id)}"><span class="badge">System Design note</span><h3>${e(n.title)}</h3><small>Updated ${e(n.updated.slice(0, 10))}${n.itemIds.length ? ` · ${n.itemIds.length} linked` : ""}</small><span class="note-open">Read note →</span></a>`).join("")}</div>` : `<p class="muted">${q ? "No matching notes." : "No notes yet. Create one for summaries that span several topics."}</p>`}</section>
      <section class="notes-group"><h2>Notes inside topics and problems</h2>${written.length ? written.map(row).join("") : `<p class="muted">Notes you write inside a topic or problem appear here.</p>`}</section>`;
  }
  let lastPage = null;
  function viewPage() {
    const p = page();
    if (p !== lastPage) { filters = emptyFilters(); lastPage = p; }
    const body = { overview, roadmap, lld: () => catalogPage("lld"), hld: () => catalogPage("hld"), ai: () => catalogPage("ai"),
      problems: problemsPage, resources: resourcesPage, notes: notesPage }[p]();
    return header() + body;
  }

  // ---------- Editors ----------
  function itemEditor(id) {
    const s = read(), x = v(id), r = x.rec, isProblem = x.type === "problem", group = x.group && GROUP.get(x.group);
    const resources = designOf(s).resources.filter(res => res.itemIds.includes(id)), links = isProblem ? companyLinks(s, id) : [];
    const notes = designOf(s).notes.filter(n => n.itemIds.includes(id)), order = group ? groupOrder(s, group.id) : [];
    const checks = isProblem ? PROBLEM_CHECKS : TOPIC_CHECKS, extra = detailFields(id);
    dialog(x.title, `<div class="problem-meta"><span class="sd-meta">${levelBadge(x.difficulty)} ${statusBadge(r.status)} <small>${e(group ? group.name : `${x.problemType} practical problem`)}</small></span></div>
      <p class="sd-description">${e(x.description)}</p>
      ${links.length ? `<div class="notice info">Linked with Company Interview Prep: ${links.map(l => `<a href="#companies/${e(l.company.id)}/design">${e(l.company.name)} — ${e(l.question.group || l.question.description.split("\n")[0] || x.title)}</a>`).join(", ")}. Progress, notes and reviews are shared.</div>` : ""}
      <div class="sd-related"><h3>${isProblem ? "Related concepts (prerequisites)" : "Prerequisites"}</h3>${chips(isProblem ? x.related : x.prerequisites)}</div>
      ${resources.length || notes.length ? `<div class="linked-notes">${resources.map(res => res.url ? `<a href="${e(res.url)}" target="_blank" rel="noopener noreferrer">${e(res.type)} · ${e(res.title)} ↗</a>` : `<span>${e(res.type)} · ${e(res.title)}${res.author ? ` — ${e(res.author)}` : ""}</span>`).join("")}${notes.map(n => `<a href="#design/notes/${encodeURIComponent(n.id)}">Note · ${e(n.title)} →</a>`).join("")}</div>` : ""}
      ${isProblem ? disclosure("Interview methodology checklist", `<ol class="sd-checklist compact">${groupOrder(s, "method").map(mid => `<li>${e(ITEMS.get(mid).title)}</li>`).join("")}</ol>`) : ""}
      ${form("item", id, `<div class="form-grid">
        ${select("Learning status", "status", SD_STATUSES, r.status, SD_STATUS_LABEL)}${select(isProblem ? "Mastery level" : "Understanding level", "understanding", SD_UNDERSTANDING, r.understanding)}
        ${select("Difficulty", "difficulty", LEVELS, x.difficulty)}${select("Priority", "priority", PRIORITIES, x.priority)}
        ${area("Personal notes (Markdown)", "notes", r.notes)}</div>
        ${isProblem ? disclosure("Design work", `<div class="form-grid">${PROBLEM_FIELDS.filter(([k]) => k !== "notes").map(([k, l]) => area(l, k, r[k], k === "cppImplementation" ? 'spellcheck="false" class="code"' : "")).join("")}
          <label class="wide">Architecture diagram (PNG/JPEG/WebP, up to 100 KB)<input type="file" name="diagram" accept="image/png,image/jpeg,image/webp"></label>${field("Diagram caption", "diagram-caption")}
          ${r.diagrams.map((d, i) => `<figure class="wide"><img class="architecture-diagram" src="${e(d.image)}" alt="${e(d.caption || "Architecture diagram")}"><figcaption>${e(d.caption)}</figcaption><label class="check"><input type="checkbox" name="remove-diagram-${i}">Remove diagram</label></figure>`).join("")}</div>`, true) : ""}
        ${extra.length ? disclosure(x.kind === "pattern" ? "Design pattern notes" : "Distributed systems notes", `<div class="form-grid">${extra.map(([k, l]) => area(l, `detail-${k}`, r.details?.[k] || "", k === "cppExample" ? 'spellcheck="false" class="code"' : "")).join("")}</div>`) : ""}
        ${disclosure("Progress, schedule & review", `<div class="form-grid">
          ${field("Date started", "started", r.started, "date", `max="${today()}"`)}${field("Date completed", "completed", r.completed, "date", `max="${today()}"`)}
          ${field("Attempts", "attempts", r.attempts, "number", 'min="0"')}${field("Earlier unlogged time (minutes)", "historicalMinutes", r.historicalMinutes, "number", 'min="0"')}
          ${field("Planned date", "plannedDate", r.plannedDate, "date")}${field(`Planned minutes (default ${x.estimate})`, "plannedMinutes", r.plannedMinutes, "number", 'min="0" max="1440"')}
          <label class="check"><input type="checkbox" name="reviewRequired"${r.reviewRequired ? " checked" : ""}>Review required</label>${field("Next review date", "nextReview", r.nextReview, "date")}
          <div class="wide"><strong>Time spent: ${fmt(itemMinutes(r))}</strong><small> · earlier time + dated logs</small></div>
          <label class="wide">${isProblem ? "Related concepts" : "Prerequisites"} (Ctrl/Cmd-click to select several)<select name="links" multiple size="7">${itemOptions(isProblem ? x.related : x.prerequisites)}</select></label></div>
          <div class="subsection"><h3>Mastery checks</h3><p class="fine">Mastered requires Completed status and all four checks. Completed alone is not Mastered.</p>
          ${checks.map((c, i) => `<label class="check"><input type="checkbox" name="mastery-${i}"${r.masteryChecks[i] ? " checked" : ""}>${e(c)}</label>`).join("")}</div>`)}`, "Save")}
      <div class="actions subsection">${sd("start", r.status === "TODO" ? "Start learning" : "Log another attempt", id)}${sd("log", "Log time", id)}${sd("review", "Record review", id)}${sd("queue", "Add to review queue", id)}${sd("plan", "Add to today's plan", id)}
        ${group ? `${sd("move-up", "Move up", id, order.indexOf(id) === 0 ? "disabled" : "")}${sd("move-down", "Move down", id, order.indexOf(id) === order.length - 1 ? "disabled" : "")}` : ""}</div>
      <div class="subsection"><h3>Review history</h3>${r.reviews.length ? `<div class="table-scroll"><table><thead><tr><th>Date</th><th>Outcome</th><th>Next review</th><th>Notes</th></tr></thead><tbody>${r.reviews.map(x => `<tr><td>${x.date}</td><td>${e(x.result)}</td><td>${x.nextReview}</td><td>${e(x.note)}</td></tr>`).join("")}</tbody></table></div>` : `<p class="muted">No reviews yet.</p>`}</div>`, "problem-editor sd-editor");
  }
  const timeDialog = (id, review) => dialog(review ? `Review · ${ITEMS.get(id).title}` : "Log study time", form(review ? "review" : "log", id,
    (review ? `<label>How did independent recall go?<select name="result">${option("again", "", "Again — could not explain or apply it")}${option("hard", "", "Hard — needed notes or hints")}${option("good", "good", "Good — explained it independently")}${option("easy", "", "Easy — fluent, including trade-offs")}</select></label>${area("What should you remember next time?", "note")}` : "")
    + field("Date", "date", today(), "date", `required max="${today()}"`) + field(review ? "Study minutes (optional)" : "Minutes", "minutes", "", "number", `min="1" max="1440"${review ? "" : " required"}`),
    review ? "Save review" : "Save time"));
  function phaseDialog(id) {
    const p = phases(read()).find(x => x.id === id);
    dialog(p.title, form("phase", id, `${field("Planned start", "start", p.start, "date")}${field("Planned duration (days)", "days", p.days, "number", 'min="0" max="3650"')}${area("Phase notes", "notes", p.notes)}<p class="fine">Dates are guidance only; nothing is locked.</p>`));
  }
  function resourceDialog(id = null) {
    const r = designOf(read()).resources.find(x => x.id === id) || { id: "", title: "", type: "Article", url: "", author: "", notes: "", itemIds: [] };
    dialog(id ? "Edit resource" : "Add resource", form("resource", r.id, `<div class="form-grid">${field("Title", "title", r.title, "text", "required")}${select("Type", "type", RESOURCE_TYPES, r.type)}
      ${field("URL (optional)", "url", r.url, "url")}${field("Author / creator", "author", r.author)}${area("Notes", "notes", r.notes)}
      <label class="wide">Linked topics and problems (Ctrl/Cmd-click to select several)<select name="links" multiple size="9">${itemOptions(r.itemIds, false)}</select></label></div>
      ${id ? sd("resource-delete", "Delete resource", id, 'class="danger"') : ""}`));
  }
  function noteDialog(id = null) {
    const n = designOf(read()).notes.find(x => x.id === id) || { id: "", title: "", markdown: "", itemIds: [] };
    dialog(id ? "Edit note" : "New note", form("note", n.id, `${field("Title", "title", n.title, "text", "required")}${area("Markdown", "markdown", n.markdown, 'class="tall"')}
      <label>Linked topics and problems (Ctrl/Cmd-click to select several)<select name="links" multiple size="8">${itemOptions(n.itemIds, false)}</select></label>
      ${id ? sd("note-delete", "Delete note", id, 'class="danger"') : ""}`), "sd-editor");
  }
  function mockDialog(id = null) {
    const m = designOf(read()).mocks.find(x => x.id === id) || { id: "", date: today(), title: "", problemId: null, rating: null, notes: "" };
    dialog(id ? "Mock interview" : "Log mock interview", form("mock", m.id, `<div class="form-grid">${field("Title", "title", m.title, "text", "required")}${field("Date", "date", m.date, "date", "required")}
      <label>Problem (optional)<select name="problemId">${option("", m.problemId || "", "Not linked")}${PROBLEMS.map(p => option(p.id, m.problemId || "", p.title)).join("")}</select></label>
      <label>Self-rating<select name="rating">${option("", String(m.rating ?? ""), "Not rated")}${[1, 2, 3, 4, 5].map(n => option(String(n), String(m.rating ?? ""), `${n}/5`)).join("")}</select></label>
      ${area("Notes and feedback", "notes", m.notes)}</div>${id ? sd("mock-delete", "Delete mock interview", id, 'class="danger"') : ""}`));
  }
  const importDialog = () => dialog("Import System Design JSON", form("import", "", `<p class="fine">Replaces only the System Design module (topics, problems, notes, resources, roadmap and mocks) with a system-design-v1 export. Practice, company prep and other data are unchanged.</p>
    <label>JSON file<input type="file" name="file" accept=".json,application/json" required></label>`, "Import"));
  async function image(file) {
    if (!file?.size) return null;
    if (file.size > 100000 || !["image/png", "image/jpeg", "image/webp"].includes(file.type)) throw new Error("Use PNG/JPEG/WebP up to 100 KB. Large images exceed private sync storage.");
    const bytes = new Uint8Array(await file.arrayBuffer());
    return `data:${file.type};base64,` + btoa(Array.from(bytes, b => String.fromCharCode(b)).join(""));
  }

  // ---------- Events ----------
  const dirty = () => document.querySelector("#sd-item")?.dataset.dirty === "true";
  document.addEventListener("click", event => {
    const control = event.target.closest("[data-sd]");
    if (!control) return;
    const action = control.dataset.sd, id = control.dataset.id;
    const refresh = () => { if (document.querySelector("#editor[open] #sd-item")) itemEditor(id); };
    try {
      if (action === "open") { if (dirty() && !confirm("Discard unsaved edits?")) return; return itemEditor(id); }
      if (["start", "queue", "plan", "move-up", "move-down", "log", "review"].includes(action) && dirty() && !confirm("Discard unsaved edits?")) return;
      if (action === "start") { if (mutate(s => { const r = ensureItem(s, id); startAttempt(r); r.attempts ??= 0; })) refresh(); return; }
      if (action === "queue") { if (mutate(s => queueReview(s, ensureItem(s, id)))) { refresh(); toast("Added to the review queue."); } return; }
      if (action === "plan") { if (mutate(s => addToPlan(s, today(), { designId: id, kind: recordOf(s, id).reviewRequired ? "review" : "new", minutes: v(id).estimate }))) toast("Added to today's plan."); return; }
      if (action === "move-up" || action === "move-down") { if (mutate(s => moveTopic(s, id, action === "move-up" ? -1 : 1))) refresh(); return; }
      if (action === "log" || action === "review") return timeDialog(id, action === "review");
      if (action === "phase-edit") return phaseDialog(id);
      if (action === "phase-up" || action === "phase-down") return update(s => movePhase(s, id, action === "phase-up" ? -1 : 1));
      if (action === "resource-add") return resourceDialog();
      if (action === "resource-edit") return resourceDialog(id);
      if (action === "resource-delete") { if (confirm("Delete this resource?") && update(s => { s.systemDesign.resources = s.systemDesign.resources.filter(r => r.id !== id); })) close(); return; }
      if (action === "note-add") return noteDialog();
      if (action === "note-edit") return noteDialog(id);
      if (action === "note-delete") { if (confirm("Delete this note?") && update(s => { s.systemDesign.notes = s.systemDesign.notes.filter(n => n.id !== id); })) { close(); location.hash = "design/notes"; } return; }
      if (action === "mock-add") return mockDialog();
      if (action === "mock-edit") return mockDialog(id);
      if (action === "mock-delete") { if (confirm("Delete this mock interview?") && update(s => { s.systemDesign.mocks = s.systemDesign.mocks.filter(m => m.id !== id); })) close(); return; }
      if (action === "session-remove") {
        if (confirm("Remove this time log?")) mutate(s => ensureItem(s, id).sessions.splice(Number(control.dataset.index), 1));
        return;
      }
      if (action === "export") return download(`system-design-${today()}.json`, JSON.stringify(exportDesign(read()), null, 2), "application/json");
      if (action === "import") return importDialog();
      if (action === "clear-filters") { filters = emptyFilters(); return render(); }
      if (action === "expand" || action === "collapse") {
        document.querySelectorAll("details[data-sdgroup]").forEach(d => { d.open = action === "expand"; });
        return;
      }
    } catch (error) { toast(error.message); }
  });
  document.addEventListener("toggle", event => {
    const d = event.target;
    if (!(d instanceof HTMLElement) || !d.dataset.sdgroup) return;
    if (d.open) openGroups.add(d.dataset.sdgroup); else openGroups.delete(d.dataset.sdgroup);
  }, true);
  document.addEventListener("input", event => {
    if (event.target.closest("#sd-item")) event.target.closest("form").dataset.dirty = "true";
    if (event.target.name !== "sd-search") return;
    filters.text = event.target.value;
    const position = event.target.selectionStart;
    render();
    const input = document.querySelector('[name="sd-search"]');
    input?.focus(); input?.setSelectionRange(position, position);
  });
  document.addEventListener("change", event => {
    if (event.target.closest("#sd-item")) event.target.closest("form").dataset.dirty = "true";
    const key = event.target.dataset.sdfilter;
    if (!key) return;
    filters[key] = event.target.type === "checkbox" ? event.target.checked : event.target.value;
    render();
  });
  document.addEventListener("submit", async event => {
    const el = event.target, formId = el.getAttribute("id");
    if (!formId?.startsWith("sd-")) return;
    event.preventDefault();
    const type = formId.slice(3), id = el.dataset.id, data = new FormData(el);
    const val = key => String(data.get(key) ?? ""), num = key => val(key).trim() === "" ? null : Number(val(key));
    const links = () => data.getAll("links").map(String);
    try {
      if (type === "import") {
        const file = data.get("file");
        if (!file?.size) throw new Error("Choose a JSON file.");
        if (file.size > 5 * 1024 * 1024) throw new Error("Choose a JSON file smaller than 5 MB.");
        const input = JSON.parse(await file.text());
        if (!confirm("Replace the System Design module with this export? Other data stays unchanged.")) return;
        if (mutate(s => importDesign(s, input))) { close(); toast("System Design data imported."); }
        return;
      }
      const diagram = type === "item" ? await image(data.get("diagram")) : null;
      let created = null;
      const ok = update(s => {
        const sd0 = s.systemDesign;
        if (type === "item") {
          const meta = ITEMS.get(id), r = ensureItem(s, id), wasDone = completed(r);
          r.status = val("status");
          if (!SD_STATUSES.includes(r.status)) throw new Error("Invalid status.");
          r.difficulty = val("difficulty") === meta.difficulty ? null : val("difficulty");
          r.priority = val("priority") === meta.priority ? null : val("priority");
          for (const key of ["started", "completed", "plannedDate", "nextReview"]) r[key] = val(key) || null;
          r.attempts = num("attempts") ?? 0; r.historicalMinutes = num("historicalMinutes"); r.plannedMinutes = num("plannedMinutes");
          r.notes = val("notes");
          r.masteryChecks = [0, 1, 2, 3].map(i => data.has(`mastery-${i}`));
          if (r.status !== "TODO") r.started ||= r.completed || today();
          if (!wasDone && completed(r)) r.completed ||= today();
          setUnderstanding(r, val("understanding"));
          r.reviewRequired = data.has("reviewRequired") || r.status === "REVIEW";
          if (!r.reviewRequired) r.nextReview = null;
          else if (!r.nextReview) queueReview(s, r);
          const chosen = links(), defaults = meta.type === "topic" ? meta.prerequisites : meta.related;
          const same = chosen.length === defaults.length && chosen.every(x => defaults.includes(x));
          if (meta.type === "topic") {
            r.prerequisites = same ? null : chosen.filter(x => x !== id);
            r.details = Object.fromEntries(detailFields(id).map(([k]) => [k, val(`detail-${k}`)]).filter(([, x]) => x.trim()));
          } else {
            r.related = same ? null : chosen.filter(isTopic);
            for (const [k] of PROBLEM_FIELDS) r[k] = val(k);
            r.diagrams = r.diagrams.filter((_, i) => !data.has(`remove-diagram-${i}`));
            if (diagram) r.diagrams.push({ image: diagram, caption: val("diagram-caption") });
          }
        } else if (type === "log" || type === "review") {
          if (val("date") > today()) throw new Error("Recorded study cannot be in the future.");
          if (type === "review") recordReview(s, ensureItem(s, id), val("result"), val("date"), val("note"));
          if (val("minutes")) logDesignTime(s, id, val("date"), Number(val("minutes")));
        } else if (type === "settings") {
          sd0.dailyMinutes = Number(val("dailyMinutes"));
        } else if (type === "phase") {
          const p = sd0.phases.find(x => x.id === id);
          p.start = val("start") || null; p.days = num("days"); p.notes = val("notes");
        } else if (type === "resource") {
          let r = sd0.resources.find(x => x.id === id);
          if (!r) { r = { id: uid("res") }; sd0.resources.push(r); }
          Object.assign(r, { title: val("title").trim(), type: val("type"), url: val("url").trim(), author: val("author").trim(), notes: val("notes"), itemIds: links() });
        } else if (type === "note") {
          let n = sd0.notes.find(x => x.id === id);
          if (!n) { n = { id: uid("sdnote") }; sd0.notes.push(n); created = n.id; }
          Object.assign(n, { title: val("title").trim(), markdown: val("markdown"), itemIds: links(), updated: new Date().toISOString() });
        } else if (type === "mock") {
          let m = sd0.mocks.find(x => x.id === id);
          if (!m) { m = { id: uid("mock") }; sd0.mocks.push(m); }
          Object.assign(m, { title: val("title").trim(), date: val("date"), problemId: val("problemId") || null, rating: num("rating"), notes: val("notes") });
        }
      });
      if (!ok) return;
      if (type === "settings") { toast("Saved."); return; }
      if (type === "log" || type === "review") { close(); toast(type === "review" ? "Review saved." : "Time logged."); return; }
      close(); toast("Saved.");
      if (created) location.hash = `design/notes/${created}`;
    } catch (error) { toast(error.message); }
  });

  // ---------- Integration hooks ----------
  const reviewRows = () => [...designOf(read()).topics, ...designOf(read()).problems].filter(r => ITEMS.has(r.id) && r.reviewRequired)
    .sort((a, b) => (a.nextReview || "").localeCompare(b.nextReview || ""));
  return {
    view: viewPage,
    label: () => `System Design · ${label()}`,
    reviewCount: () => reviewRows().length,
    reviewSection() {
      const rows = reviewRows();
      return `<section class="card space"><div class="section-heading"><h2>System Design</h2><a href="#design/overview">Open System Design →</a></div>
        ${rows.length ? rows.map(r => `<div class="review-row"><div class="review-info"><button class="ghost" data-sd="open" data-id="${r.id}">${e(ITEMS.get(r.id).title)}</button><small>${statusBadge(r.status)} ${r.nextReview ? `${r.nextReview <= today() ? "Due" : "Scheduled"}: ${r.nextReview}` : "Ready to revisit"} · ${r.reviews.length} review${r.reviews.length === 1 ? "" : "s"}</small></div><button class="review-action" data-sd="review" data-id="${r.id}">Record review</button></div>`).join("")
          : `<p class="muted">No System Design topics or problems in the review queue.</p>`}</section>`;
    },
    planOptions: () => GROUPS.map(g => `<optgroup label="System Design · ${e(g.name)}">${groupOrder(read(), g.id).map(id => option(`design:${id}`, "", ITEMS.get(id).title)).join("")}</optgroup>`).join("")
      + ["LLD", "HLD"].map(t => `<optgroup label="System Design · ${t} problems">${problemIds(t).map(id => option(`design:${id}`, "", ITEMS.get(id).title)).join("")}</optgroup>`).join(""),
    planRow(item, index) {
      const x = v(item.designId);
      return `<div class="plan-row"><input aria-label="Session finished: ${e(x.title)}" type="checkbox" data-plan-done="${index}"${item.done ? " checked" : ""}><div><button class="ghost" data-sd="open" data-id="${x.id}">${e(x.title)}</button><small>System Design · ${item.kind === "review" ? "Review" : "Learn / continue"} · ${item.minutes} planned minutes</small></div><div class="actions"><button data-sd="log" data-id="${x.id}">Log time</button>${item.kind === "review" ? `<button data-sd="review" data-id="${x.id}">Review</button>` : ""}<button class="danger" data-plan-remove="${index}" aria-label="Remove ${e(x.title)} from plan">×</button></div></div>`;
    },
    minutesOn: date => designSessions(read()).filter(x => x.date === date).reduce((a, x) => a + x.minutes, 0),
    sessionRows: date => designSessions(read()).filter(x => x.date === date).map(x => `<div class="plan-row"><div>${e(ITEMS.get(x.designId)?.title || x.designId)}<small> · System Design · ${x.minutes} minutes</small></div><button class="danger" data-sd="session-remove" data-id="${x.designId}" data-index="${x.index}">Remove log</button></div>`).join(""),
    overviewCard() {
      const d = dashboard(read()), next = d.next && v(d.next);
      return `<section class="card notes-shortcut sd-shortcut space"><div><h2>System Design</h2><p class="muted">Theory ${d.theory.done}/${d.theory.total} · Problems ${d.practical.done}/${d.practical.total}${d.due ? ` · ${d.due} due for review` : ""}${next ? ` · Next: ${e(next.title)}` : ""}</p></div><a class="sd-button-link" href="#design/overview">Open System Design →</a></section>`;
    }
  };
}
