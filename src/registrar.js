// The registrar: plain code, never an agent. Writes the season's data file, the plain list, the measures and the index.
import fs from "node:fs";
import path from "node:path";
import { Archive } from "./lib/archive.js";
import { webShape } from "./web.js";
import { costOf } from "./lib/claude.js";
import fs_ from "node:fs";
import path_ from "node:path";
const PRICES = (() => { try { return JSON.parse(fs_.readFileSync(path_.join(path_.dirname(new URL(import.meta.url).pathname), "..", "config", "run.json"), "utf8")).prices_per_million; } catch { return {}; } })();

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export function measures(state) {
  const t = state.trail;
  const moves = t.filter(x => x.kind === "move");
  const used = new Set(state.cards.map(c => c.source).filter(Boolean));
  const opened = new Set(state.opened);
  return {
    first_notice: state.first_notice,
    richness: state.roll?.richness || null,
    web: (({ isolated, far, ...w }) => ({ ...w, isolated: isolated.length, far }))(webShape(state)),
    cards: state.cards.length,
    strings: state.strings.length,
    by_mark: ["documented", "coincidence", "made", "absence"].reduce((o, m) => (o[m] = state.cards.filter(c => c.mark === m).length, o), {}),
    moves: moves.length,
    move_counts: moves.reduce((o, m) => { const k = m.text.split(":")[0].toLowerCase().trim(); o[k] = (o[k] || 0) + 1; return o; }, {}),
    searches: state.usage.searches,
    fetches: state.usage.fetches,
    sources_used: used.size,
    pages_opened_not_used: [...opened].filter(u => !used.has(u)).length,
    hypotheses: state.hypotheses.length,
    broken: state.hypotheses.filter(h => h.status === "broken").length,
    stopped: state.stopped,
    susceptibility: state.susceptibility,
    tokens: { input: state.usage.input_tokens, output: state.usage.output_tokens },
    cost: costOf(state.usage, PRICES),
    originality: { fingerprints: (state.fp || []).length, checks: state.originality || [], rewritten: (state.originality || []).reduce((a, o) => a + o.rewritten, 0), withdrawn: (state.originality || []).reduce((a, o) => a + o.withdrawn, 0) }
  };
}

export function writeData(outDir, payload) {
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, "data.js"), "window.SEASON = " + JSON.stringify(payload) + ";\n");
}

export function writePlainList(outDir, payload) {
  const { season, roll, cards, strings, statement, committee, hypotheses } = payload;
  const items = cards.map(c => `<li><b>${esc(c.id)} ${esc(c.title)}</b> <span class="mk">${esc(c.mark)}</span><br>${esc(c.fact)}${c.source ? `<br><a href="${esc(c.source)}">${esc(c.source)}</a>` : ""}</li>`).join("");
  const str = strings.map(s => `<li>${esc(s.from)} ${esc(s.verb)} ${esc(s.to)} <span class="mk">${esc(s.type)}</span> — ${esc(s.reason)}</li>`).join("");
  const st = statement ? statement.paragraphs.map(p => `<p><span class="mk">${esc(p.part)} · ${esc(p.mark)}</span> ${esc(p.text)}${(p.sources || []).map(u => ` <a href="${esc(u)}">[source]</a>`).join("")}</p>`).join("") : "";
  const hy = (hypotheses || []).map(h => `<li>${h.status === "broken" ? "<s>" : ""}${esc(h.id)} ${esc(h.text)}${h.status === "broken" ? "</s> — broken: " + esc(h.by) : ""}${h.breaker ? " — breaker: " + esc(h.breaker) : ""}</li>`).join("");
  const c = committee || {};
  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Season ${season} · the plain list</title>
<style>:root{color-scheme:light dark}body{margin:0 auto;max-width:72ch;padding:32px 18px;font:17px/1.55 Georgia,serif}h2{border-top:1px solid;padding-top:10px;margin-top:34px}li{margin:0 0 10px}a{overflow-wrap:anywhere}.mk{font:12px ui-monospace,Menlo,monospace;text-transform:uppercase}</style></head><body>
<h1>Season ${season}: the plain list</h1>
<p>Every claim of the season with its mark and source. The work is meant to be strange; this page is meant to be checked. <a href="index.html">Back to the work</a> · <a href="../../shows/S${String(season).padStart(2, "0")}/index.html">the exhibition at space</a>.</p>
<h2>The roll</h2><ul><li>Door: ${esc(roll.door)}${roll.fault ? " (" + esc(roll.fault) + ")" : ""}</li><li>Starting point: <a href="${esc(roll.item.url)}">${esc(roll.item.title)}</a></li><li>Constraint: ${esc(roll.constraint.name)}: ${esc(roll.constraint.rule)}</li><li>Chaos dial: ${roll.presentation.chaos_dial}</li><li>Research: ${esc(payload.dates?.research_from || "")} to ${esc(payload.dates?.research_to || "")}</li><li>Seed: ${roll.seed}</li></ul>
<h2>The artist's statement</h2>${st}
<h2>Hypotheses</h2><ul>${hy}</ul>
<h2>Cards</h2><ol>${items}</ol>
<h2>Strings</h2><ol>${str}</ol>
<h2>The committee</h2>
${c.visit ? `<h3>Studio visit</h3>${c.visit.exchanges.map(e => `<p><b>${esc(e.speaker)}:</b> ${esc(e.text)}</p>`).join("")}` : ""}
${c.gallerist ? `<h3>Gallerist (space)</h3>${(c.gallerist.exhibition_text || []).map(p => `<p>${esc(p)}</p>`).join("")}<p>${esc(c.gallerist.story?.text)}</p>` : ""}
${c.critic ? `<h3>Critic (Second Reading): ${esc(c.critic.headline || c.critic.title)}</h3>${(c.critic.review || []).map(p => `<p>${esc(p)}</p>`).join("")}${(c.critic.essay || []).map(p => `<p>${esc(p)}</p>`).join("")}` : ""}
${c.institution ? `<h3>Institution</h3><p><b>${esc(c.institution.decision)}</b>. ${esc(c.institution.reasons)}</p>` : ""}
<script src="../../kit/kit.js"></script><script>KIT.legend()</script></body></html>`;
  fs.writeFileSync(path.join(outDir, "roll.html"), html);
}
