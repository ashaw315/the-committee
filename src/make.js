// Day 6: the artist builds the work as web pages, inside the season's folder, under the standing rules.
import fs from "node:fs";
import path from "node:path";
import { prompt, track, textOf } from "./lib/claude.js";
import { mediaList } from "./media.js";
import { lookAt, inspect } from "./views.js";
import { artistPosition } from "./dig.js";
import { check, fromStore, QUOTE_MAX } from "./originality.js";

const TOOLS = [
  { name: "write_page", description: "Write one file of the work, relative to the season folder (e.g. index.html, desktop.html, style.css). Overwrites your own earlier draft of that file.", input_schema: { type: "object", properties: { path: { type: "string" }, content: { type: "string" } }, required: ["path", "content"] } },
  { name: "done_building", description: "Finish: the title, the form and why, the spine and second strategy, the live window, the access note and alt text.", input_schema: { type: "object", properties: {
    title: { type: "string" }, description: { type: "string", description: "One paragraph: the form you chose and why." },
    spine: { type: "integer", minimum: 1, maximum: 10 }, spine_finding: { type: "string", description: "The finding the spine has the shape of." },
    second: { type: "integer", minimum: 1, maximum: 10 }, second_finding: { type: "string" },
    live_window: { type: "string", description: "Page and optional #anchor for the gallery's live window, e.g. index.html#plate-2." },
    access_note: { type: "string", description: "Motion, sound, flashing, and how long it takes, in one line." },
    alt: { type: "string", description: "Alt text for the work as a whole." }
  }, required: ["title", "description", "spine", "spine_finding", "live_window", "access_note", "alt"] } }
];

