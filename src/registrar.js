// The registrar: plain code, never an agent. Writes the season's data file, the plain list, the measures and the index.
import fs from "node:fs";
import path from "node:path";
import { Archive } from "./lib/archive.js";

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export function measures(state) {
  const t = state.trail;
  const moves = t.filter(x => x.kind === "move");
  const used = new Set(state.cards.map(c => c.source).filter(Boolean));
  const opened = new Set(state.opened);
  return {
    first_notice: state.first_notice,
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
    tokens: { input: state.usage.input_tokens, output: state.usage.output_tokens }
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
  const st = statement ? statement.paragraphs.map(p => `<p><span class="mk">${esc(p.mark)}</span> ${esc(p.text)}${(p.sources || []).map(u => ` <a href="${esc(u)}">[source]</a>`).join("")}</p>`).join("") : "";
  const hy = (hypotheses || []).map(h => `<li>${h.status === "broken" ? "<s>" : ""}${esc(h.id)} ${esc(h.text)}${h.status === "broken" ? "</s> — broken: " + esc(h.by) : ""}${h.breaker ? " — breaker: " + esc(h.breaker) : ""}</li>`).join("");
  const c = committee || {};
  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Season ${season} · the plain list</title>
<style>:root{color-scheme:light dark}body{margin:0 auto;max-width:72ch;padding:32px 18px;font:17px/1.55 Georgia,serif}h2{border-top:1px solid;padding-top:10px;margin-top:34px}li{margin:0 0 10px}a{overflow-wrap:anywhere}.mk{font:12px ui-monospace,Menlo,monospace;text-transform:uppercase}</style></head><body>
<h1>Season ${season}: the plain list</h1>
<p>Every claim of the season with its mark and source. The work is meant to be strange; this page is meant to be checked. <a href="index.html">Back to the work</a>.</p>
<h2>The roll</h2><ul><li>Door: ${esc(roll.door)}${roll.fault ? " (" + esc(roll.fault) + ")" : ""}</li><li>Starting point: <a href="${esc(roll.item.url)}">${esc(roll.item.title)}</a></li><li>Constraint: ${esc(roll.constraint.name)}: ${esc(roll.constraint.rule)}</li><li>Presentation: ${esc(roll.presentation.primary.name)}; ${roll.presentation.interrupts.map(x => esc(x.name)).join("; ")}; chaos dial ${roll.presentation.chaos_dial}</li><li>Seed: ${roll.seed}</li></ul>
<h2>The artist's statement</h2>${st}
<h2>Hypotheses</h2><ul>${hy}</ul>
<h2>Cards</h2><ol>${items}</ol>
<h2>Strings</h2><ol>${str}</ol>
<h2>The committee</h2>
${c.visit ? `<h3>Studio visit</h3>${c.visit.exchanges.map(e => `<p><b>${esc(e.speaker)}:</b> ${esc(e.text)}</p>`).join("")}` : ""}
${c.gallerist ? `<h3>Gallerist</h3><p><span class="mk">context: ${esc(c.gallerist.context?.kind)}</span> ${esc(c.gallerist.context?.text)}</p><p>${esc(c.gallerist.story?.text)}</p>` : ""}
${c.critic ? `<h3>Critic: ${esc(c.critic.title)}</h3>${(c.critic.review || []).map(p => `<p>${esc(p)}</p>`).join("")}${(c.critic.essay || []).map(p => `<p>${esc(p)}</p>`).join("")}` : ""}
${c.institution ? `<h3>Institution</h3><p><b>${esc(c.institution.decision)}</b>. ${esc(c.institution.reasons)}</p>` : ""}
<script src="../../kit/kit.js"></script><script>KIT.legend()</script></body></html>`;
  fs.writeFileSync(path.join(outDir, "roll.html"), html);
}

export function writeIndex(root, siteDir) {
  const seasons = Archive.seasons(root).map(n => ({ n, roll: Archive.load(root, n, "roll.json"), work: Archive.load(root, n, "work.json") }));
  const rows = seasons.map(s => `<li><a href="seasons/S${String(s.n).padStart(2, "0")}/index.html">Season ${s.n}${s.work ? ": " + esc(s.work.title) : " (in progress)"}</a> <span>${esc(s.roll?.item?.title || "")}</span></li>`).join("");
  fs.writeFileSync(path.join(siteDir, "index.html"), `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>The Committee</title><style>body{margin:0 auto;max-width:60ch;padding:40px 18px;font:17px/1.6 system-ui,sans-serif}span{color:#777}li{margin:6px 0}</style></head><body><h1>The Committee</h1><ul>${rows || "<li>No seasons yet.</li>"}</ul><p><a href="seasons/S00-dry-run/index.html">Season 1 dry run (made by hand)</a></p><script src="kit/kit.js"></script><script>KIT.legend()</script></body></html>`);
}
