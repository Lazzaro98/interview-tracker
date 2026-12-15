import { CATEGORIES, RELIABILITY, PROVENANCE, APPLICATIONS, ROUND_TYPES, uid, emptyPrep, companyDefaults,
  questionDefaults, sourceDefaults, getTask, taskMinutes, upcoming, companyStats, addQuestion, removeQuestion,
  generatePlan, exportCompany, importResearch, interviewedHere } from "./companies.js";
import { STATUSES, INDEPENDENCE, UNDERSTANDING, today, completed, startAttempt, recordReview, queueReview } from "./model.js";
import { escapeHtml as e, renderMarkdown } from "./notes.js";
import { PROBLEMS, linkQuestionToDesign, SD_STATUS_LABEL } from "./design.js";

const designSelect = (value = "", label = "Link to System Design practical problem") => `<label>${e(label)}<select name="designId">${option("", value, "Not linked")}${PROBLEMS.map(p => option(p.id, value, `${p.problemType} · ${p.difficulty} · ${p.title}`)).join("")}</select></label>`;
const tabs = [["overview", "Overview"], ["coding", "Coding Questions"], ["design", "System Design"],
  ["technical", "Technical Questions"], ["behavioral", "Behavioral & HR"], ["reasoning", "Probability & Reasoning"],
  ["experiences", "Interview Experiences"], ["notes", "Notes"]];
