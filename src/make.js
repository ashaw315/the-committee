// Day 6: the artist builds the work as web pages, inside the season's folder, under the standing rules.
import fs from "node:fs";
import path from "node:path";
import { prompt, track, textOf } from "./lib/claude.js";

const TOOLS = [
  { name: "write_page", description: "Write one file of the work, relative to the season folder (e.g. index.html, desktop.html, style.css). Overwrites your own earlier draft of that file.", input_schema: { type: "object", properties: { path: { type: "string" }, content: { type: "string" } }, required: ["path", "content"] } },
  { name: "done_building", description: "Finish. Describe the form you chose and why, in one paragraph, and give the work a title.", input_schema: { type: "object", properties: { title: { type: "string" }, description: { type: "string" } }, required: ["title", "description"] } }
];

// The ceiling, checked by code: whatever the artist writes, these hold or the page is refused.
export function checkPage(rel, content) {
  const problems = [];
  if (!/^[a-z0-9][a-z0-9\-_/]*\.(html|css|js)$/i.test(rel) || rel.includes("..")) problems.push("path must be a plain .html, .css or .js file inside the season folder");
  if (rel === "roll.html" || rel === "data.js") problems.push(`${rel} is written by the registrar`);
  if (content.length > 400_000) problems.push("file over 400 KB");
  if (rel.endsWith(".html")) {
    if (!content.includes("../../kit/kit.js")) problems.push('load the kit: <script src="../../kit/kit.js"></script>');
    if (!/KIT\.legend\(/.test(content)) problems.push("call KIT.legend() so the four marks show in this frame");
    const ext = [...content.matchAll(/\b(?:src|href)\s*=\s*["'](https?:)?\/\/([^/"']+)/gi)].map(m => m[2]).filter(h => !/^fonts\.(googleapis|gstatic)\.com$/.test(h));
    const scriptExt = [...content.matchAll(/<script[^>]+src\s*=\s*["']https?:\/\/([^/"']+)/gi)].map(m => m[1]).filter(h => !/^fonts\./.test(h));
    if (scriptExt.length) problems.push("no external scripts: " + scriptExt.join(", "));
    if (/\bfetch\s*\(\s*["']https?:/i.test(content)) problems.push("no fetch() to other sites");
    void ext; // links out to sources are allowed and expected; only scripts and fetches are refused
  }
  return problems;
}

export async function make({ client, root, cfg, state, roll, statementDoc, outDir, log = () => {} }) {
  fs.mkdirSync(outDir, { recursive: true });
  const system = prompt(root, "shared", "maker");
  const p = roll.presentation;
  const brief = [
    `SEASON ${state.season}. Chaos dial ${p.chaos_dial} (rules 3, 6 and 8 multiply with it).`,
    `PRESENTATION DRAW: primary "${p.primary.name}" (${p.primary.how}); interruptions "${p.interrupts[0].name}" (${p.interrupts[0].how}) and "${p.interrupts[1].name}" (${p.interrupts[1].how}).${p.rerolls.length ? " Rerolls: " + p.rerolls.join("; ") : ""}`,
    `STARTING POINT: ${roll.item.title} (${roll.item.url}); raw fields: ${JSON.stringify(roll.item.raw).slice(0, 800)}`,
    `FIRST NOTICE: ${state.first_notice}\nQUESTION: ${state.question}\nCONSTRAINT: ${roll.constraint.name}`,
    `STATEMENT: ${statementDoc.title}\n${statementDoc.paragraphs.map(x => `[${x.mark}] ${x.text}`).join("\n")}`,
    `DATA AVAILABLE AS window.SEASON in data.js (load it with <script src="data.js"></script>): {season, roll, first_notice, question, cards:[{id,title,fact,source,mark,day}], strings:[{from,to,verb,type,reason}], trail:[{day,kind,text,url}], hypotheses, statement}. ${state.cards.length} cards, ${state.strings.length} strings, ${state.trail.length} trail entries. Read the data at runtime rather than copying it into pages.`,
    `Card sample:\n${state.cards.slice(0, 40).map(c => `${c.id} [${c.mark}] ${c.title}: ${c.fact}`).join("\n")}`
  ].join("\n\n");
  const messages = [{ role: "user", content: brief + "\n\nBuild the work now with write_page, then call done_building." }];
  const written = new Set();
  let done = null;
  for (let turn = 0; turn < 30 && !done; turn++) {
    const msg = await client.create({ model: cfg.models.default, max_tokens: 16000, system, tools: TOOLS, messages });
    track(state, msg);
    messages.push({ role: "assistant", content: msg.content });
    const uses = msg.content.filter(b => b.type === "tool_use");
    if (!uses.length) { messages.push({ role: "user", content: "Use write_page for each file, then done_building." }); continue; }
    const results = [];
    for (const u of uses) {
      if (u.name === "write_page") {
        const probs = checkPage(u.input.path, u.input.content || "");
        if (probs.length) { results.push({ type: "tool_result", tool_use_id: u.id, is_error: true, content: "Refused: " + probs.join("; ") }); continue; }
        const f = path.join(outDir, u.input.path);
        fs.mkdirSync(path.dirname(f), { recursive: true });
        fs.writeFileSync(f, u.input.content);
        written.add(u.input.path);
        results.push({ type: "tool_result", tool_use_id: u.id, content: `Wrote ${u.input.path}.` });
      } else if (u.name === "done_building") {
        const htmls = [...written].filter(x => x.endsWith(".html"));
        const missing = [];
        if (!written.has("index.html")) missing.push("index.html (the seed's record, the door into the work)");
        if (htmls.length < 5) missing.push(`at least 5 pages (you have ${htmls.length})`);
        if (missing.length) results.push({ type: "tool_result", tool_use_id: u.id, is_error: true, content: "Not done: missing " + missing.join("; ") });
        else { done = u.input; results.push({ type: "tool_result", tool_use_id: u.id, content: "Done." }); }
      }
    }
    messages.push({ role: "user", content: results });
    log(`  build turn ${turn + 1}: ${[...written].join(", ")}`);
  }
  if (!done) done = { title: "Untitled", description: "The build ran out of turns before the artist finished. " + textOf({ content: messages.at(-2)?.content || [] }).slice(0, 300) };
  return { ...done, files: [...written] };
}
