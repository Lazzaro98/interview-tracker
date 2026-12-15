import { attempted } from "./model.js";

export const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g,
  c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const slug = text => text.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase()
  .replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "") || "section";
export const noteUrl = (id, section = "") => `#notes/${encodeURIComponent(id)}${section ? "/" + encodeURIComponent(section) : ""}`;
export const noteKind = doc => doc.kind || (doc.id.startsWith("problem-") ? "quick" : "guide");

export function headings(markdown) {
  const seen = new Map(), result = [];
  let fence = false;
  markdown.split(/\r?\n/).forEach((line, index) => {
    if (/^\s*```/.test(line)) { fence = !fence; return; }
    const match = !fence && /^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(line);
    if (!match) return;
    const name = slug(match[2]), count = (seen.get(name) || 0) + 1;
    seen.set(name, count);
    result.push({ level: match[1].length, text: match[2], id: `section-${name}${count > 1 ? "-" + count : ""}`, line: index });
  });
  return result;
}

export function sectionFor(doc, problemId) {
  const title = doc.links.find(link => link.problemId === problemId)?.heading;
  return headings(doc.markdown).find(h => h.text === title)?.id || "";
}
export function canRead(doc, state) {
  return doc.links.every(link => {
    const problem = state.problems.find(p => p.id === link.problemId);
    return !problem || attempted(problem);
  });
}
export function allNotes(state) {
  const companyDocuments = new Set((state.companyPrep?.companies || []).flatMap(c => c.documentIds));
  const quick = state.problems.filter(p => attempted(p) && (p.notes.trim() || p.mistakes.trim())).map(p => ({
    id: `problem-${p.id}`, title: `${p.title} · Quick notes`, topicId: p.topicId, source: "Problem notes",
    links: [{ problemId: p.id, heading: "" }],
    markdown: [p.notes, p.mistakes && `## Mistakes to revisit\n\n${p.mistakes}`,
      p.timeComplexity && `## Time complexity\n\n${p.timeComplexity}`,
      p.spaceComplexity && `## Space complexity\n\n${p.spaceComplexity}`].filter(Boolean).join("\n\n")
  }));
  return [...(state.documents || []).filter(d => !companyDocuments.has(d.id)), ...quick];
}

