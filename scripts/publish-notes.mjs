import { readFile } from "node:fs/promises";
import { resolve, join } from "node:path";
import { execFileSync } from "node:child_process";
import { validateState } from "../site/model.js";
import { headings } from "../site/notes.js";

const sources = [
  { id: "doc-group-anagrams", title: "Group Anagrams", topicId: "topic-1",
    folder: "Arrays and Hashing", file: "Group Anagrams.md",
    links: [{ problemId: 49, heading: "Zadatak i glavna ideja" }] },
  { id: "doc-binary-search", title: "Binary Search — boundaries, mistakes & patterns", topicId: "topic-4",
    folder: "Binary Search", file: "Binary Search.md",
    links: [
      { problemId: 704, heading: "1. Kako samostalno biram granice" },
      { problemId: 35, heading: "2. Search Insert: cetiri elementa, pet odgovora" },
      { problemId: 34, heading: "5. LC 34: moja simetrija Find First / Find Last" },
      { problemId: 153, heading: "7. LC 153: prelom sam uspeo da izvedem na papiru" },
      { problemId: 33, heading: "9. LC 33 u jednom prolazu: gde mi se ideja raspadala u kodu" }
    ] },
  { id: "doc-sliding-window", title: "Longest Substring Without Repeating Characters", topicId: "topic-3",
    folder: "Sliding Window", file: "Longest Substring Without Repeating Characters.md",
    links: [{ problemId: 3, heading: "Moje resenje: klizni prozor + frekvencije" }] },
  { id: "doc-reverse-list", title: "Reverse Linked List", topicId: "topic-5",
    folder: "Linked List", file: "Reverse Linked List.md",
    links: [{ problemId: 206, heading: "Moje resenje" }] },
  { id: "doc-interview-preparation", title: "Interview preparation", topicId: null,
    folder: "Interview Preparation", file: "Interview Preparation.md", links: [] }
];
const sourceIndex = process.argv.indexOf("--source");
const root = sourceIndex >= 0 ? resolve(process.argv[sourceIndex + 1]) : resolve("..");
const documents = await Promise.all(sources.map(async ({ folder, file, ...meta }) => {
  const markdown = await readFile(join(root, folder, file), "utf8");
  const sections = headings(markdown);
  for (const link of meta.links) {
    if (!sections.some(h => h.text === link.heading)) throw new Error(`Missing section for problem ${link.problemId} in ${file}`);
  }
  return { ...meta, source: `${folder}\\${file}`, markdown };
}));
const api = "repos/Lazzaro98/interview-tracker-data";
const gh = (args, input) => execFileSync("gh", args, { encoding: "utf8", input, stdio: ["pipe", "pipe", "pipe"] });
if (process.argv.includes("--dry-run")) {
  console.log(`Verified ${documents.length} Markdown files and ${documents.reduce((sum, d) => sum + d.links.length, 0)} problem-to-section links.`);
} else {
  const repo = JSON.parse(gh(["api", api]));
  if (!repo.private) throw new Error("Personal notes must only be uploaded to the private data repository.");
  const file = JSON.parse(gh(["api", `${api}/contents/progress.json?ref=main`]));
  const previous = JSON.parse(Buffer.from(file.content, "base64").toString("utf8"));
  const state = validateState(previous);
  const replaced = new Set(documents.map(d => d.id));
  state.documents = [...documents, ...(state.documents || []).filter(d => !replaced.has(d.id))];
  validateState(state);
  const content = JSON.stringify(state);
  if (Buffer.byteLength(content, "utf8") > 900000) throw new Error("Notes exceed the sync file size limit.");
  if (JSON.stringify(previous) === content) {
    console.log("The cloud library is already up to date.");
  } else {
    gh(["api", "--method", "PUT", `${api}/contents/progress.json`, "--input", "-", "--silent"], JSON.stringify({
      message: "Update study notes library", branch: "main", sha: file.sha,
      content: Buffer.from(content, "utf8").toString("base64")
    }));
    const saved = JSON.parse(gh(["api", `${api}/contents/progress.json?ref=main`]));
    const restored = validateState(JSON.parse(Buffer.from(saved.content, "base64").toString("utf8")));
    if (!documents.every(doc => restored.documents.some(d => JSON.stringify(d) === JSON.stringify(doc))))
      throw new Error("Cloud library verification failed.");
    console.log(`Published ${documents.length} complete notes with ${documents.reduce((sum, d) => sum + d.links.length, 0)} exact section links. Existing progress was preserved.`);
  }
}