// The ceiling, checked by code: whatever the artist writes, these hold or the page is refused.
export function checkPage(rel, content) {
  const problems = [];
  // Bug fix (proof run 4): a reply cut off at the token limit arrives as a write_page with no path or content.
  if (typeof rel !== "string" || !rel || typeof content !== "string" || !content) return ["write_page needs both a path and the file's content. If the page is long, split it: put the CSS and the script in their own files and write each with its own write_page"];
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
    const hot = [...content.matchAll(/<(?:img|video|audio|source|image)[^>]+(?:src|href)\s*=\s*["'](https?:)?\/\/([^/"']+)/gi)].map(m => m[2]);
    if (hot.length) problems.push("show only media kept in media/ (with its credit), never hotlinked: " + [...new Set(hot)].join(", "));
    void ext; // links out to sources are allowed and expected; only scripts and fetches are refused
  }
  return problems;
}

export async function make({ client, root, cfg, state, roll, statementDoc, outDir, previous = [], mock = false, log = () => {} }) {
  fs.mkdirSync(outDir, { recursive: true });
  const system = prompt(root, "shared", "maker") + artistPosition(root);
  const strategies = JSON.parse(fs.readFileSync(path.join(root, "config/strategies.json"), "utf8"));
  const used = previous.reduce((o, p) => (p.work?.spine && (o[p.work.spine] = (o[p.work.spine] || 0) + 1), o), {});
  const left = strategies.map(s => ({ ...s, left: 2 - (used[s.n] || 0) }));
  const brief = [
    `SEASON ${state.season} of ${cfg.seasons}. Chaos dial ${roll.presentation.chaos_dial} of 10: how far the form may depart from a calm reading page, inside the work only.`,
    `STRATEGIES (spine uses left this run):\n${left.map(s => `${s.n}. ${s.name} [${s.left} left]: ${s.what} Honesty: ${s.honesty}`).join("\n")}`,
    `POSITION ARGUED: ${statementDoc.position ?? "?"}; AGAINST: ${statementDoc.against_position ?? "?"}. CLAIM: ${statementDoc.claim || ""}`,
    `STARTING POINT: ${roll.item.title} (${roll.item.url}); raw fields: ${JSON.stringify(roll.item.raw).slice(0, 800)}`,
    `FIRST NOTICE: ${state.first_notice}\nQUESTION: ${state.question}\nCONSTRAINT: ${roll.constraint.name}`,
    `STATEMENT: ${statementDoc.title}\n${statementDoc.paragraphs.map(x => `[${x.mark}] ${x.text}`).join("\n")}`,
    `DATA AVAILABLE AS window.SEASON in data.js (load it with <script src="data.js"></script>): {season, roll (with roll.primary, the first part of the primary material), dates:{research_from, research_to, opened}, first_notice, question, cards:[{id,title,fact,source,mark,thread,inside,day}], strings:[{from,to,verb,type,reason}], trail:[{day,kind,text,url}], hypotheses, jumps, statement}. ${state.cards.length} cards, ${state.strings.length} strings, ${state.trail.length} trail entries. Read the data at runtime rather than copying it into pages.`,
    `MEDIA KEPT DURING THE DIG (paths relative to the work folder; each needs its credit and licence beside it wherever it is shown):\n${mediaList(state) || "(none: draw your pictures from the material in SVG or canvas)"}`,
    `Card sample:\n${state.cards.slice(0, 40).map(c => `${c.id} [${c.mark}] ${c.title}: ${c.fact}`).join("\n")}`
  ].join("\n\n");
  const messages = [{ role: "user", content: brief + "\n\nBuild the work now with write_page, then call done_building." }];
  const written = new Set();
  let looked = 0;
  let done = null;
  for (let turn = 0; turn < 30 && !done; turn++) {
    const msg = await client.create({ model: cfg.models.maker || cfg.models.default, max_tokens: 16000, system, tools: TOOLS, messages });
    track(state, msg, "artist: build");
    messages.push({ role: "assistant", content: msg.content });
    const uses = msg.content.filter(b => b.type === "tool_use");
    if (!uses.length) { messages.push({ role: "user", content: "Use write_page for each file, then done_building." }); continue; }
    const results = [];
    for (const u of uses) {
      if (u.name === "write_page") {
        const probs = checkPage(u.input?.path, u.input?.content);
        if (probs.length && msg.stop_reason === "max_tokens") probs.push("your reply was cut off at the length limit, so this file arrived incomplete; write it again in smaller files");
        if (probs.length) { results.push({ type: "tool_result", tool_use_id: u.id, is_error: true, content: "Refused: " + probs.join("; ") }); continue; }
        const f = path.join(outDir, u.input.path);
        fs.mkdirSync(path.dirname(f), { recursive: true });
        fs.writeFileSync(f, u.input.content);
        written.add(u.input.path);
        results.push({ type: "tool_result", tool_use_id: u.id, content: `Wrote ${u.input.path}.` });
      } else if (u.name === "done_building") {
        const missing = [];
        if (!written.has("index.html")) missing.push("index.html, the work's door");
        const has = fromStore(state);
        for (const f of [...written].filter(x => x.endsWith(".html"))) {
          const visible = fs.readFileSync(path.join(outDir, f), "utf8").replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&[a-z#0-9]+;/gi, " ");
          const o = check(visible, has);
          if (!o.ok) missing.push(`${f} in your own words: it repeats its sources word for word at ${[...o.copied, ...o.long_quotes].slice(0, 6).map(c => `"${c.slice(0, 80)}"`).join("; ")}. Rewrite those passages; quote at most ${QUOTE_MAX} words in quotation marks, attributed`);
        }
        const sp = left.find(s => s.n === u.input.spine);
        if (!sp) missing.push("a spine from the ten strategies");
        else if (sp.left <= 0) missing.push(`a different spine: "${sp.name}" has been the spine twice already`);
        if (missing.length) { results.push({ type: "tool_result", tool_use_id: u.id, is_error: true, content: "Not done: missing " + missing.join("; ") }); continue; }
        const rounds = cfg.features?.studio_loop === false ? 0 : (cfg.studio_rounds ?? 2);
        const shots = !mock && looked < rounds ? await lookAt(outDir).catch(() => null) : null;
        if (shots?.length) {
          looked++;
          const errs = [...new Set(shots.flatMap(s => s.errors))];
          results.push({ type: "tool_result", tool_use_id: u.id, content: [
            { type: "text", text: `Studio visit ${looked} of ${rounds}: before you call it done, look at the work as a visitor sees it.${errs.length ? " Problems the browser found: " + errs.join("; ") + "." : ""} Judge it against the finish standard: is there a plate that is a picture? does the first screen hold one clear thing? is the type set with real hierarchy? does every claim keep its mark? does anything break, overlap or crowd? Say what you see in one short paragraph, then fix what falls short with write_page and call done_building again. If it already meets the standard, call done_building again unchanged.` },
            ...shots.flatMap(s => [{ type: "text", text: s.label + ":" }, { type: "image", source: { type: "base64", media_type: "image/jpeg", data: s.b64 } }])
          ] });
          log(`  studio visit ${looked}`);
          state.trail.push({ day: 6, kind: "studio", text: `studio visit ${looked}${errs.length ? ": " + errs.join("; ") : ""}` });
        } else {
          // The registrar's check before the show opens: what is plainly broken goes back once, listed.
          const gateOn = !mock && cfg.features?.opening_check !== false;
          const probs = gateOn ? (await inspect(outDir, u.input.live_window || "index.html").catch(() => null)) || [] : [];
          if (probs.length && !state.gate) {
            state.gate = { found: probs };
            log(`  opening check: ${probs.length} problems; sent back once`);
            results.push({ type: "tool_result", tool_use_id: u.id, is_error: true, content: `Not open yet. The registrar's check before opening found:\n- ${probs.join("\n- ")}\nFix these with write_page (keep everything else as it is), then call done_building again.` });
          } else {
            if (state.gate) { state.gate.after = probs; log(`  opening check after repair: ${probs.length ? probs.length + " problems remain" : "clean"}`); }
            else if (gateOn) state.gate = { found: [], after: [] };
            done = u.input; results.push({ type: "tool_result", tool_use_id: u.id, content: "Done." });
          }
        }
      }
    }
    messages.push({ role: "user", content: results });
    log(`  build turn ${turn + 1}: ${[...written].join(", ")}`);
  }
  if (!done) done = { title: "Untitled", description: "The build ran out of turns before the artist finished. " + textOf({ content: messages.at(-2)?.content || [] }).slice(0, 300) };
  return { ...done, files: [...written] };
}
