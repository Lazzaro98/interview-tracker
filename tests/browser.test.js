import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { join, extname } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { freshState } from "../site/curriculum.js";
import { statistics, today, addDays, validateState } from "../site/model.js";
import { companyDefaults, emptyPrep, addQuestion } from "../site/companies.js";

const root = fileURLToPath(new URL("../site/", import.meta.url));
const privateDir = process.env.TRACKER_PRIVATE_DIR;
const fixture = privateDir ? JSON.parse(await readFile(join(privateDir, "tracker-initial-progress.json"), "utf8")) : freshState();
const key = privateDir ? (await readFile(join(privateDir, "tracker-setup-key.txt"), "utf8")).trim() : null;
const requests = [];
const server = createServer(async (req, res) => {
  requests.push(req.url);
  try {
    const path = new URL(req.url, "http://localhost").pathname;
    const name = path === "/" ? "index.html" : path.slice(1);
    if (!/^[a-z.-]+$/.test(name)) { res.writeHead(404).end(); return; }
    const contents = await readFile(join(root, name));
    res.setHeader("Content-Type", ({ ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json" })[extname(name)] || "text/plain");
    res.end(contents);
  } catch { res.writeHead(404).end(); }
});
await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch();
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1050 } });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("dialog", dialog => dialog.accept());
  const navigate = async view => page.locator(`nav [data-view="${view}"]`).click();
  const data = () => page.evaluate(() => JSON.parse(localStorage.getItem("interview-atlas-v1")));
  const edit = async id => {
    await navigate("curriculum");
    await page.locator("#search").fill(String(id));
    await page.locator(`[data-edit="${id}"]`).first().click();
  };
  await page.goto(base + (key ? `/#key=${key}` : "/"));
  await page.getByRole("heading", { name: "Your practice" }).waitFor();
  if (key) {
    assert.deepEqual(await data(), fixture);
    assert.equal(new URL(page.url()).hash, "");
    assert(!requests.some(url => url.includes(key)));
  }
  const stats = statistics(fixture);
  assert(await page.getByText(`${stats.done} of 100 problems`, { exact: true }).isVisible());
  assert(await page.locator(".overview-metrics").getByText("0 mastered", { exact: true }).isVisible());
  assert.equal(await page.locator(".metric:visible").count(), 3);
  assert.equal(await page.locator(".chart:visible").count(), 0);
  await page.locator("#more-stats > summary").click();
  assert(await page.locator(".chart").first().isVisible());
  await page.locator("#more-stats > summary").click();

  // Unattempted patterns stay hidden; an explicit attempt unlocks them.
  await edit(125);
  assert.equal(await page.locator(".problem-list:visible th").count(), 3);
  assert.equal(await page.locator("#editor [name=started]").isVisible(), false);
  assert.equal(await page.locator("#editor [name=pattern]").count(), 0);
  assert(!(await page.locator("#editor").innerText()).includes("Opposite Direction Pointers"));
  await page.getByRole("button", { name: "Start an attempt", exact: true }).click();
  assert.equal(await page.locator("#editor [name=pattern]").inputValue(), "Opposite Direction Pointers");
  assert.equal((await data()).problems.find(p => p.id === 125).attempts, 1);
  assert.equal(await page.locator("#problem-form input:visible, #problem-form select:visible, #problem-form textarea:visible").count(), 2);
  const simpleBefore = (await data()).problems.find(p => p.id === 125);
  await page.locator('[name="notes"]').fill("A short note, without filling in a form.");
  await page.setViewportSize({ width: 390, height: 844 });
  const saveBounds = await page.getByRole("button", { name: "Save problem", exact: true }).boundingBox();
  assert(saveBounds.y >= 0 && saveBounds.y + saveBounds.height <= 844, "Save stays in view on a phone");
  await page.getByRole("button", { name: "Save problem", exact: true }).click();
  assert.deepEqual((await data()).problems.find(p => p.id === 125), { ...simpleBefore, notes: "A short note, without filling in a form." });
  await page.setViewportSize({ width: 1440, height: 1050 });
  await edit(125);
  await page.locator("#problem-details > summary").click();
  await page.locator('[name="started"]').fill(addDays(today(), 1));
  await page.locator("#problem-details > summary").click();
  await page.getByRole("button", { name: "Save problem", exact: true }).click();
  assert(await page.locator("#problem-details").evaluate(el => el.open), "Invalid advanced fields reveal themselves");
  assert.equal((await data()).problems.find(p => p.id === 125).started, simpleBefore.started);
  await page.locator('[name="started"]').fill(simpleBefore.started);
  await page.locator('[name="status"]').selectOption("DONE");
  await page.locator('[name="independence"]').selectOption("Independently Solved");
  await page.locator('[name="understanding"]').selectOption("Mastered");
  await page.getByRole("button", { name: "Save problem", exact: true }).click();
  assert(await page.locator("dialog[open]").isVisible());
  assert.equal((await data()).problems.find(p => p.id === 125).status, "IN PROGRESS");
  for (let i = 0; i < 4; i++) await page.locator(`[name="mastery-${i}"]`).check();
  await page.locator('[name="notes"]').fill('<img src=x onerror="window.injected=true"> notes');
  await page.getByRole("button", { name: "Save problem", exact: true }).click();
  assert.equal(statistics(await data()).mastered, 1, JSON.stringify({
    toast: await page.locator("#toast").innerText(),
    invalid: await page.locator("#problem-form").evaluate(form => [...form.elements].filter(el => el.validity && !el.validity.valid).map(el => [el.name, el.validationMessage]))
  }));
  await edit(125);
  assert.equal(await page.evaluate(() => window.injected), undefined);
  assert.equal(await page.locator("#editor img").count(), 0);
  const masteredBefore = (await data()).problems.find(p => p.id === 125);
  await page.locator('[name="notes"]').fill("Updated without changing any advanced fields.");
  await page.getByRole("button", { name: "Save problem", exact: true }).click();
  assert.deepEqual((await data()).problems.find(p => p.id === 125), { ...masteredBefore, notes: "Updated without changing any advanced fields." });
  await edit(125);
  await page.locator("#problem-details > summary").click();
  await page.getByRole("button", { name: "Log time", exact: true }).click();
  await page.locator('[name="minutes"]').fill("25");
  await page.getByRole("button", { name: "Save time", exact: true }).click();
  assert.equal(statistics(await data()).totalMinutes, 25);

  await edit(125);
  await page.locator("#problem-details > summary").click();
  await page.getByRole("button", { name: "Add to review queue", exact: true }).click();
  await page.locator("#problem-details > summary").click();
  await page.getByRole("button", { name: "Record review", exact: true }).click();
  await page.locator('[name="result"]').selectOption("again");
  await page.locator('[name="note"]').fill("Retry without notes.");
  await page.getByRole("button", { name: "Save review", exact: true }).click();
  let p = (await data()).problems.find(p => p.id === 125);
  assert.equal(p.understanding, "Understood");
  assert.equal(p.reviews.length, 1);
  assert.equal(p.nextReview, addDays(today(), 1));

  await navigate("planner");
  await page.locator("#plan-form [name=problemId]").selectOption("125");
  await page.locator("#plan-form [name=kind]").selectOption("review");
  await page.locator("#plan-form [name=minutes]").fill("15");
  await page.getByRole("button", { name: "Add to plan", exact: true }).click();
  await page.locator("#plan-form [name=problemId]").selectOption("560");
  await page.locator("#plan-form [name=minutes]").fill("45");
  await page.getByRole("button", { name: "Add to plan", exact: true }).click();
  await page.locator('[data-plan-done="0"]').check();
  await page.getByRole("button", { name: "Move unfinished to next day", exact: true }).click();
  assert.equal((await data()).plans[addDays(today(), 1)][0].problemId, 560);
  assert.equal((await data()).plans[today()][0].done, true);

  await navigate("curriculum");
  await page.locator("#search").fill("");
  if (!(await page.locator('details[data-topic="topic-1"]').evaluate(el => el.open)))
    await page.locator('details[data-topic="topic-1"] > summary').click();
  await page.locator('[data-topic="topic-1"] .topic-options > summary').click();
  await page.locator('[data-topic-edit="topic-1"]').click();
  await page.locator('[name="days"]').fill("2");
  await page.locator('[name="start"]').fill(today());
  await page.getByRole("button", { name: "Save topic", exact: true }).click();
  await page.locator('[data-topic="topic-1"] .topic-options > summary').click();
  await page.locator('[data-move-topic="topic-1"][data-direction="1"]').click();
  assert.equal((await data()).topics[1].id, "topic-1");
  assert.equal((await data()).topics[1].days, 2);

  await page.getByRole("button", { name: "+ Add problem", exact: true }).click();
  await page.locator('[name="id"]').fill("9999");
  await page.locator('[name="title"]').fill("Temporary test problem");
  await page.locator('[name="url"]').fill("https://leetcode.com/problems/test-problem/");
  await page.getByRole("button", { name: "Save problem", exact: true }).click();
  assert.equal((await data()).problems.length, 101);
  await edit(9999);
  await page.locator("#problem-details > summary").click();
  await page.getByRole("button", { name: "Delete problem", exact: true }).click();
  assert.equal((await data()).problems.length, 100);

  await navigate("data");
  await page.locator('[name="intervals"]').fill("2, 5, 10, 20, 40");
  await page.getByRole("button", { name: "Save settings", exact: true }).click();
  assert.deepEqual((await data()).settings.intervals, [2, 5, 10, 20, 40]);
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Export JSON", exact: true }).click()
  ]);
  const saved = JSON.parse(await readFile(await download.path(), "utf8"));
  assert.deepEqual(saved, await data());
  const beforeInvalid = await data();
  await page.locator("#import-file").setInputFiles({ name: "bad.json", mimeType: "application/json", buffer: Buffer.from('{"version":1}') });
  await page.getByText(/Import failed:/).waitFor();
  assert.deepEqual(await data(), beforeInvalid);
  await page.locator("#import-file").setInputFiles({ name: "good.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(fixture)) });
  await page.getByText("Backup imported. Other devices are unchanged.").waitFor();
  assert.deepEqual(await data(), fixture);
  await navigate("overview");
  await page.reload();
  await page.getByRole("heading", { name: "Your practice" }).waitFor();
  assert.deepEqual(await data(), fixture);
  validateState(await data());
  for (const width of [1024, 768, 390]) {
    await page.setViewportSize({ width, height: 1024 });
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `Horizontal page overflow at ${width}px`);
  }
  if (process.env.TRACKER_SCREENSHOT) {
    await page.setViewportSize({ width: 1440, height: 1050 });
    await page.screenshot({ path: process.env.TRACKER_SCREENSHOT, fullPage: true });
  }
  const clean = await browser.newContext();
  const anonymous = await clean.newPage();
  await anonymous.goto(base);
  await anonymous.getByRole("heading", { name: "Your practice" }).waitFor();
  assert(await anonymous.getByText("0 of 100 problems", { exact: true }).isVisible());
  await anonymous.evaluate(() => localStorage.setItem("interview-atlas-v1", "{broken"));
  await anonymous.reload();
  await anonymous.getByText(/Stored data could not be loaded safely/).waitFor();
  assert.equal(await anonymous.evaluate(() => localStorage.getItem("interview-atlas-v1")), "{broken");
  await anonymous.locator('nav [data-view="data"]').click();
  assert(await anonymous.getByRole("button", { name: "Download damaged stored data" }).isVisible());

  // A stale tab must not overwrite newer progress from another tab.
  const otherTab = await context.newPage();
  await otherTab.goto(base);
  await otherTab.getByRole("heading", { name: "Your practice" }).waitFor();
  await otherTab.locator("[data-edit]").first().click();
  if (!(await otherTab.getByRole("button", { name: "Start an attempt", exact: true }).isVisible()))
    await otherTab.locator("#problem-details > summary").click();
  await otherTab.getByRole("button", { name: "Start an attempt", exact: true }).click();
  const latest = await data();
  await page.setViewportSize({ width: 1440, height: 1050 });
  await edit(125);
  await page.getByRole("button", { name: "Start an attempt", exact: true }).click();
  await page.getByText("Another tab changed this workspace. Reload before saving.", { exact: true }).waitFor();
  assert.deepEqual(await data(), latest);
  assert(!requests.some(url => key && url.includes(key)));
  assert.deepEqual(errors, []);

  const librarySeed = structuredClone(fixture);
  for (const id of [1, 238, 128]) {
    const problem = librarySeed.problems.find(p => p.id === id);
    problem.status = "REVIEW"; problem.reviewRequired = true; problem.nextReview = null;
  }
  librarySeed.problems.find(p => p.id === 33).status = "DONE";
  librarySeed.documents = [
    { id: "doc-search", title: "Binary Search guide", topicId: "topic-4", source: "Binary Search.md",
      links: [{ problemId: 33, heading: "Rotated array" }],
      markdown: "# Binary Search\n\n## Boundaries\n\nKeep the candidate.\n\n## Rotated array\n\nSearchable reminder.\n\n```cpp\nif (left < right) return mid;\n```\n\n<img src=x onerror=\"window.injected=true\">" },
    { id: "doc-interview", title: "Interview preparation", topicId: null, source: "Interview Preparation.md",
      links: [], markdown: "# Interview\n\n## Questions\n\nMy private preparation." },
    { id: "doc-locked", title: "Palindrome reminder", topicId: "topic-2", source: "Example.md",
      links: [{ problemId: 125, heading: "Solution" }], markdown: "# Palindrome\n\n## Solution\n\nNEVER_SHOW_SOLUTION" },
    { id: "doc-reference-search", title: "Binary Search reference", topicId: "topic-4", kind: "reference",
      source: "Reference.md", links: [], markdown: "# Reference\n\nA brief introduction.\n\n## Quick revision\n\nKeep an invariant.\n\n## Syntax\n\n```cpp\nint mid = left + (right - left) / 2;\n```\n\n## Recall\n\nWhy does it shrink?\n\n<details>\n<summary>Answer</summary>\n\nRECALL_ANSWER\n</details>" },
    { id: "doc-archive", title: "Original detailed guide", topicId: "topic-4", kind: "archive",
      source: "Original.md", links: [], markdown: "# Original\n\n## Earlier work\n\nARCHIVE_SEARCH_TERM" }
  ];
  const notesContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await notesContext.addInitScript(seed => {
    if (!localStorage.getItem("interview-atlas-v1")) localStorage.setItem("interview-atlas-v1", JSON.stringify(seed));
  }, librarySeed);
  const notebook = await notesContext.newPage();
  notebook.on("pageerror", error => errors.push(error.message));
  await notebook.goto(base);
  const assertReviewLayout = async () => {
    for (const row of await notebook.locator(".review-row").all()) {
      const title = await row.locator(".review-info").boundingBox();
      const action = await row.locator(".review-action").boundingBox();
      const control = row.locator(".review-action");
      assert(title.x + title.width <= action.x + 1, "Title and review button must not overlap");
      assert(action.x + action.width <= (await notebook.viewportSize()).width, "Review button stays on screen");
      assert(await control.evaluate(el => el.scrollWidth <= el.clientWidth + 1), "Review label is not clipped");
      assert(await control.evaluate(el => el.clientHeight < 60), "Review button stays on one line");
    }
    assert(await notebook.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  };
  for (const width of [320, 390, 768]) {
    await notebook.setViewportSize({ width, height: 844 });
    await notebook.locator('nav [data-view="overview"]').click(); await assertReviewLayout();
    await notebook.locator('nav [data-view="reviews"]').click(); await assertReviewLayout();
  }
  await notebook.locator('nav [data-view="curriculum"]').click();
  await notebook.locator("#search").fill("33");
  await notebook.locator('[data-edit="33"]').first().click();
  assert(await notebook.locator('.linked-notes a[href="#notes/doc-reference-search"]').isVisible());
  await notebook.locator('.linked-notes a[href^="#notes/doc-search/"]').click();
  await notebook.locator("#note-start").waitFor();
  assert.equal(new URL(notebook.url()).hash, "#notes/doc-search/section-rotated-array");
  assert.equal(await notebook.evaluate(() => document.activeElement.id), "section-rotated-array");
  assert(await notebook.locator("#section-rotated-array").evaluate(el => el.closest("details").open));
  assert.equal(await notebook.locator("#note-start img, #note-start script").count(), 0);
  assert.equal(await notebook.evaluate(() => window.injected), undefined);
  await notebook.reload();
  await notebook.locator("#section-rotated-array").waitFor();
  assert.equal(await notebook.evaluate(() => document.activeElement.id), "section-rotated-array");
  const [markdownDownload] = await Promise.all([
    notebook.waitForEvent("download"), notebook.getByRole("button", { name: "Download Markdown", exact: true }).click()
  ]);
  assert.equal(await readFile(await markdownDownload.path(), "utf8"), librarySeed.documents[0].markdown);
  await notebook.locator(".note-contents > summary").click();
  await notebook.locator('.note-contents a[href$="section-boundaries"]').click();
  await notebook.waitForFunction(() => document.activeElement.id === "section-boundaries");
  await notebook.getByRole("button", { name: "Back to library", exact: true }).click();
  assert.equal(await notebook.locator('a[href="#notes/doc-archive"]').isVisible(), false);
  await notebook.locator("#notes-search").fill("ARCHIVE_SEARCH_TERM");
  assert(await notebook.locator('a[href="#notes/doc-archive"]').isVisible(), "Search reveals archived matches");
  await notebook.locator("#notes-search").fill("");
  await notebook.locator('a.note-card[href="#notes/doc-reference-search"]').click();
  await notebook.getByText("A brief introduction.", { exact: true }).waitFor();
  assert.equal(await notebook.locator(".note-section[open]").count(), 1);
  assert.equal(await notebook.locator(".note-section pre").isVisible(), false);
  await notebook.locator(".note-section > summary").filter({ hasText: "Recall" }).click();
  assert.equal(await notebook.getByText("RECALL_ANSWER", { exact: true }).isVisible(), false);
  await notebook.locator(".note-check > summary").click();
  assert(await notebook.getByText("RECALL_ANSWER", { exact: true }).isVisible());
  await notebook.locator(".note-section > summary").filter({ hasText: "Syntax" }).click();
  for (const width of [320, 390, 768]) {
    await notebook.setViewportSize({ width, height: 844 });
    assert(await notebook.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `Notes overflow at ${width}px`);
  }
  await notebook.getByRole("button", { name: "Back to library", exact: true }).click();
  await notebook.locator("#notes-search").fill("Searchable reminder");
  assert.equal(await notebook.locator(".note-card").count(), 1);
  await notebook.locator("#notes-search").fill("");
  await notebook.locator('a.note-card[href="#notes/doc-locked"]').click();
  assert.equal(await notebook.locator("#note-start").count(), 0);
  assert(!(await notebook.locator("#content").innerText()).includes("NEVER_SHOW_SOLUTION"));
  await notebook.getByRole("button", { name: "Back to library", exact: true }).click();
  await notebook.locator('a.note-card[href="#notes/doc-interview"]').click();
  await notebook.getByText("My private preparation.", { exact: true }).waitFor();
  assert(await notebook.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  await notebook.locator('nav [data-view="data"]').click();
  notebook.once("dialog", dialog => dialog.accept());
  await notebook.locator("#import-file").setInputFiles({ name: "legacy.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(fixture)) });
  await notebook.getByText("Backup imported. Other devices are unchanged.", { exact: true }).waitFor();
  assert.deepEqual(await notebook.evaluate(() => JSON.parse(localStorage.getItem("interview-atlas-v1")).documents), librarySeed.documents);

  // Two isolated browser contexts represent a computer and a phone.
  let cloud = structuredClone(fixture), revision = 1, offline = false, denied = false, writes = 0;
  cloud.problems[0].status = "DONE";
  cloud.problems[0].notes = "Initial cloud progress";
  const firstId = cloud.problems[0].id;
  const connect = async remember => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const diagnostics = [];
    await ctx.route("https://api.github.com/**", async route => {
      const req = route.request();
      const reply = (status, body) => route.fulfill({
        status, contentType: "application/json", headers: { "Access-Control-Allow-Origin": "*" },
        body: JSON.stringify(body)
      });
      if (offline) return reply(503, {});
      if (denied) return reply(401, {});
      assert.equal(req.headers().authorization, "Bearer github_pat_test_only");
      if (!req.url().includes("/contents/")) return reply(200, { private: true });
      if (req.method() === "PUT") {
        const body = req.postDataJSON();
        if (body.sha !== String(revision)) return reply(409, {});
        cloud = validateState(JSON.parse(Buffer.from(body.content, "base64").toString()));
        assert(!JSON.stringify(cloud).includes("github_pat_"));
        writes++; revision++;
        return reply(200, { content: { sha: String(revision) } });
      }
      return reply(200, { sha: String(revision), size: 1000, encoding: "base64",
        content: Buffer.from(JSON.stringify(cloud)).toString("base64") });
    });
    const p = await ctx.newPage();
    p.on("console", message => diagnostics.push(message.text()));
    p.on("requestfailed", request => diagnostics.push(`${request.method()} ${request.url()}: ${request.failure()?.errorText}`));
    p.on("pageerror", error => errors.push(error.message));
    p.on("dialog", dialog => dialog.accept());
    await p.goto(base);
    await p.locator('nav [data-view="data"]').click();
    await p.locator('[name="token"]').fill("github_pat_test_only");
    if (remember) await p.locator('[name="remember"]').check();
    await p.getByRole("button", { name: "Connect sync", exact: true }).click();
    try {
      await p.waitForFunction(() => JSON.parse(localStorage.getItem("interview-atlas-v1"))?.problems[0].notes === "Initial cloud progress");
    } catch (error) {
      throw new Error(JSON.stringify({ sync: await p.locator("#sync-status").innerText(),
        detail: await p.locator("#sync-detail").innerText(),
        toast: await p.locator("#toast").innerText(), errors, diagnostics,
        focus: await p.evaluate(() => document.activeElement.tagName) }), { cause: error });
    }
    assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    assert.equal(await p.evaluate(() => !!localStorage.getItem("interview-atlas-sync-token")), remember);
    return p;
  };
  const desktop = await connect(false), phone = await connect(true);
  assert.equal(writes, 0, "Connecting an empty device must not erase cloud progress");
  const changeNotes = async (p, text) => {
    await p.locator('nav [data-view="curriculum"]').click();
    await p.locator("#search").fill(String(firstId));
    await p.locator(`[data-edit="${firstId}"]`).first().click();
    await p.locator('#editor [name="notes"]').fill(text);
    await p.getByRole("button", { name: "Save problem", exact: true }).click();
  };
  const waitNote = (p, note, timeout = 10000) => p.waitForFunction(
    value => JSON.parse(localStorage.getItem("interview-atlas-v1"))?.problems[0].notes === value, note, { timeout });
  await changeNotes(desktop, "Automatic computer update");
  // Do not press Sync now: exercise the actual polling interval on the phone.
  await waitNote(phone, "Automatic computer update", 45000);
  assert.equal(cloud.problems[0].notes, "Automatic computer update");
  cloud.documents = librarySeed.documents;
  revision++;
  await phone.evaluate(() => window.dispatchEvent(new Event("online")));
  await phone.waitForFunction(count => JSON.parse(localStorage.getItem("interview-atlas-v1")).documents?.length === count, librarySeed.documents.length);
  cloud.companyPrep = emptyPrep();
  const syncedCompany = companyDefaults("Synced company");
  cloud.companyPrep.companies.push(syncedCompany);
  addQuestion(cloud, syncedCompany, { title: "LRU Cache", leetcodeId: 146 });
  revision++;
  await phone.evaluate(() => window.dispatchEvent(new Event("online")));
  await phone.waitForFunction(() => JSON.parse(localStorage.getItem("interview-atlas-v1")).companyPrep?.companies.length === 1);
  await phone.goto(base + `/#companies/${syncedCompany.id}/notes`);
  await phone.getByRole("button", { name: "Edit notes", exact: true }).click();
  await phone.locator("#company-notes [name=notes]").fill("Company note from phone");
  await phone.locator("#company-notes").getByRole("button", { name: "Save", exact: true }).click();
  await phone.locator("#sync-status").filter({ hasText: /^Synced/ }).waitFor();
  await desktop.evaluate(() => window.dispatchEvent(new Event("online")));
  await desktop.waitForFunction(() => JSON.parse(localStorage.getItem("interview-atlas-v1")).companyPrep?.companies[0].notes === "Company note from phone");
  assert.equal(cloud.companyPrep.companies[0].notes, "Company note from phone");
  await phone.reload();
  await phone.locator("#sync-status").filter({ hasText: /^Synced/ }).waitFor();
  assert.equal(await phone.locator("#sync-form").count(), 0);

  offline = true;
  await changeNotes(desktop, "Offline computer update");
  await desktop.locator('nav [data-view="data"]').click();
  await desktop.getByRole("button", { name: "Sync now", exact: true }).click();
  await desktop.locator("#sync-detail").filter({ hasText: /unavailable/ }).waitFor();
  assert.equal(cloud.problems[0].notes, "Automatic computer update");
  await waitNote(desktop, "Offline computer update");
  await changeNotes(phone, "Different offline phone update");
  offline = false;
  await desktop.evaluate(() => window.dispatchEvent(new Event("online")));
  await desktop.locator("#sync-status").filter({ hasText: /^Synced/ }).waitFor();
  assert.equal(cloud.problems[0].notes, "Offline computer update");
  await phone.locator('nav [data-view="data"]').click();
  await phone.evaluate(() => window.dispatchEvent(new Event("online")));
  await phone.locator("#sync-conflict:not([hidden])").waitFor();
  assert(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  assert.equal(cloud.problems[0].notes, "Offline computer update");
  await waitNote(phone, "Different offline phone update");
  const [both] = await Promise.all([
    phone.waitForEvent("download"), phone.getByRole("button", { name: "Download both copies", exact: true }).click()
  ]);
  const copies = JSON.parse(await readFile(await both.path(), "utf8"));
  assert.equal(copies.local.problems[0].notes, "Different offline phone update");
  assert.equal(copies.cloud.problems[0].notes, "Offline computer update");
  await phone.getByRole("button", { name: "Use cloud copy", exact: true }).click();
  await waitNote(phone, "Offline computer update");
  denied = true;
  await phone.getByRole("button", { name: "Sync now", exact: true }).click();
  await phone.locator("#sync-detail").filter({ hasText: /token expired or invalid/ }).waitFor();
  await phone.getByRole("button", { name: "Disconnect this device", exact: true }).click();
  assert.equal(await phone.evaluate(() => localStorage.getItem("interview-atlas-sync-token")), null);
  await waitNote(phone, "Offline computer update");
  assert.deepEqual(errors, []);
  console.log("Browser checks passed: initialization, editing, mastery, reviews, planner, CRUD, backups, mobile layout, automatic two-device sync, reconnect, offline recovery, conflicts, expired tokens, and disconnect.");
} finally {
  await browser.close();
  await new Promise(resolve => server.close(resolve));
}
