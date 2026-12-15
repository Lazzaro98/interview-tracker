import test from "node:test";
import assert from "node:assert/strict";
import { freshState } from "../site/curriculum.js";
import { validateState } from "../site/model.js";
import { mergeStates } from "../site/sync.js";
import { headings, renderMarkdown, sectionFor, canRead, allNotes, noteKind } from "../site/notes.js";
import { statementFor, descriptionFor } from "../site/statements.js";

test("practice descriptions cover the plan without overwriting personal descriptions or exposing LC 560's solution", () => {
  for (const p of freshState().problems) assert(statementFor(p.id), `Missing description for ${p.id}`);
  const p = freshState().problems[0];
  p.description = "My edited statement";
  assert.deepEqual(descriptionFor(p), { text: p.description, example: null, custom: true });
  assert.equal(descriptionFor({ id: 999999 }).text, "");
  assert(!/prefix|hash|map|sliding|frequency|```/i.test(statementFor(560)));
});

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
test("revision sections fold without changing deep links or revealing self-check answers", () => {
  const markdown = "# Notes\n\nShort summary.\n\n## Idea\n\nRemember this.\n\n## Code\n\n```cpp\n## Not a section\n```\n\n## Recall\n\nQuestion?\n\n<details>\n<summary>Answer</summary>\n\nHidden answer.\n</details>";
  const html = renderMarkdown(markdown, "doc-example", { skipTitle: true, foldSections: true });
  assert.equal((html.match(/class="note-section"/g) || []).length, 3);
  assert.equal((html.match(/class="note-section" open/g) || []).length, 1);
  assert(html.includes('id="section-code"'));
  assert(html.includes('<details class="note-check">'));
  assert(html.includes("## Not a section"));
  assert.equal((html.match(/<details\b/g) || []).length, (html.match(/<\/details>/g) || []).length);
  assert(html.indexOf("Short summary.") < html.indexOf('class="note-section"'));
});
test("document kinds are optional for legacy backups and survive library merges", () => {
  const base = freshState(), local = structuredClone(base), remote = structuredClone(base);
  remote.documents = [{ ...document(), kind: "reference", links: [] }];
  assert.equal(noteKind(document()), "guide");
  assert.equal(noteKind({ id: "problem-1" }), "quick");
  assert.equal(noteKind(remote.documents[0]), "reference");
  assert(canRead(remote.documents[0], base));
  const merged = mergeStates(base, local, remote);
  assert.equal(validateState(merged).documents[0].kind, "reference");
  remote.documents[0].kind = "<script>";
  assert.throws(() => validateState(remote), /document kind/);
});
