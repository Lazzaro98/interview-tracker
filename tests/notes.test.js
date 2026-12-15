import test from "node:test";
import assert from "node:assert/strict";
import { freshState } from "../site/curriculum.js";
import { validateState } from "../site/model.js";
import { mergeStates } from "../site/sync.js";
import { headings, renderMarkdown, sectionFor, canRead, allNotes } from "../site/notes.js";

const document = () => ({ id: "doc-example", title: "Search notes", topicId: "topic-4", source: "Binary Search.md",
  markdown: "# Search\n\n## Boundaries\n\nKeep the candidate.\n\n## Boundaries\n\nA second example.",
  links: [{ problemId: 704, heading: "Boundaries" }] });

test("headings have stable unique deep links and ignore fenced code", () => {
  const doc = document();
  doc.markdown += "\n```cpp\n## Not a heading\n```";
  assert.deepEqual(headings(doc.markdown).map(h => h.id), ["section-search", "section-boundaries", "section-boundaries-2"]);
  assert.equal(sectionFor(doc, 704), "section-boundaries");
});
test("Markdown keeps code, tables, quotes, checklists, and self-check details", () => {
  const html = renderMarkdown("# Notes\n\n## C++\n\n```cpp\nif (a < b) return x;\n```\n\n| Type | Value |\n| --- | --- |\n| `int*` | **pointer** |\n\n> My explanation\n\n- [ ] Try again\n\n<details>\n<summary>Check yourself</summary>\n\nAnswer\n</details>", "doc-example");
  assert(html.includes("if (a &lt; b) return x;"));
  assert(html.includes("<strong>pointer</strong>"));
  assert(html.includes("<table>"));
  assert(html.includes("<blockquote>My explanation</blockquote>"));
  assert(html.includes('type="checkbox" disabled'));
  assert(html.includes("<summary>Check yourself</summary>"));
});
test("raw HTML and unsafe links cannot execute; local code references are not broken web links", () => {
  const html = renderMarkdown('<img src=x onerror=alert(1)>\n\n[bad](javascript:alert(1)) [file](<Binary Search.cpp>) [good](https://leetcode.com/problems/binary-search/)\n\n<script>alert(1)</script>', "doc-example");
  assert(!html.includes("<img"));
  assert(!html.includes("<script"));
  assert(!html.includes('href="javascript:'));
  assert(!html.includes('href="Binary Search.cpp"'));
  assert(html.includes('href="https://leetcode.com/problems/binary-search/"'));
  assert(html.includes('rel="noopener noreferrer"'));
});
test("notes import is backward-compatible, validates references, and survives progress merging", () => {
  const base = freshState(), local = structuredClone(base), remote = structuredClone(base);
  remote.documents = [document()];
  local.problems[0].status = "DONE";
  const merged = mergeStates(base, local, remote);
  assert.deepEqual(merged.documents, remote.documents);
  assert.equal(merged.problems[0].status, "DONE");
  assert.deepEqual(validateState(base), base);
  remote.documents.push(document());
  assert.throws(() => validateState(remote), /document ID/);
});
test("unattempted solutions stay locked and personal quick notes are collected without changing progress", () => {
  const state = freshState(), doc = document();
  state.documents = [doc];
  const problem = state.problems.find(p => p.id === 704);
  problem.notes = "Private reminder";
  assert.equal(canRead(doc, state), false);
  assert.equal(allNotes(state).length, 1);
  problem.status = "IN PROGRESS";
  assert.equal(canRead(doc, state), true);
  assert.equal(allNotes(state).length, 2);
  assert.equal(allNotes(state)[1].markdown, "Private reminder");
  assert.equal(problem.status, "IN PROGRESS");
});