// Only this small Markdown subset emits HTML. Raw HTML and unsafe URLs stay text.
export function renderMarkdown(markdown, docId, { skipTitle = false, foldSections = false, sectionUrl = noteUrl } = {}) {
  const e = escapeHtml, sections = headings(markdown), byLine = new Map(sections.map(h => [h.line, h]));
  const inline = (text, depth = 0) => {
    if (depth > 8) return e(text);
    const tokens = /`([^`\n]+)`|\[([^\]\n]+)\]\((<[^>\n]+>|[^)\n]+)\)|\*\*([\s\S]+?)\*\*|\*([^*\n]+)\*/g;
    let html = "", from = 0;
    for (const match of text.matchAll(tokens)) {
      html += e(text.slice(from, match.index));
      if (match[1] !== undefined) html += `<code>${e(match[1])}</code>`;
      else if (match[2] !== undefined) {
        const url = match[3].replace(/^<|>$/g, "").trim(), label = inline(match[2], depth + 1);
        const target = url.startsWith("#") && sections.find(h => h.id.slice(8) === url.slice(1));
        if (target) html += `<a href="${e(sectionUrl(docId, target.id))}">${label}</a>`;
        else if (/^https?:\/\/[^\s]+$/i.test(url)) html += `<a href="${e(url)}" target="_blank" rel="noopener noreferrer">${label}</a>`;
        else html += `<span class="local-reference">${label}</span>`;
      } else if (match[4] !== undefined) html += `<strong>${inline(match[4], depth + 1)}</strong>`;
      else html += `<em>${inline(match[5], depth + 1)}</em>`;
      from = match.index + match[0].length;
    }
    return html + e(text.slice(from));
  };
  const cells = line => {
    const result = []; let value = "", code = false;
    for (const char of line.trim().replace(/^\||\|$/g, "")) {
      if (char === "`") code = !code;
      if (char === "|" && !code) { result.push(value.trim()); value = ""; } else value += char;
    }
    return [...result, value.trim()];
  };
  const lines = markdown.replace(/\r\n/g, "\n").split("\n"), out = [];
  const block = line => /^(#{1,6}\s|```|\s*[-*+]\s|\s*\d+\.\s|>|<details>$|<\/details>$|<summary>|---+$)/.test(line);
  let i = 0, details = 0, sectionCount = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    if (/^\s*```/.test(line)) {
      const code = []; i++;
      while (i < lines.length && !/^\s*```/.test(lines[i])) code.push(lines[i++]);
      out.push(`<pre tabindex="0"><code>${e(code.join("\n"))}</code></pre>`); i++; continue;
    }
    if (byLine.has(i)) {
      const h = byLine.get(i), level = Math.max(2, h.level);
      if (foldSections && h.level === 2 && !details) {
        if (sectionCount) out.push("</div></details>");
        out.push(`<details class="note-section"${sectionCount++ === 0 ? " open" : ""}><summary><h2 id="${e(h.id)}" tabindex="-1">${inline(h.text)}</h2></summary><div class="note-section-body">`);
        i++; continue;
      }
      out.push(skipTitle && h.level === 1 && h === sections[0]
        ? `<span id="${e(h.id)}"></span>`
        : `<h${level} id="${e(h.id)}" tabindex="-1">${inline(h.text)}</h${level}>`);
      i++; continue;
    }
    if (line.trim() === "<details>") { out.push('<details class="note-check">'); details++; i++; continue; }
    if (line.trim() === "</details>" && details) { out.push("</details>"); details--; i++; continue; }
    const summary = /^<summary>(.*)<\/summary>$/.exec(line.trim());
    if (summary && details) { out.push(`<summary>${inline(summary[1])}</summary>`); i++; continue; }
    if (/^\s*-{3,}\s*$/.test(line)) { out.push("<hr>"); i++; continue; }
    if (i + 1 < lines.length && line.includes("|") && /^\s*\|?[\s:|-]+\|?\s*$/.test(lines[i + 1]) && lines[i + 1].includes("---")) {
      const header = cells(line); i += 2;
      const rows = [];
      while (i < lines.length && lines[i].trim() && lines[i].includes("|"))
        rows.push(`<tr>${cells(lines[i++]).map(c => `<td>${inline(c)}</td>`).join("")}</tr>`);
      out.push(`<div class="table-scroll" tabindex="0"><table><thead><tr>${header.map(c => `<th>${inline(c)}</th>`).join("")}</tr></thead><tbody>${rows.join("")}</tbody></table></div>`);
      continue;
    }
    const list = /^\s*([-*+]|\d+\.)\s+(.+)$/.exec(line);
    if (list) {
      const ordered = /^\d/.test(list[1]), items = [];
      while (i < lines.length) {
        const item = /^\s*([-*+]|\d+\.)\s+(.+)$/.exec(lines[i]);
        if (!item || /^\d/.test(item[1]) !== ordered) break;
        let text = item[2]; i++;
        while (i < lines.length && lines[i].trim() && !block(lines[i])) text += "\n" + lines[i++].trim();
        const check = /^\[([ xX])\]\s+/.exec(text);
        items.push(`<li>${check ? `<input type="checkbox" disabled${check[1] !== " " ? " checked" : ""} aria-label="Checklist item"> ` : ""}${inline(check ? text.slice(check[0].length) : text)}</li>`);
      }
      const tag = ordered ? "ol" : "ul"; out.push(`<${tag}>${items.join("")}</${tag}>`); continue;
    }
    if (/^>/.test(line)) {
      const quote = [];
      while (i < lines.length && /^>/.test(lines[i])) quote.push(lines[i++].replace(/^>\s?/, ""));
      out.push(`<blockquote>${inline(quote.join("\n"))}</blockquote>`); continue;
    }
    const paragraph = [line]; i++;
    while (i < lines.length && lines[i].trim() && !block(lines[i])
      && !(i + 1 < lines.length && lines[i].includes("|") && /^[\s:|-]+$/.test(lines[i + 1])))
      paragraph.push(lines[i++]);
    out.push(`<p>${inline(paragraph.join("\n"))}</p>`);
  }
  while (details-- > 0) out.push("</details>");
  if (sectionCount) out.push("</div></details>");
  return out.join("\n");
}
