import { readFile } from "node:fs/promises";
import { resolve, join } from "node:path";
import { execFileSync } from "node:child_process";
import { validateState } from "../site/model.js";
import { headings } from "../site/notes.js";

const sources = [
  ...[
    ["arrays", "Arrays & Hashing", "topic-1", "Arrays and Hashing", "Arrays and Hashing Reference.md"],
    ["stack", "Stack & Queue", "topic-6", "Stack", "Stack and Queue Reference.md"],
    ["binary", "Binary Search", "topic-4", "Binary Search", "Binary Search Reference.md"],
    ["window", "Sliding Window", "topic-3", "Sliding Window", "Sliding Window Reference.md"],
    ["lists", "Linked Lists", "topic-5", "Linked List", "Linked Lists Reference.md"]
  ].map(([id, title, topicId, folder, file]) => ({
    id: `doc-reference-${id}`, title, topicId, folder, file, kind: "reference", links: []
  })),
  ...[
    [217, "Contains Duplicate", "Contains Duplicate Notes.md", "Moj pristup i zamke"],
    [242, "Valid Anagram", "Valid Anagram Notes.md", "Moj pristup i vazne razlike"],
    [1, "Two Sum", "Two Sum Notes.md", "Moj pristup i greska sa indeksima"],
    [49, "Group Anagrams", "Group Anagrams Revision.md", "Moj pristup i zamke"],
    [238, "Product of Array Except Self", "Product Except Self Notes.md", "Moj proces i zasto je bitan"],
    [128, "Longest Consecutive Sequence", "Longest Consecutive Notes.md", "Amortized analysis — objasni zbir, ne izgled petlji"],
    [560, "Subarray Sum Equals K", "Subarray Sum Notes.md", "Moj pristup: prefix sume i indeksi"]
  ].map(([problemId, title, file, heading]) => ({
    id: `doc-problem-${problemId}`, title, topicId: "topic-1", folder: "Arrays and Hashing", file,
    kind: "problem", links: [{ problemId, heading }]
  })),
  ...[
    [125, "Valid Palindrome", "Valid Palindrome Notes.md", "Pristup 1: in-place compaction"],
    [15, "3Sum", "3Sum Notes.md", "Moj put do resenja"],
    [11, "Container With Most Water", "Container With Most Water Notes.md", "Moj put do resenja"],
    [42, "Trapping Rain Water", "Trapping Rain Water Notes.md", "Moj put do resenja"]
  ].map(([problemId, title, file, heading]) => ({
    id: `doc-problem-${problemId}`, title, topicId: "topic-2", folder: "Two Pointers", file,
    kind: "problem", links: [{ problemId, heading }]
  })),
  ...[
    [121, "Best Time to Buy and Sell Stock", "Best Time to Buy and Sell Stock Notes.md", "Moj pristup"],
    [643, "Maximum Average Subarray I", "Maximum Average Subarray I Notes.md", "Moj pristup"],
    [209, "Minimum Size Subarray Sum", "Minimum Size Subarray Sum Notes.md", "Moj pristup"],
    [1004, "Max Consecutive Ones III", "Max Consecutive Ones III Notes.md", "Moj pristup"],
    [567, "Permutation in String", "Permutation in String Notes.md", "Moj pristup — dve frekvencijske mape"],
    [424, "Longest Repeating Character Replacement", "Longest Repeating Character Replacement Notes.md", "Moj pristup"]
  ].map(([problemId, title, file, heading]) => ({
    id: `doc-problem-${problemId}`, title, topicId: "topic-3", folder: "Sliding Window", file,
    kind: "problem", links: [{ problemId, heading }]
  })),
  ...[
    [20, "Valid Parentheses", "Valid Parentheses Notes.md", "Moj pristup i invarijanta"],
    [155, "Min Stack", "Min Stack Notes.md", "Moja ideja i implementacione greske"]
  ].map(([problemId, title, file, heading]) => ({
    id: `doc-problem-${problemId}`, title, topicId: "topic-6", folder: "Stack", file,
    kind: "problem", links: [{ problemId, heading }]
  })),
  { id: "doc-group-anagrams", title: "Group Anagrams · Original detailed guide", topicId: "topic-1", kind: "archive",
    folder: "Arrays and Hashing", file: "Group Anagrams.md",
    links: [{ problemId: 49, heading: "Zadatak i glavna ideja" }] },
  { id: "doc-binary-search", title: "Binary Search — boundaries, mistakes & patterns", topicId: "topic-4", kind: "archive",
    folder: "Binary Search", file: "Binary Search.md",
    links: [
      { problemId: 704, heading: "1. Kako samostalno biram granice" },
      { problemId: 35, heading: "2. Search Insert: cetiri elementa, pet odgovora" },
      { problemId: 34, heading: "5. LC 34: moja simetrija Find First / Find Last" },
      { problemId: 153, heading: "7. LC 153: prelom sam uspeo da izvedem na papiru" },
      { problemId: 33, heading: "9. LC 33 u jednom prolazu: gde mi se ideja raspadala u kodu" }
    ] },
  { id: "doc-sliding-window", title: "Longest Substring Without Repeating Characters", topicId: "topic-3", kind: "problem",
    folder: "Sliding Window", file: "Longest Substring Without Repeating Characters.md",
    links: [{ problemId: 3, heading: "Moje resenje: klizni prozor + frekvencije" }] },
  { id: "doc-reverse-list", title: "Reverse Linked List", topicId: "topic-5", kind: "problem",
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
