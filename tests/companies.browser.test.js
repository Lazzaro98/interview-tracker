import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { join, extname } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { freshState } from "../site/curriculum.js";
import { companyDefaults, emptyPrep, addQuestion, getTask } from "../site/companies.js";
import { today, addDays, validateState } from "../site/model.js";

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
  const state = freshState(); state.companyPrep = emptyPrep();
  for (const p of state.problems.filter(p => p.topicId === "topic-1").slice(0, 6)) {
    p.status = "DONE"; p.independence = null;
  }
  const first = companyDefaults("Example AI"), second = companyDefaults("Other Company");
  state.companyPrep.companies.push(first, second);
  for (const c of [first, second]) addQuestion(state, c, { title: "LRU Cache", leetcodeId: 146, priority: "High" });
  addQuestion(state, first, { title: "PDF service", category: "System Design",
    parts: [{ title: "Synchronous API", description: "Original constraints unknown." }, { title: "Asynchronous API" }] });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await context.addInitScript(seed => {
    if (!localStorage.getItem("interview-atlas-v1")) localStorage.setItem("interview-atlas-v1", JSON.stringify(seed));
  }, state);
  const page = await context.newPage(), errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("dialog", dialog => dialog.accept());
  const data = () => page.evaluate(() => JSON.parse(localStorage.getItem("interview-atlas-v1")));
  const navigate = async view => {
    const button = page.locator(`nav [data-view="${view}"]`);
    if (!await button.isVisible()) await page.locator("#menu-toggle").click();
    await button.click();
  };
  const openAll = () => page.locator("#editor details").evaluateAll(elements => elements.forEach(el => el.open = true));
  const save = async name => { await page.locator("#editor").getByRole("button", { name, exact: true }).click(); await page.locator("#editor[open]").waitFor({ state: "hidden" }); };
  await page.goto(base + "/#companies");
  await page.getByRole("heading", { name: "Company Interview Prep", exact: true }).waitFor();
  for (const width of [320, 390, 768]) {
    await page.setViewportSize({ width, height: 844 });
    if (width <= 760) {
      assert.equal(await page.locator("#navigation").isVisible(), false);
      await page.locator("#menu-toggle").click();
    }
    assert(await page.locator("#navigation").evaluate(el => el.scrollWidth <= el.clientWidth), "Main menu must not scroll sideways");
    for (const button of await page.locator("#navigation button").all()) assert(await button.isVisible());
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    if (width <= 760) {
      await page.keyboard.press("Escape");
      assert.equal(await page.locator("#menu-toggle").getAttribute("aria-expanded"), "false");
      assert.equal(await page.evaluate(() => document.activeElement.id), "menu-toggle");
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await navigate("curriculum");
  await page.getByRole("heading", { name: "Practice", exact: true }).waitFor();
  assert.equal(await page.locator("#menu-toggle").getAttribute("aria-expanded"), "false");
  assert.equal(await page.locator("#menu-current").innerText(), "Practice");
  const bar = page.locator('[data-topic="topic-1"] > summary progress');
  assert(await bar.isVisible(), "Topic progress is visible on phones");
  assert.equal(await bar.getAttribute("value"), "6");
  assert.equal(await bar.getAttribute("max"), "13");
  if (!await page.locator('[data-topic="topic-1"]').evaluate(el => el.open))
    await page.locator('[data-topic="topic-1"] > summary').click();
  const row = page.locator('[data-topic="topic-1"] .problem-list tbody tr').first();
  assert.notEqual(await row.locator(".difficulty-label").evaluate(el => getComputedStyle(el).color),
    await row.locator(".badge.done").evaluate(el => getComputedStyle(el).color));
  await page.setViewportSize({ width: 320, height: 844 });
  assert(await page.locator('[data-topic="topic-1"] .table-scroll').evaluate(el => el.scrollWidth <= el.clientWidth + 1));
  assert(await bar.isVisible());
  await page.locator('[data-edit="560"]').click();
  await page.locator(".problem-statement").waitFor();
  assert((await page.locator(".problem-statement").innerText()).includes("negativne brojeve"));
  assert(!/prefix|hash|sliding/i.test(await page.locator(".problem-statement").innerText()));
  await openAll();
  await page.locator('#problem-form [name="description"]').fill("My statement <img src=x onerror=alert(1)>");
  await save("Save problem");
  await page.locator('[data-edit="560"]').click();
  assert((await page.locator(".problem-statement").innerText()).includes("My statement"));
  assert.equal(await page.locator(".problem-statement img").count(), 0);
  await page.getByRole("button", { name: "Close dialog", exact: true }).click();
  await page.locator("#menu-toggle").click();
  await page.locator("#save-state").click();
  assert.equal(await page.locator("#menu-toggle").getAttribute("aria-expanded"), "false");
  await page.setViewportSize({ width: 390, height: 844 });
  await navigate("companies");
  await page.getByRole("button", { name: "+ Add company", exact: true }).click();
  await page.locator("#company-profile [name=name]").fill("New Company");
  await page.locator("#company-profile [name=role]").fill("Engineer");
  await save("Save");
  assert.equal((await data()).companyPrep.companies.length, 3);

  await page.goto(base + `/#companies/${first.id}/coding`);
  await page.locator(`[data-ca=question][data-id="${first.questions[0].id}"]`).click();
  await page.getByRole("button", { name: "Start attempt", exact: true }).click();
  await openAll();
  await page.locator("#company-question [name=status]").selectOption("DONE");
  await page.locator("#company-question [name=solution]").fill("```cpp\n// Shared implementation\n```");
  await page.locator("#company-question [name=companyNotes]").fill("Only Example AI context");
  await page.locator("#company-question [name=understanding]").selectOption("Mastered");
  for (let i = 0; i < 4; ++i) await page.locator(`#company-question [name="mastery-${i}"]`).check();
  await save("Save question");
  let p = (await data()).problems.find(p => p.id === 146);
  assert.equal(p.attempts, 1); assert.equal(p.status, "DONE"); assert.equal(p.understanding, "Mastered");
  assert(p.solution.includes("Shared implementation"));
  await page.goto(base + `/#companies/${second.id}/coding`);
  await page.locator("[data-ca=question]").click();
  await openAll();
  assert.equal(await page.locator("#company-question [name=status]").inputValue(), "DONE");
  assert.equal(await page.locator("#company-question [name=companyNotes]").inputValue(), "");
  assert((await page.locator("#company-question [name=solution]").inputValue()).includes("Shared implementation"));
  await page.getByRole("button", { name: "Record review", exact: true }).click();
  await page.locator("#company-review [name=result]").selectOption("again");
  await page.locator("#company-review [name=minutes]").fill("12");
  await save("Save review");
  p = (await data()).problems.find(p => p.id === 146);
  assert.equal(p.understanding, "Understood"); assert.equal(p.reviews.length, 1);
  assert.equal((await data()).sessions.find(x => x.problemId === 146).minutes, 12);
  await navigate("curriculum");
  await page.locator("#search").fill("146");
  await page.locator("[data-edit='146']").first().click();
  await openAll();
  assert.equal(await page.locator("#problem-form [name=status]").inputValue(), "REVIEW");
  assert((await page.locator("#problem-form [name=solution]").inputValue()).includes("Shared implementation"));
  await page.locator("#problem-form [name=solution]").fill("Changed in curriculum");
  await save("Save problem");
  await page.goto(base + `/#companies/${first.id}/coding`);
  await page.locator("[data-ca=question]").click(); await openAll();
  assert.equal(await page.locator("#company-question [name=solution]").inputValue(), "Changed in curriculum");
  await page.getByRole("button", { name: "Close dialog", exact: true }).click();

  await page.goto(base + `/#companies/${first.id}/design`);
  const parts = first.questions.filter(q => q.category === "System Design");
  await page.locator(`[data-ca=question][data-id="${parts[0].id}"]`).click(); await openAll();
  await page.locator("#company-question [name=status]").selectOption("IN PROGRESS");
  await page.locator("#company-question [name=designDecisions]").fill("No complete solution yet.");
  await page.locator("#company-question [name=tradeOffs]").fill("Latency versus throughput");
  await page.locator("#company-question [name=diagram]").setInputFiles({ name: "architecture.png", mimeType: "image/png",
    buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=", "base64") });
  await page.locator("#company-question [name=source-platform]").fill("Original forum");
  await page.locator("#company-question [name=source-url]").fill("https://example.com/report");
  await page.locator("#company-question [name=source-report]").fill("same-report");
  await page.getByRole("button", { name: "+ Add source", exact: true }).click();
  await page.locator("#company-question [name=source-platform]").last().fill("Repost");
  await page.locator("#company-question [name=source-report]").last().fill("same-report");
  await save("Save question");
  let saved = await data(), c = saved.companyPrep.companies.find(c => c.id === first.id);
  assert.equal(getTask(saved, c.questions.find(q => q.id === parts[0].id)).diagrams.length, 1);
  assert.equal(getTask(saved, c.questions.find(q => q.id === parts[1].id)).status, "TODO");
  assert.equal(c.questions.find(q => q.id === parts[0].id).reliability, "Unverified Report");

  await page.getByRole("button", { name: "+ Add question", exact: true }).click();
  await page.locator("#company-question [name=title]").fill("Custom practice");
  await page.locator("#company-question [name=provenance]").selectOption("Suggested practice");
  await page.locator("#company-question [name=reliability]").selectOption("Suggested Practice Question");
  await save("Save question");
  await page.locator("details > summary").filter({ hasText: "Filter questions" }).click();
  await page.locator("[data-cfilter=provenance]").selectOption("Suggested practice");
  assert.equal(await page.locator(".company-question").count(), 1);
  await page.locator("[data-cfilter=provenance]").selectOption("");

  await page.goto(base + `/#companies/${first.id}/overview`);
  await page.getByRole("button", { name: "+ Add round", exact: true }).click();
  await page.locator("#company-round [name=type]").selectOption("System Design");
  await page.locator("#company-round [name=date]").fill(addDays(today(), 7));
  await save("Save");
  await page.getByRole("button", { name: "Plan from interview date", exact: true }).click();
  assert.equal(await page.locator("#company-plan [name=date]").inputValue(), addDays(today(), 7));
  await save("Save");
  await page.locator("[data-cplan]").first().check();
  assert((await data()).companyPrep.companies.find(c => c.id === first.id).plan.some(x => x.done));

  await page.goto(base + `/#companies/${first.id}/experiences`);
  await page.waitForFunction(() => scrollY === 0);
  await page.getByRole("button", { name: "+ Add experience", exact: true }).click();
  await page.locator("#company-experience [name=title]").fill("Our HR interview");
  await page.locator("#company-experience [name=kind]").selectOption("Our interview");
  await page.locator("#company-experience [name=body]").fill("Asked about a difficult project.");
  await save("Save");
  await page.getByRole("button", { name: "Import research summary", exact: true }).click();
  await page.locator("#company-summary [name=title]").fill("External research");
  await page.locator("#company-summary [name=body]").fill("Unknown original constraints.");
  await save("Save");
  c = (await data()).companyPrep.companies.find(c => c.id === first.id);
  assert.equal(c.experiences.length, 2);
  assert.equal(c.experiences[0].date, null);

  await page.goto(base + `/#companies/${first.id}/notes`);
  await page.getByRole("button", { name: "Edit notes", exact: true }).click();
  await page.locator("#company-notes [name=notes]").fill("# Notes\n\n## Decisions\n\n```cpp\nx < y;\n```\n\n<img src=x onerror=alert(1)>");
  await page.locator("#company-notes [name=preparation]").fill("Preparation is not an interview transcript.");
  await save("Save");
  assert.equal(await page.locator("#content img").count(), 0);
  await page.getByText("x < y;", { exact: true }).waitFor();
  const [markdown] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Export Markdown", exact: true }).click()]);
  assert((await readFile(await markdown.path(), "utf8")).includes("Preparation is not an interview transcript."));

  await page.goto(base + `/#companies/${first.id}/coding`);
  await page.getByRole("button", { name: "Import research", exact: true }).click();
  await page.locator("#company-import [name=json]").fill(JSON.stringify({ questions: [{ title: "Imported parts", category: "Technical",
    parts: [{ title: "Part A" }, { title: "Part B" }] }], summary: "AI-generated research, unverified." }));
  await save("Import research");
  c = (await data()).companyPrep.companies.find(c => c.id === first.id);
  assert.equal(c.questions.filter(q => q.group === "Imported parts").length, 2);
  const [backup] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Export JSON", exact: true }).click()]);
  const exported = JSON.parse(await readFile(await backup.path(), "utf8"));
  assert.equal(exported.format, "company-prep-v1");
  assert(exported.linkedProgress.some(p => p.id === 146));
  await page.getByRole("button", { name: "Edit company", exact: true }).click();
  await page.getByRole("button", { name: "Remove company", exact: true }).click();
  await page.getByRole("heading", { name: "Company Interview Prep", exact: true }).waitFor();
  assert.equal((await data()).problems.find(p => p.id === 146).solution, "Changed in curriculum");
  await page.getByRole("button", { name: "Import research", exact: true }).click();
  await page.locator("#company-import [name=research-file]").setInputFiles({ name: "company.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(exported)) });
  await save("Import research");
  await page.reload();
  await page.getByRole("heading", { name: "Example AI", exact: true }).waitFor();
  saved = await data();
  assert(saved.companyPrep.companies.some(c => c.id === first.id));
  validateState(saved);
  await navigate("data");
  await page.locator("#import-file").setInputFiles({ name: "legacy.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(freshState())) });
  await page.getByText("Backup imported. Other devices are unchanged.", { exact: true }).waitFor();
  assert.deepEqual((await data()).companyPrep, saved.companyPrep);
  assert.deepEqual(errors, []);
  console.log("Company browser checks passed: mobile menu, CRUD, shared curriculum progress, reviews, independent parts, diagrams, sources, filters, plans, experiences, Markdown, bulk import/export, reload and legacy backups.");
} finally {
  await browser.close();
  await new Promise(resolve => server.close(resolve));
}
