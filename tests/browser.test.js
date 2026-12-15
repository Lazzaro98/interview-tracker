import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { join, extname } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { freshState } from "../site/curriculum.js";
import { statistics, today, addDays, validateState } from "../site/model.js";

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
  await page.getByRole("heading", { name: "Your next chapter." }).waitFor();
  if (key) {
    assert.deepEqual(await data(), fixture);
    assert.equal(new URL(page.url()).hash, "");
    assert(!requests.some(url => url.includes(key)));
  }
  const stats = statistics(fixture);
  assert(await page.getByText(`${stats.done} of 100 problems · DONE + REVIEW`, { exact: true }).isVisible());
  assert(await page.getByText("0 mastered · separate from completion", { exact: true }).isVisible());

  // Unattempted patterns stay hidden; an explicit attempt unlocks them.
  await edit(125);
  assert.equal(await page.locator("#editor [name=pattern]").count(), 0);
  assert(!(await page.locator("#editor").innerText()).includes("Opposite Direction Pointers"));
  await page.getByRole("button", { name: "Start an attempt", exact: true }).click();
  assert.equal(await page.locator("#editor [name=pattern]").inputValue(), "Opposite Direction Pointers");
  assert.equal((await data()).problems.find(p => p.id === 125).attempts, 1);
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
  await page.getByRole("button", { name: "Log time", exact: true }).click();
  await page.locator('[name="minutes"]').fill("25");
  await page.getByRole("button", { name: "Save time", exact: true }).click();
  assert.equal(statistics(await data()).totalMinutes, 25);

  await edit(125);
  await page.getByRole("button", { name: "Add to review queue", exact: true }).click();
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
  await page.locator('details[data-topic="topic-1"] > summary').click();
  if (!(await page.locator('[data-topic-edit="topic-1"]').isVisible()))
    await page.locator('details[data-topic="topic-1"] > summary').click();
  await page.locator('[data-topic-edit="topic-1"]').click();
  await page.locator('[name="days"]').fill("2");
  await page.locator('[name="start"]').fill(today());
  await page.getByRole("button", { name: "Save topic", exact: true }).click();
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
  await page.reload();
  await page.getByRole("heading", { name: "Your next chapter." }).waitFor();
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
  await anonymous.getByRole("heading", { name: "Your next chapter." }).waitFor();
  assert(await anonymous.getByText("0 of 100 problems · DONE + REVIEW", { exact: true }).isVisible());
  await anonymous.evaluate(() => localStorage.setItem("interview-atlas-v1", "{broken"));
  await anonymous.reload();
  await anonymous.getByText(/Stored data could not be loaded safely/).waitFor();
  assert.equal(await anonymous.evaluate(() => localStorage.getItem("interview-atlas-v1")), "{broken");
  await anonymous.locator('nav [data-view="data"]').click();
  assert(await anonymous.getByRole("button", { name: "Download damaged stored data" }).isVisible());

  // A stale tab must not overwrite newer progress from another tab.
  const otherTab = await context.newPage();
  await otherTab.goto(base);
  await otherTab.getByRole("heading", { name: "Your next chapter." }).waitFor();
  await otherTab.locator("[data-edit]").first().click();
  await otherTab.getByRole("button", { name: "Start an attempt", exact: true }).click();
  const latest = await data();
  await page.setViewportSize({ width: 1440, height: 1050 });
  await edit(125);
  await page.getByRole("button", { name: "Start an attempt", exact: true }).click();
  await page.getByText("Another tab changed this workspace. Reload before saving.", { exact: true }).waitFor();
  assert.deepEqual(await data(), latest);
  assert(!requests.some(url => key && url.includes(key)));
  assert.deepEqual(errors, []);
  console.log("Browser checks passed: private initialization, no hint leakage, editing, mastery, reviews, planner, topic order, CRUD, JSON transfer, persistence, and tablet/mobile layout.");
} finally {
  await browser.close();
  await new Promise(resolve => server.close(resolve));
}