const categoryTab = { Coding: "coding", "System Design": "design", Technical: "technical", "Behavioral & HR": "behavioral", "Probability & Reasoning": "reasoning" };
const href = (id = "", tab = "overview") => `#companies${id ? `/${id}/${tab}` : ""}`;
const option = (x, value, label = x) => `<option value="${e(x)}"${x === value ? " selected" : ""}>${e(label)}</option>`;
const field = (label, name, value = "", type = "text", extra = "") => `<label>${e(label)}<input name="${name}" type="${type}" value="${e(value ?? "")}" ${extra}></label>`;
const area = (label, name, value = "") => `<label class="wide">${e(label)}<textarea name="${name}">${e(value)}</textarea></label>`;
const select = (label, name, values, value, blank = false) => `<label>${e(label)}<select name="${name}">${blank ? option("", value ?? "", "Not recorded") : ""}${values.map(x => option(x, value)).join("")}</select></label>`;
const button = (action, label, id = "", extra = "") => `<button type="button" data-ca="${action}" data-id="${e(id)}" ${extra}>${e(label)}</button>`;
const tag = text => `<span class="badge">${e(text)}</span>`;
const disclosure = (label, body) => `<details class="disclosure space"><summary>${e(label)}</summary><div class="grid disclosure-body">${body}</div></details>`;
const form = (type, id, body, label = "Save") => `<form id="company-${type}" data-id="${e(id)}" class="grid">${body}<div class="dialog-footer"><button class="primary">${e(label)}</button></div></form>`;
const shortDate = value => value ? value.slice(0, 10) : "Not recorded";
const md = (text, id = "company") => `<div class="note-body">${renderMarkdown(text || "_No notes yet._", id, {
  skipTitle: true, foldSections: true, sectionUrl: (_, section) => `${location.hash.split("/").slice(0, 3).join("/")}/${section}`
})}</div>`;
const template = {
  company: { name: "Company name", role: "", location: "" },
  questions: [{ title: "Question title", category: "Coding", provenance: "Internet report", reliability: "Unverified Report",
    priority: "High", description: "Original wording; mark missing constraints.", difficulty: "Unknown", leetcodeId: null,
    leetcodeUrl: "", round: "", reportedRole: "", reportedDate: null,
    sources: [{ platform: "", url: "", reliability: "Unverified Report", reportId: "", notes: "Same original report = same reportId" }] }],
  experiences: [], summary: ""
};
export function createCompanyUI({ state: read, mutate, dialog, close, toast, download, render }) {
  let filters = { text: "", company: "", category: "", difficulty: "", priority: "", status: "", reliability: "", provenance: "" };
  let dialogCompany = null;
  const companies = () => read().companyPrep?.companies || [];
  const route = () => location.hash.slice(1).split("/").map(x => { try { return decodeURIComponent(x); } catch { return ""; } });
  const current = () => companies().find(c => c.id === route()[1]);
  const update = fn => mutate(s => { s.companyPrep ||= emptyPrep(); fn(s); });
  const touch = c => c.updated = new Date().toISOString();
  const edit = (c, title, body) => { dialogCompany = c?.id || null; dialog(title, body); };
  const sourceFields = sources => {
    const items = sources.length ? sources : [sourceDefaults()];
    return `<div id="company-sources" class="grid">${items.map(sourceRow).join("")}</div>${button("source-add", "+ Add source")}
      <p class="fine">Keep URLs blank when unknown. Reposts of one experience share the same Original report ID; source count is not independent confirmation.</p>`;
  };
  const sourceRow = x => `<fieldset class="source-row" data-source-id="${e(x.id)}"><legend>Source</legend><div class="form-grid">
    ${field("Platform", "source-platform", x.platform)}${field("Original URL", "source-url", x.url, "url")}
    ${select("Reliability", "source-reliability", RELIABILITY, x.reliability)}${field("Original report ID", "source-report", x.reportId)}
    ${field("Source date", "source-date", x.date, "date")}${area("Source notes", "source-notes", x.notes)}
    </div>${button("source-remove", "Remove source")}</fieldset>`;
  function readSources(el) {
    return [...el.querySelectorAll(".source-row")].map(row => {
      const value = name => row.querySelector(`[name="${name}"]`).value;
      return { id: row.dataset.sourceId, platform: value("source-platform"), url: value("source-url"),
        reliability: value("source-reliability"), reportId: value("source-report"), date: value("source-date") || null, notes: value("source-notes") };
    }).filter(x => x.platform || x.url || x.notes || x.reportId || x.date);
  }
  const sourceList = sources => sources.length ? `<ul class="list">${sources.map(x => `<li>${x.url ? `<a href="${e(x.url)}" target="_blank" rel="noopener noreferrer">${e(x.platform || "Source")}</a>` : e(x.platform || "Source URL not recorded")} · ${e(x.reliability)}${x.reportId ? ` · Original report: ${e(x.reportId)}` : ""}${x.notes ? `<p class="fine">${e(x.notes)}</p>` : ""}</li>`).join("")}</ul>` : `<p class="fine">No original source URLs recorded.</p>`;
  const rows = (s, entries) => entries.length ? `<div class="company-question-list">${entries.map(({ c, q }) => {
    const t = getTask(s, q);
    return `<article class="company-question"><div><small>${e(c.name)}${q.group ? ` · ${e(q.group)}` : ""}</small>
      <h3>${button("question", t.title, q.id, `data-company="${e(c.id)}"`)}</h3>
      <div class="company-tags">${tag(q.provenance)}${tag(q.category)}${tag(t.status)}${tag(q.priority + " priority")}</div>
      <small>${e(q.reliability)}${q.curriculumId !== null ? ` · Linked to Practice #${q.curriculumId}` : ""}${q.designId ? ` · Linked to System Design practical problem` : ""}</small></div>
      ${button("review", "Review", q.id, `data-company="${e(c.id)}"`)}</article>`;
  }).join("")}</div>` : `<p class="empty">No matching questions.</p>`;
  function questionFilters(s, entries, fixedCompany = false, fixedCategory = false) {
    const all = (label, key, values) => `<label>${label}<select data-cfilter="${key}">${option("", filters[key], "All")}${values.map(x => option(x, filters[key])).join("")}</select></label>`;
    const html = `<div class="company-filters">${field("Search questions", "company-search", filters.text)}
      ${fixedCompany ? "" : `<label>Company<select data-cfilter="company">${option("", filters.company, "All")}${companies().map(c => option(c.id, filters.company, c.name)).join("")}</select></label>`}
      ${fixedCategory ? "" : all("Category", "category", CATEGORIES)}${all("Difficulty", "difficulty", ["E", "M", "H", "Mixed", "Unknown"])}
      ${all("Priority", "priority", ["High", "Medium", "Low"])}${all("Status", "status", STATUSES)}
      ${all("Source reliability", "reliability", RELIABILITY)}${all("Origin", "provenance", PROVENANCE)}</div>`;
    const filtered = entries.filter(({ c, q }) => {
      const t = getTask(s, q);
      return (!filters.text || `${t.title} ${t.description || ""} ${q.group}`.toLowerCase().includes(filters.text.toLowerCase()))
        && (fixedCompany || !filters.company || c.id === filters.company)
        && (fixedCategory || !filters.category || q.category === filters.category)
        && ["priority", "reliability", "provenance"].every(k => !filters[k] || q[k] === filters[k])
        && ["difficulty", "status"].every(k => !filters[k] || t[k] === filters[k]);
    });
    return disclosure("Filter questions", html) + rows(s, filtered);
  }
  function companyCard(s, c) {
    const stats = companyStats(s, c);
    return `<a href="${href(c.id)}" class="card company-card"><div class="company-identity">
      ${c.logo ? `<img class="company-logo" src="${e(c.logo)}" alt="${e(c.name)} logo">` : `<span class="company-logo monogram" aria-label="${e(c.name)} initials">${e(c.name.split(/\s+/).map(x => x[0]).join("").slice(0, 3))}</span>`}
      <div><h2>${e(c.name)}</h2><small>${e(c.role || "Target role not recorded")} · ${e(c.location || "Location not recorded")}</small></div></div>
      <div class="company-tags">${tag(c.status)}${tag(interviewedHere(c) ? "We interviewed here" : "No completed interview recorded")}</div>
      <dl class="company-facts"><div><dt>Next interview</dt><dd>${upcoming(c) || "Not scheduled"}</dd></div><div><dt>Reported questions</dt><dd>${stats.reported}</dd></div>
      <div><dt>Completed / total</dt><dd>${stats.done} / ${stats.total}</dd></div><div><dt>Mastered</dt><dd>${stats.mastered}</dd></div></dl>
      <progress aria-label="${e(c.name)} preparation" value="${stats.done}" max="${stats.total || 1}"></progress>
      <small>${stats.percent}% prepared · Updated ${shortDate(c.updated)}</small></a>`;
  }
  function view() {
    const s = read(), c = current(), parts = route(), tab = parts[2] || "overview";
    if (parts[1] && !c) return `<h1>Company not found</h1><a href="${href()}">Back to companies</a>`;
    if (!c) {
      const entries = companies().flatMap(c => c.questions.map(q => ({ c, q })));
      const high = entries.filter(({ c, q }) => companyStats(s, c).high.includes(q));
      const due = entries.filter(({ c, q }) => companyStats(s, c).due.includes(q));
      const interviews = companies().flatMap(c => c.interviews.filter(i => i.status === "Scheduled" && i.date && i.date >= today()).map(i => ({ c, i })))
        .sort((a, b) => a.i.date.localeCompare(b.i.date));
      const recent = companies().flatMap(c => c.experiences.map(x => ({ c, x })))
        .sort((a, b) => (b.x.addedAt || b.c.updated).localeCompare(a.x.addedAt || a.c.updated)).slice(0, 5);
      return `<div class="heading"><div><h1>Company Interview Prep</h1><p>Our interviews, reported experiences, and suggested practice — kept separate.</p></div>
        <div class="actions">${button("company-add", "+ Add company")}${button("import", "Import research")}</div></div>
        <div class="grid company-cards">${companies().map(c => companyCard(s, c)).join("")}</div>
        ${!companies().length ? `<div class="notice info">Add a company or connect sync to load your private company workspace.</div>` : ""}
        <div class="grid two-col space"><section class="card"><h2>Upcoming interviews</h2>${interviews.length ? interviews.map(({ c, i }) => `<p><a href="${href(c.id)}">${e(c.name)}</a> · ${e(i.type)} · ${i.date}</p>`).join("") : "<p class='muted'>No upcoming interviews recorded.</p>"}</section>
        <section class="card"><h2>Preparation readiness</h2><p class="fine">Completion, not a prediction of interview performance. Mastery is tracked separately.</p>
        ${companies().map(c => `<h3>${e(c.name)}</h3>${["Coding", "System Design", "Behavioral & HR"].map(cat => { const st = companyStats(s, c, cat); return `<p class="fine">${cat}: ${st.done}/${st.total} completed · ${st.mastered} mastered</p>`; }).join("")}`).join("")}</section></div>
        ${disclosure(`High-priority unsolved · ${high.length}`, rows(s, high))}
        ${disclosure(`Questions due for review · ${due.length}`, rows(s, due))}
        ${disclosure("Recently added experiences", recent.map(({ c, x }) => `<p><a href="${href(c.id, "experiences")}">${e(c.name)} · ${e(x.title)}</a> ${tag(x.kind)} · ${shortDate(x.date)}</p>`).join("") || "<p>No experiences yet.</p>")}
        <section class="space"><h2>All company questions</h2>${questionFilters(s, entries)}</section>`;
    }
    const category = Object.keys(categoryTab).find(k => categoryTab[k] === tab);
    return `<div class="heading"><div><a href="${href()}">← Companies</a><h1>${e(c.name)}</h1><p>${e(c.role || "Target role not recorded")} · ${e(c.status)}</p></div>
      <div class="actions">${button("company-edit", "Edit company", c.id)}${button("export", "Export JSON", c.id)}</div></div>
      <nav class="company-tabs" aria-label="Company sections">${tabs.map(([key, title]) => `<a href="${href(c.id, key)}" ${key === tab ? 'aria-current="page"' : ""}>${title}</a>`).join("")}</nav>
      ${category ? `<div class="actions space">${button("question-add", "+ Add question", "", `data-category="${e(category)}"`)}${button("import", "Import research")}</div>${questionFilters(s, c.questions.filter(q => q.category === category).map(q => ({ c, q })), true, true)}`
        : tab === "experiences" ? experienceView(c)
        : tab === "notes" ? notesView(s, c)
        : overview(s, c)}`;
  }
  function overview(s, c) {
    const stats = companyStats(s, c);
    return `<div class="company-tags space">${tag(interviewedHere(c) ? "We interviewed here" : "No completed interview recorded")}
      ${tag(`${stats.done}/${stats.total} completed`)}${tag(`${stats.mastered} mastered`)}</div>
      <div class="grid two-col space"><section class="card"><h2>Company & role</h2>${md(c.info)}<p>Target role: ${e(c.role || "Not recorded")}</p><p>Location: ${e(c.location || "Not recorded")}</p>
      <h3>Preparation priorities</h3>${md(c.priorities)}</section><section class="card"><h2>Reported interview process</h2>${md(c.process)}
      <p class="fine">A reported process is not a record of our interviews. Roles and teams may differ.</p></section></div>
      <section class="card space"><div class="section-heading"><h2>Our interview rounds & important dates</h2>${button("round-add", "+ Add round")}</div>
      ${c.interviews.length ? c.interviews.map(i => `<div class="company-question"><div><strong>${e(i.type)}</strong> ${tag(i.status)}<p>${shortDate(i.date)} · ${e(i.notes)}</p></div>${button("round-edit", "Edit round", i.id)}</div>`).join("") : "<p>No interviews recorded. Research does not count as attendance.</p>"}</section>
      <section class="card space"><div class="section-heading"><h2>Preparation plan</h2>${button("plan", "Plan from interview date")}</div>
      <p class="fine">Plan completion is independent of solving/mastery. Generating again only adds unscheduled questions.</p>
      ${c.plan.length ? c.plan.slice().sort((a, b) => a.date.localeCompare(b.date)).map(x => {
        const q = c.questions.find(q => q.id === x.questionId);
        return `<div class="company-plan-row"><label class="check"><input type="checkbox" data-cplan="${e(x.id)}"${x.done ? " checked" : ""}>${e(x.date)} · ${e(getTask(s, q).title)}</label>${button("plan-remove", "Remove", x.id)}</div>`;
      }).join("") : "<p>No plan yet.</p>"}</section>
      ${disclosure("Research sources", sourceList(c.sources) + button("sources", "Edit research sources"))}`;
  }
  function experienceView(c) {
    return `<div class="actions space">${button("experience-add", "+ Add experience")}${button("summary", "Import research summary")}</div>
      <p class="fine">Internet research and our firsthand interviews are explicitly separated. Unknown dates stay blank.</p>
      ${["Our interview", "Internet research"].map(kind => `<section class="space"><h2>${kind}</h2>${c.experiences.filter(x => x.kind === kind).map(x => `<article class="card space">
        <div class="section-heading"><h3>${e(x.title)}</h3>${button("experience-edit", "Edit experience", x.id)}</div>
        <p class="fine">${e(x.round || "Round not recorded")} · ${e(x.role || "Role not recorded")} · ${shortDate(x.date)}</p>
        ${md(x.body)}${x.notes ? md(x.notes) : ""}${sourceList(x.sources)}</article>`).join("") || "<p class='muted'>None recorded.</p>"}</section>`).join("")}`;
  }
  function notesView(s, c) {
    return `<div class="actions space">${button("notes-edit", "Edit notes")}${button("markdown", "Export Markdown")}</div>
      <section class="card space"><h2>General notes</h2>${md(c.notes)}</section>
      <section class="card space"><h2>Interview preparation — not questions actually asked</h2>${md(c.preparation)}
      ${c.documentIds.map(id => { const d = s.documents.find(d => d.id === id); return `<details class="disclosure space" open><summary>${e(d.title)}</summary>${md(d.markdown, d.id)}</details>`; }).join("")}</section>`;
  }
  function companyEditor(c = companyDefaults()) {
    edit(c, c.name ? "Edit company" : "Add company", form("profile", c.id, `<div class="form-grid">
      ${field("Company name", "name", c.name, "text", "required")}${field("Target position", "role", c.role)}
      ${field("Location", "location", c.location)}${select("Application status", "status", APPLICATIONS, c.status)}
      <label>Logo (PNG/JPEG/WebP, up to 100 KB)<input type="file" name="logo" accept="image/png,image/jpeg,image/webp"></label>
      <label class="check"><input type="checkbox" name="remove-logo">Remove uploaded logo</label>
      ${area("General company information", "info", c.info)}${area("Reported interview process", "process", c.process)}
      ${area("Preparation priorities", "priorities", c.priorities)}</div>
      ${companies().some(x => x.id === c.id) ? button("company-delete", "Remove company", c.id, 'class="danger"') : ""}
      <p class="fine">No logo uploaded: initials are shown, not an invented company logo.</p>`));
  }
  function questionEditor(c, q = null, category = "Coding") {
    const s = read(), t = q && getTask(s, q), meta = q || { ...questionDefaults(), category };
    if (q?.designId) return designQuestionEditor(c, q, t, s);
    const p = t || { title: "", difficulty: "Unknown", pattern: "", description: "", leetcodeId: null, leetcodeUrl: "", followUps: "" };
    edit(c, q ? p.title : "Add company question", form("question", q?.id || "", `
      ${q ? `<div class="company-tags">${tag(meta.provenance)}${tag(meta.reliability)}</div>${meta.curriculumId !== null ? `<div class="notice info">Shared with Practice #${meta.curriculumId}. Status, notes, solution, attempts and review history update the same record.</div>` : ""}
      ${(meta.curriculumId !== null ? t.url : t.leetcodeUrl) ? `<a href="${e(meta.curriculumId !== null ? t.url : t.leetcodeUrl)}" target="_blank" rel="noopener noreferrer">Open on LeetCode ↗</a>` : ""}
      ${meta.group ? `<p>Multi-part problem: ${e(meta.group)}</p>` : ""}` : ""}
      <div class="form-grid">${field("Title", "title", p.title, "text", "required")}${select("Category", "category", CATEGORIES, meta.category)}
      ${select("Origin", "provenance", PROVENANCE, meta.provenance)}${select("Source reliability", "reliability", RELIABILITY, meta.reliability)}
      ${select("Priority", "priority", ["High", "Medium", "Low"], meta.priority)}
      ${q ? select("Status", "status", STATUSES, t.status) : field("LeetCode ID (links existing progress)", "leetcodeId", "", "number", 'min="1"')}
      ${select("Difficulty", "difficulty", ["E", "M", "H", "Mixed", "Unknown"], p.difficulty)}
      ${q ? "" : field("Direct LeetCode URL (optional)", "leetcodeUrl", "", "url")}
      ${!q || q.category === "System Design" || meta.category === "System Design" ? designSelect("", q ? "Move progress to System Design practical problem" : "Link to System Design practical problem (shares progress)") : ""}
      ${area("Full description / known constraints", "description", meta.description || p.description || "")}
      ${area("Company-specific notes", "companyNotes", meta.companyNotes)}</div>
      ${disclosure("Question context & sources", `<div class="form-grid">
        ${field("Algorithm pattern", "pattern", p.pattern)}${field("Technologies / topics", "technologies", meta.technologies)}
        ${field("Reported interview round", "round", meta.round)}${field("Reported role", "reportedRole", meta.reportedRole)}
        ${field("Reported interview date", "reportedDate", meta.reportedDate, "date")}${field("Multi-part group / parent title", "group", meta.group)}
        ${area("Follow-up questions", "followUps", p.followUps || "")}</div>${sourceFields(meta.sources)}`)}
      ${q ? `${disclosure("My solution & design", `${area("Personal notes (shared task)", "notes", t.notes)}
        ${area("My solution / Markdown / C++", "solution", t.solution || "")}
        ${area("Mistakes", "mistakes", t.mistakes)}${area("Design decisions", "designDecisions", t.designDecisions || "")}
        ${area("Trade-offs", "tradeOffs", t.tradeOffs || "")}
        <label>Architecture diagram (PNG/JPEG/WebP, up to 100 KB)<input type="file" name="diagram" accept="image/png,image/jpeg,image/webp"></label>
          ${field("Diagram caption", "diagram-caption")}${(t.diagrams || []).map((d, i) => `<figure><img class="architecture-diagram" src="${e(d.image)}" alt="${e(d.caption || "Architecture diagram")}"><figcaption>${e(d.caption)}</figcaption><label class="check"><input type="checkbox" name="remove-diagram-${i}">Remove diagram</label></figure>`).join("")}`)}
        ${disclosure("Progress, complexity & mastery", `<div class="form-grid">
        ${select("Solving independence", "independence", INDEPENDENCE, t.independence, true)}
        ${select("Mastery level", "understanding", UNDERSTANDING, t.understanding, true)}
        ${field("Attempts (unknown = blank)", "attempts", t.attempts, "number", 'min="0"')}
        ${field("Earlier unlogged time (minutes)", "historicalMinutes", t.historicalMinutes, "number", 'min="0"')}
        ${field("Time complexity", "timeComplexity", t.timeComplexity)}${field("Space complexity", "spaceComplexity", t.spaceComplexity)}
        ${field("Date started", "started", t.started, "date")}${field("Date completed", "completed", t.completed, "date")}
        ${field("Next review date", "nextReview", t.nextReview, "date")}
        <label class="check"><input type="checkbox" name="reviewRequired"${t.reviewRequired ? " checked" : ""}>Review required</label>
        <label class="check"><input type="checkbox" name="assistanceKnown"${t.assistanceKnown ? " checked" : ""}>Assistance was used</label>
        </div><p>Total study time: ${taskMinutes(s, q)} minutes</p>
        ${["I can solve independently", "I can explain why it works", "I can analyze complexity / scaling", "I can answer follow-ups"].map((label, i) => `<label class="check"><input type="checkbox" name="mastery-${i}"${t.masteryChecks[i] ? " checked" : ""}>${label}</label>`).join("")}
        <p class="fine">Mastered requires completion and all four checks. Unknown historical metadata stays blank.</p>`)}
        ${disclosure("Review history", t.reviews.map(r => `<p>${r.date} · ${e(r.result)} · Next: ${r.nextReview}<br>${e(r.note)}</p>`).join("") || "<p>No reviews recorded.</p>")}
        <div class="actions">${button("attempt", "Start attempt", q.id)}${button("time", "Log time", q.id)}${button("review", "Record review", q.id)}
        ${button("question-remove", "Remove from company", q.id, 'class="danger"')}</div>` : ""}
      <p class="fine">Reported does not mean independently verified. Suggested practice is not counted as a reported interview question.</p>`, "Save question"));
  }
  function designQuestionEditor(c, q, t, s) {
    edit(c, t.title, form("question", q.id, `
      <div class="notice info">Shared with the System Design practical problem “${e(t.title)}”. Status (${e(SD_STATUS_LABEL[t.status])}), notes, design work, time and reviews are tracked in one record.
        <a href="#design/problems" data-sd="open" data-id="${e(q.designId)}">Open in System Design ↗</a></div>
      <div class="company-tags">${tag(q.provenance)}${tag(q.reliability)}${tag(t.understanding)}</div>
      ${q.group ? `<p>Multi-part problem: ${e(q.group)}</p>` : ""}
      <div class="form-grid">${select("Category", "category", CATEGORIES, q.category)}
      ${select("Origin", "provenance", PROVENANCE, q.provenance)}${select("Source reliability", "reliability", RELIABILITY, q.reliability)}
      ${select("Priority", "priority", ["High", "Medium", "Low"], q.priority)}
      ${area("Reported description / known constraints", "description", q.description)}
      ${area("Company-specific notes", "companyNotes", q.companyNotes)}</div>
      ${disclosure("Question context & sources", `<div class="form-grid">
        ${field("Technologies / topics", "technologies", q.technologies)}
        ${field("Reported interview round", "round", q.round)}${field("Reported role", "reportedRole", q.reportedRole)}
        ${field("Reported interview date", "reportedDate", q.reportedDate, "date")}${field("Multi-part group / parent title", "group", q.group)}</div>${sourceFields(q.sources)}`)}
      <p>Total study time: ${taskMinutes(s, q)} minutes</p>
      <div class="actions">${button("time", "Log time", q.id)}${button("review", "Record review", q.id)}
      ${button("question-remove", "Remove from company", q.id, 'class="danger"')}</div>
      <p class="fine">Reported does not mean independently verified.</p>`, "Save question"));
  }
  function experienceEditor(c, x = null) {
    x ||= { id: uid("experience"), title: "", kind: "Internet research", round: "", role: "", date: null, body: "", notes: "", sources: [] };
    edit(c, "Interview experience", form("experience", x.id, `<div class="form-grid">
      ${field("Title", "title", x.title, "text", "required")}${select("Experience origin", "kind", ["Our interview", "Internet research"], x.kind)}
      ${field("Interview round", "round", x.round)}${field("Reported role", "role", x.role)}${field("Interview date", "date", x.date, "date")}
      ${area("Experience / research (Markdown)", "body", x.body)}${area("Personal notes", "notes", x.notes)}</div>
      ${sourceFields(x.sources)}${c.experiences.some(item => item.id === x.id) ? button("experience-remove", "Remove experience", x.id) : ""}`));
  }
  async function image(file) {
    if (!file?.size) return null;
    if (file.size > 100000 || !["image/png", "image/jpeg", "image/webp"].includes(file.type)) throw new Error("Use PNG/JPEG/WebP up to 100 KB. Large images exceed private sync storage.");
    const bytes = new Uint8Array(await file.arrayBuffer());
    return `data:${file.type};base64,` + btoa(Array.from(bytes, b => String.fromCharCode(b)).join(""));
  }
  document.addEventListener("click", event => {
    const control = event.target.closest("[data-ca]");
    if (!control) return;
    const action = control.dataset.ca, id = control.dataset.id;
    const c = companies().find(x => x.id === (control.dataset.company || (control.closest("#editor") ? dialogCompany : null))) || current();
    try {
      if (action === "source-add") return document.querySelector("#company-sources").insertAdjacentHTML("beforeend", sourceRow(sourceDefaults()));
      if (action === "source-remove") return control.closest(".source-row").remove();
      if (action === "company-add") return companyEditor();
      if (action === "company-edit") return companyEditor(companies().find(x => x.id === id));
      if (action === "company-delete" && confirm("Remove this company? Shared practice and task progress will be preserved.")) {
        if (update(s => s.companyPrep.companies = s.companyPrep.companies.filter(x => x.id !== id))) { close(); location.hash = "companies"; } return;
      }
      if (action === "question") return questionEditor(c, c.questions.find(x => x.id === id));
      if (action === "question-add") return questionEditor(current(), null, control.dataset.category);
      if (action === "question-remove" && confirm("Remove this company link? Shared progress will not be deleted.")) {
        if (update(s => { const company = s.companyPrep.companies.find(x => x.id === c.id); removeQuestion(company, id); touch(company); })) close(); return;
      }
      if (["attempt", "time", "review"].includes(action)) {
        if (document.querySelector("#company-question")?.dataset.dirty === "true" && !confirm("Discard unsaved question edits?")) return;
        const q = c.questions.find(x => x.id === id);
        if (action === "attempt") {
          if (update(s => { startAttempt(getTask(s, q)); touch(s.companyPrep.companies.find(x => x.id === c.id)); }))
            questionEditor(companies().find(x => x.id === c.id), q);
        } else edit(c, action === "time" ? "Log study time" : "Record review", form(action, id,
          (action === "review" ? select("Recall outcome", "result", ["again", "hard", "good", "easy"], "good") + area("Review notes", "note") : "")
          + field("Date", "date", today(), "date", `required max="${today()}"`)
          + field("Study minutes", "minutes", "", "number", `min="1" max="1440" ${action === "time" ? "required" : ""}`),
          action === "review" ? "Save review" : "Save time"));
        return;
      }
      if (action === "round-add" || action === "round-edit") {
        const i = c.interviews.find(x => x.id === id) || { id: uid("round"), type: ROUND_TYPES[0], status: "Scheduled", date: null, notes: "" };
        return edit(c, "Our interview round", form("round", i.id,
          select("Interview type", "type", ROUND_TYPES, i.type) + select("Round status", "status", ["Scheduled", "Completed", "Cancelled"], i.status)
          + field("Interview date (unknown = blank)", "date", i.date, "date") + area("Notes / important dates", "notes", i.notes)
          + (c.interviews.some(x => x.id === i.id) ? button("round-remove", "Remove round", i.id) : "")));
      }
      if (action === "round-remove") { if (confirm("Remove this interview round?") && update(s => { const company = s.companyPrep.companies.find(x => x.id === c.id); company.interviews = company.interviews.filter(x => x.id !== id); touch(company); })) close(); return; }
      if (action === "experience-add") return experienceEditor(c);
      if (action === "experience-edit") return experienceEditor(c, c.experiences.find(x => x.id === id));
      if (action === "experience-remove") { if (confirm("Remove this experience?") && update(s => { const company = s.companyPrep.companies.find(x => x.id === c.id); company.experiences = company.experiences.filter(x => x.id !== id); touch(company); })) close(); return; }
      if (action === "notes-edit") return edit(c, "Company notes", form("notes", c.id,
        area("General notes (Markdown)", "notes", c.notes) + area("Interview preparation (not actual questions)", "preparation", c.preparation)
        + c.documentIds.map(docId => area(read().documents.find(d => d.id === docId).title, `document-${docId}`, read().documents.find(d => d.id === docId).markdown)).join("")));
      if (action === "sources") return edit(c, "Research sources", form("sources", c.id, sourceFields(c.sources)));
      if (action === "summary") return edit(c, "Import research summary", form("summary", c.id, field("Summary title", "title", "", "text", "required")
        + area("Paste Markdown / AI research summary", "body") + "<p class='fine'>Saved as Internet research, not an actual interview. Use JSON import to create tracked questions.</p>"));
      if (action === "plan") return edit(c, "Create preparation plan", form("plan", c.id,
        field("Interview date", "date", upcoming(c) || "", "date", `required min="${today()}"`)
        + "<p class='fine'>Schedules unsolved/review questions by priority before this date. Existing plan entries are retained.</p>"));
      if (action === "plan-remove") return update(s => { const company = s.companyPrep.companies.find(x => x.id === c.id); company.plan = company.plan.filter(x => x.id !== id); touch(company); });
      if (action === "export") return download(`${c.name}-company.json`, JSON.stringify(exportCompany(read(), c), null, 2), "application/json");
      if (action === "markdown") return download(`${c.name}-notes.md`, `# ${c.name}\n\n## General notes\n\n${c.notes}\n\n## Interview preparation\n\n${c.preparation}\n\n`
        + c.documentIds.map(id => read().documents.find(d => d.id === id).markdown).join("\n\n"), "text/markdown");
      if (action === "import") return edit(current(), "Import company research", form("import", current()?.id || "",
        `<p class="fine">Paste structured JSON from an AI tool, or load a company export. Existing shared progress is never replaced by research imports.</p>
        ${button("template", "Download JSON template")}<label>JSON file<input type="file" name="research-file" accept=".json,application/json"></label>
        ${area("Research JSON", "json")}<details class="disclosure"><summary>Supported format</summary><pre class="import-example">${e(JSON.stringify(template, null, 2))}</pre>
        <p class="fine">Multi-part questions: add a parts array, each with title and description. Each part gets separate progress. A plain summary field becomes an Internet research experience. Export JSON includes shared progress snapshots; importing preserves existing canonical records.</p></details>`, "Import research"));
      if (action === "template") return download("company-research-template.json", JSON.stringify(template, null, 2), "application/json");
    } catch (error) { toast(error.message); }
  });
  document.addEventListener("input", event => {
    if (event.target.closest("#company-question")) event.target.closest("form").dataset.dirty = "true";
    if (event.target.name !== "company-search") return;
    filters.text = event.target.value;
    const position = event.target.selectionStart;
    render();
    const input = document.querySelector('[name="company-search"]');
    input.closest("details").open = true; input.focus(); input.setSelectionRange(position, position);
  });
  document.addEventListener("change", event => {
    if (event.target.closest("#company-question")) event.target.closest("form").dataset.dirty = "true";
    if (event.target.dataset.cfilter) {
      filters[event.target.dataset.cfilter] = event.target.value; render();
      document.querySelector("[data-cfilter]")?.closest("details")?.setAttribute("open", ""); return;
    }
    if (event.target.dataset.cplan) update(s => { const c = s.companyPrep.companies.find(x => x.id === current().id);
      c.plan.find(x => x.id === event.target.dataset.cplan).done = event.target.checked; touch(c); });
  });
  document.addEventListener("submit", async event => {
    const el = event.target;
    if (!el.getAttribute("id")?.startsWith("company-")) return;
    event.preventDefault();
    const type = el.getAttribute("id").slice(8), id = el.dataset.id, data = new FormData(el);
    const val = key => String(data.get(key) ?? ""), num = key => val(key) === "" ? null : Number(val(key));
    const target = dialogCompany;
    try {
      const logo = await image(data.get("logo")), diagram = await image(data.get("diagram"));
      let research;
      if (type === "import") {
        const file = data.get("research-file");
        if (file?.size > 5 * 1024 * 1024) throw new Error("Research JSON must be smaller than 5 MB.");
        research = JSON.parse(file?.size ? await file.text() : val("json"));
        if (!confirm("Import this company research? Existing shared task progress will be kept.")) return;
      }
      let importedId;
      const success = update(s => {
        let c = s.companyPrep.companies.find(x => x.id === target);
        if (type === "profile") {
          c = s.companyPrep.companies.find(x => x.id === id);
          if (!c) { c = companyDefaults(); c.id = id; s.companyPrep.companies.push(c); }
          for (const key of ["name", "role", "location", "status", "info", "process", "priorities"]) c[key] = val(key);
          if (logo) c.logo = logo;
          if (data.has("remove-logo")) c.logo = "";
        } else if (type === "import") importedId = importResearch(s, research, id || null);
        else if (!c) throw new Error("Company no longer exists.");
        else if (type === "question") {
          let q = c.questions.find(q => q.id === id);
          if (!q) {
            addQuestion(s, c, { title: val("title"), leetcodeId: num("leetcodeId"), leetcodeUrl: val("leetcodeUrl"),
              difficulty: val("difficulty"), description: val("description"), pattern: val("pattern"), followUps: val("followUps"),
              ...Object.fromEntries(["category", "provenance", "reliability", "priority", "companyNotes", "technologies", "round", "reportedRole", "group"].map(k => [k, val(k)])),
              reportedDate: val("reportedDate") || null, sources: readSources(el), designId: val("designId") || null });
          } else if (q.designId) {
            for (const key of ["category", "provenance", "reliability", "priority", "companyNotes", "technologies", "round", "reportedRole", "group"]) q[key] = val(key);
            q.reportedDate = val("reportedDate") || null; q.sources = readSources(el); q.description = val("description");
          } else {
            for (const key of ["category", "provenance", "reliability", "priority", "companyNotes", "technologies", "round", "reportedRole", "group"]) q[key] = val(key);
            q.reportedDate = val("reportedDate") || null; q.sources = readSources(el); q.description = val("description");
            const t = getTask(s, q), previous = t.status;
            for (const key of ["title", "difficulty", "pattern", "status", "notes", "solution", "mistakes", "timeComplexity", "spaceComplexity", "followUps", "designDecisions", "tradeOffs"]) t[key] = val(key);
            if (q.curriculumId === null) t.description = val("description");
            for (const key of ["independence", "understanding", "started", "completed", "nextReview"]) t[key] = val(key) || null;
            t.attempts = num("attempts"); t.historicalMinutes = num("historicalMinutes");
            t.reviewRequired = data.has("reviewRequired") || t.status === "REVIEW"; t.assistanceKnown = data.has("assistanceKnown");
            t.masteryChecks = [0, 1, 2, 3].map(i => data.has(`mastery-${i}`));
            if (t.status !== "TODO" && t.independence === "Not Attempted") t.independence = null;
            if (!["DONE", "REVIEW"].includes(previous) && completed(t)) {
              t.completed ||= today();
              if (t.assistanceKnown || ["Minor Hint", "Major Hint", "Solution Needed"].includes(t.independence)) queueReview(s, t);
            }
            if (!t.reviewRequired) t.nextReview = null;
            if (t.diagrams || diagram) t.diagrams = (t.diagrams || []).filter((_, i) => !data.has(`remove-diagram-${i}`));
            if (diagram) t.diagrams.push({ image: diagram, caption: val("diagram-caption") });
            if (val("designId")) {
              if (q.curriculumId !== null) throw new Error("LeetCode practice questions cannot be linked to a System Design problem.");
              linkQuestionToDesign(s, q, val("designId"));
            }
          }
        } else if (type === "time" || type === "review") {
          const q = c.questions.find(q => q.id === id), t = getTask(s, q);
          if (val("date") > today()) throw new Error("Recorded study cannot be in the future.");
          if (type === "review") recordReview(s, t, val("result"), val("date"), val("note"));
          if (val("minutes")) {
            if (q.curriculumId !== null) s.sessions.push({ problemId: q.curriculumId, date: val("date"), minutes: Number(val("minutes")) });
            else t.sessions.push({ date: val("date"), minutes: Number(val("minutes")) });
          }
        } else if (type === "round") {
          const i = { id, type: val("type"), status: val("status"), date: val("date") || null, notes: val("notes") };
          const old = c.interviews.findIndex(x => x.id === id); if (old < 0) c.interviews.push(i); else c.interviews[old] = i;
        } else if (type === "experience") {
          const x = { id, addedAt: c.experiences.find(x => x.id === id)?.addedAt || new Date().toISOString(),
            ...Object.fromEntries(["title", "kind", "round", "role", "body", "notes"].map(k => [k, val(k)])),
            date: val("date") || null, sources: readSources(el) };
          const old = c.experiences.findIndex(item => item.id === id); if (old < 0) c.experiences.push(x); else c.experiences[old] = x;
        } else if (type === "notes") {
          c.notes = val("notes"); c.preparation = val("preparation");
          for (const docId of c.documentIds) s.documents.find(d => d.id === docId).markdown = val(`document-${docId}`);
        } else if (type === "sources") c.sources = readSources(el);
        else if (type === "summary") c.experiences.push({ id: uid("experience"), addedAt: new Date().toISOString(), title: val("title"), kind: "Internet research",
          body: val("body"), round: "", role: "", date: null, notes: "", sources: [] });
        else if (type === "plan") generatePlan(s, c, val("date"));
        if (c) touch(c);
      });
      if (success) { close(); toast("Company workspace saved."); if (importedId) location.hash = href(importedId); }
    } catch (error) { toast(error.message); }
  });
  return { view };
}
