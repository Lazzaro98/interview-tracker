import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { join, extname } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { freshState } from "../site/curriculum.js";
import { companyDefaults, emptyPrep, addQuestion } from "../site/companies.js";
import { today, addDays, validateState } from "../site/model.js";
import { TOPICS, PROBLEMS } from "../site/design.js";

const root = fileURLToPath(new URL("../site/", import.meta.url));
const server = createServer(async (req, res) => {
  try {
    const name = new URL(req.url, "http://localhost").pathname.slice(1) || "index.html";
    if (!/^[a-z.-]+$/.test(name)) { res.writeHead(404).end(); return; }
    res.setHeader("Content-Type", ({ ".js": "text/javascript", ".css": "text/css", ".html": "text/html" })[extname(name)] || "application/json");
    res.end(await readFile(join(root, name)));
  } catch { res.writeHead(404).end(); }
});
await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch();
try {
  // Legacy workspace without systemDesign, with a company System Design task to link.
  const state = freshState(); state.companyPrep = emptyPrep();
  const company = companyDefaults("Example AI");
  state.companyPrep.companies.push(company);
  addQuestion(state, company, { title: "Design a rate limiter for an LLM API", category: "System Design", priority: "High" });
  assert.equal(state.systemDesign, undefined);
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await context.addInitScript(seed => {
    if (!localStorage.getItem("interview-atlas-v1")) localStorage.setItem("interview-atlas-v1", JSON.stringify(seed));
  }, state);
  const page = await context.newPage(), errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("dialog", dialog => dialog.accept());
  const data = () => page.evaluate(() => JSON.parse(localStorage.getItem("interview-atlas-v1")));
  const save = async (name = "Save") => {
    await page.locator("#editor").getByRole("button", { name, exact: true }).click();
    try { await page.locator("#editor[open]").waitFor({ state: "hidden", timeout: 5000 }); }
    catch (error) { throw new Error(`Save failed: ${await page.locator("#toast").textContent()}`); }
  };
  const openAll = () => page.locator("#editor details").evaluateAll(elements => elements.forEach(el => el.open = true));

  await page.goto(base + "/#overview");
  await page.locator('nav [data-view="design"]').click();
  await page.getByRole("heading", { name: "System Design · Overview" }).waitFor();
  assert.equal(await page.locator(".sd-diagram .sd-node").count(), 5);
  assert.equal(await page.locator(".sd-qa section").count(), 10);
  assert.match(await page.locator(".hero").textContent(), /Classes and Objects/);
  assert.match(await page.locator(".metrics").textContent(), /0\/284/);
  assert.equal((await data()).systemDesign, undefined, "Viewing must not write state");

  // Subpages render.
  for (const [hash, title] of [["roadmap", "Learning Roadmap"], ["lld", "Low-Level Design"], ["hld", "High-Level Design"], ["ai", "AI Infrastructure"],
    ["problems", "Practical Problems"], ["resources", "Resources"], ["notes", "Notes"]]) {
    await page.locator(`.sd-subnav a[href="#design/${hash}"]`).click();
    await page.getByRole("heading", { name: `System Design · ${title}` }).waitFor();
    if (hash === "resources") assert.equal(await page.locator(".sd-resource").count(), 6);
  }

  // Filters and search on LLD.
  await page.goto(base + "/#design/lld");
  assert.equal(await page.locator("details[data-sdgroup]").count(), 6);
  await page.locator('[name="sd-search"]').fill("Singleton");
  assert.equal(await page.locator(".sd-row").count(), 1);
  assert.equal(await page.locator('[name="sd-search"]').evaluate(el => el === document.activeElement), true);
  await page.locator('.sd-row [data-sd="open"]').click();
  await page.locator("#sd-item").waitFor();
  await openAll();
  assert.equal(await page.locator('#sd-item [name="detail-cppExample"]').count(), 1, "Pattern fields");
  await page.locator('#sd-item [name="status"]').selectOption("DONE");
  await page.locator('#sd-item [name="understanding"]').selectOption("Mastered");
  await page.locator('#sd-item [name="notes"]').fill("Prefer dependency injection.");
  await page.locator('#sd-item [name="detail-problem"]').fill("Single shared instance");
  await assert.rejects(save(), /Mastered requires Completed status and all four/);
  await page.locator('#sd-item [name="understanding"]').selectOption("Can Explain Independently");
  await save();
  let sd = (await data()).systemDesign;
  const singleton = sd.topics.find(t => t.id === "sd-creational-singleton");
  assert.equal(singleton.status, "DONE");
  assert.equal(singleton.understanding, "Can Explain Independently", "Completed alone is not Mastered");
  assert.equal(singleton.details.problem, "Single shared instance");
  assert.equal(singleton.completed, today());
  assert.equal(await page.locator(".sd-row").count(), 1, "Search survives save");

  await page.locator('[data-sdfilter="status"]').selectOption("TODO");
  assert.equal(await page.locator(".sd-row").count(), 0);
  await page.locator('[data-sd="clear-filters"]').click();
  await page.locator('[data-sd="collapse"]').click();
  assert.equal(await page.locator(".sd-row:visible").count(), 0, "Collapse all");
  await page.locator('[data-sd="expand"]').click();
  assert.equal(await page.locator(".sd-row:visible").count(), 63);
  assert.match(await page.locator(".sd-summary").textContent(), /1\/63/);

  // Distributed-system fields, review queue, log time, planner integration.
  await page.goto(base + "/#design/hld");
  await page.locator('[name="sd-search"]').fill("CAP Theorem");
  await page.locator('.sd-row [data-sd="open"]').first().click();
  await openAll();
  assert.equal(await page.locator('#sd-item [name="detail-guarantees"]').count(), 1);
  await page.locator('#editor [data-sd="start"]').click();
  await page.locator('#editor [data-sd="queue"]').click();
  await page.locator('#editor [data-sd="plan"]').click();
  await page.locator('#editor [data-sd="log"]').click();
  await page.locator('#editor [name="minutes"]').fill("25");
  await save("Save time");
  sd = (await data()).systemDesign;
  const cap = sd.topics.find(t => t.id === "sd-ds-cap-theorem");
  assert.equal(cap.status, "IN PROGRESS"); assert.equal(cap.reviewRequired, true); assert.equal(cap.sessions[0].minutes, 25);
  assert.equal((await data()).plans[today()][0].designId, "sd-ds-cap-theorem");
  assert.equal(await page.locator("#review-count").textContent(), "1");

  await page.goto(base + "/#reviews");
  await page.locator('[data-sd="review"][data-id="sd-ds-cap-theorem"]').click();
  await page.locator('#editor [name="result"]').selectOption("good");
  await save("Save review");
  assert.equal((await data()).systemDesign.topics.find(t => t.id === "sd-ds-cap-theorem").reviews.length, 1);

  await page.goto(base + "/#planner");
  assert.match(await page.locator(".plan-row").first().textContent(), /CAP Theorem/);
  assert.match(await page.locator(".metrics").textContent(), /25 min/);
  await page.locator('#plan-form [name="planItem"]').selectOption(`design:${PROBLEMS[0].id}`);
  await page.locator('#plan-form [name="minutes"]').fill("40");
  await page.locator("#plan-form button").click();
  assert.equal((await data()).plans[today()].length, 2);
  await page.locator('[data-action="carry"]').click();
  const carried = await data();
  assert.equal(carried.plans[addDays(today(), 1)].length, 2, "Mixed plan items move to the next day");
  assert.equal(carried.plans[addDays(today(), 1)].filter(x => x.designId).length, 2);

  // Roadmap reorder + phase schedule.
  await page.goto(base + "/#design/roadmap");
  assert.equal(await page.locator(".sd-phase").count(), 6);
  await page.locator(".sd-phase summary").first().click();
  await page.locator('[data-sd="phase-down"]').first().click();
  assert.match(await page.locator(".sd-phase .topic-name strong").first().textContent(), /Practical LLD/);
  await page.locator(".sd-phase summary").first().click();
  await page.locator('[data-sd="phase-edit"]').first().click();
  await page.locator('#editor [name="days"]').fill("14");
  await save();
  assert.equal((await data()).systemDesign.phases.find(p => p.days === 14).id, "phase-2");

  // Resources and notes.
  await page.goto(base + "/#design/resources");
  await page.locator('[data-sd="resource-add"]').click();
  await page.locator('#editor [name="title"]').fill("Raft paper");
  await page.locator('#editor [name="type"]').selectOption("Article");
  await page.locator('#editor [name="links"]').selectOption(["sd-ds-raft"]);
  await save();
  assert.equal((await data()).systemDesign.resources.find(r => r.title === "Raft paper").itemIds[0], "sd-ds-raft");
  await page.goto(base + "/#design/notes");
  await page.locator('[data-sd="note-add"]').click();
  await page.locator('#editor [name="title"]').fill("Consistency summary");
  await page.locator('#editor [name="markdown"]').fill("# Consistency summary\n\n## Strong\n\nLinearizable.");
  await save();
  await page.getByRole("heading", { name: "Strong" }).waitFor();
  assert.equal(await page.getByText("Consistency summary").count(), 1, "Title shown once");

  // Company question linked to a practical problem shares progress.
  await page.goto(base + `/#companies/${company.id}/design`);
  await page.locator('[data-ca="question"]').first().click();
  await page.locator('#editor [name="designId"]').selectOption("sdp-hld-rate-limiter");
  await save("Save question");
  let saved = await data();
  const q = saved.companyPrep.companies[0].questions[0];
  assert.equal(q.designId, "sdp-hld-rate-limiter"); assert.equal(q.taskId, null);
  assert.equal(saved.companyPrep.tasks.length, 0);
  assert.match(q.description, /Reported as: Design a rate limiter for an LLM API/);
  await page.locator('[data-ca="question"]').first().click();
  await page.locator("#editor .notice").getByText("Shared with the System Design practical problem").waitFor();
  await page.locator('#editor [data-sd="open"]').click();
  await page.locator('#sd-item [name="status"]').selectOption("IN PROGRESS");
  await save();
  await page.goto(base + "/#design/problems");
  assert.match(await page.locator("#content .sd-checklist").textContent(), /Functional Requirements/);
  await page.locator('[data-sdfilter="status"]').selectOption("IN PROGRESS");
  assert.match(await page.locator(".sd-row").textContent(), /Asked at: Example AI/);
  saved = await data();
  validateState(saved);

  // Mobile layout.
  for (const width of [320, 390, 768]) {
    await page.setViewportSize({ width, height: 844 });
    for (const hash of ["overview", "roadmap", "lld", "problems", "resources"]) {
      await page.goto(base + `/#design/${hash}`);
      await page.locator(".sd-subnav").waitFor();
      await page.locator("details").evaluateAll(els => els.forEach(el => el.open = true));
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `No sideways scroll at ${width}px on ${hash}`);
    }
    if (width <= 760) {
      await page.locator("#menu-toggle").click();
      assert(await page.locator('nav [data-view="design"]').isVisible());
      await page.keyboard.press("Escape");
    }
  }
  assert.equal(TOPICS.length, 284);
  assert.deepEqual(errors, []);
  console.log("System Design browser checks passed: overview, subpages, filters, editing, mastery gate, reviews, planner, roadmap, resources, notes, company linking and mobile layout.");
} finally {
  await browser.close();
  server.close();
}
