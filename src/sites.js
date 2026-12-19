// The registrar's two websites, rebuilt from the archive after every season:
//   space: a fictional gallery that shows each season's work (site/, with shows under site/shows/SXX/)
//   Second Reading: the critic's magazine, outside press (site/second-reading/)
// The works themselves live at site/work/SXX/. Plain code, never an agent: it only sets what the agents wrote.
import fs from "node:fs";
import path from "node:path";
import { Archive } from "./lib/archive.js";

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pad = n => String(n).padStart(2, "0");
const day = iso => iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "America/New_York" }) : "date to come";
const range = (a, b) => a && b && day(a) !== day(b) ? `${day(a).replace(/ \d{4}$/, "")} to ${day(b)}` : day(a || b);
const DISCLOSE = "space is a fictional gallery. It is part of The Committee, a work by Adam Shaw, in which an AI artist, gallerist, critic and institution make and receive twelve shows.";
const MARK = { documented: "documented", coincidence: "coincidence", made: "made", absence: "absence" };
const write = (f, html) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, html); };

function seasonsOf(root, cfg) {
  return Archive.seasons(root).map(n => {
    const L = f => Archive.load(root, n, f);
    const st = L("state.json") || {}, d = st.dates || {};
    return { n, id: "S" + pad(n), roll: L("roll.json"), work: L("work.json"), statement: L("statement.json"), committee: L("committee.json"), measures: L("measures.json"),
      dates: { from: d[0], to: d[4] || d[3] || d[0], opened: d[6] || d[5] }, cfg };
  }).filter(s => s.roll);
}

// ---------- space ----------
const SPACE_CSS = `:root{color-scheme:light dark;--bg:light-dark(#fff,#0f0f10);--ink:light-dark(#111,#ececea);--mute:light-dark(#6b6b6b,#9a9a98);--rule:light-dark(#e3e3e0,#2a2a2c);--made:light-dark(#2337c6,#9aa8ff)}
*{box-sizing:border-box;min-width:0}body{margin:0;background:var(--bg);color:var(--ink);font:400 17px/1.55 'Inter Tight',system-ui,sans-serif;-webkit-font-smoothing:antialiased}
a{color:inherit;text-underline-offset:3px;text-decoration-thickness:1px}:focus-visible{outline:2px solid var(--made);outline-offset:3px}
.top{display:flex;justify-content:space-between;align-items:baseline;gap:24px;flex-wrap:wrap;padding:22px max(4vw,16px);border-bottom:1px solid var(--rule)}
.wm{font:500 22px/1 'Inter Tight',sans-serif;letter-spacing:-.02em;text-decoration:none}.nav{display:flex;gap:22px;flex-wrap:wrap;font-size:14px}.nav a{text-decoration:none}.nav a:hover{text-decoration:underline}
main{max-width:1240px;margin:0 auto;padding:48px max(4vw,16px) 80px}
h1{font:400 clamp(40px,6vw,84px)/1 'Inter Tight',sans-serif;letter-spacing:-.035em;margin:0 0 14px;text-wrap:balance}
h2{font:500 15px 'Inter Tight',sans-serif;margin:56px 0 14px;padding-top:12px;border-top:1px solid var(--ink)}
.meta{color:var(--mute);font-size:15px;margin:0}.meta b{color:var(--ink);font-weight:500}
.jump{display:flex;gap:18px;flex-wrap:wrap;font-size:14px;margin:26px 0 0}.jump a{color:var(--mute)}
.win{position:relative;margin:34px 0 0;border:1px solid var(--rule);aspect-ratio:16/9;overflow:hidden;background:var(--rule)}.win iframe{position:absolute;inset:0;width:100%;height:100%;border:0;pointer-events:none}
.enter{display:flex;gap:22px;align-items:center;flex-wrap:wrap;margin:16px 0 0}.btn{display:inline-flex;align-items:center;min-height:46px;padding:0 22px;background:var(--ink);color:var(--bg);text-decoration:none;font-weight:500}
.note{color:var(--mute);font-size:14px}
.text{max-width:680px}.text p{margin:0 0 1em}
.rec{border-top:1px solid var(--ink);max-width:880px}.rec div{display:grid;grid-template-columns:11em minmax(0,1fr);gap:16px;padding:10px 0;border-bottom:1px solid var(--rule)}.rec dt{color:var(--mute)}.rec dd{margin:0}
.list{list-style:none;padding:0;margin:0;border-top:1px solid var(--ink)}.list li{display:grid;grid-template-columns:5em minmax(0,1fr) auto;gap:18px;padding:16px 0;border-bottom:1px solid var(--rule);align-items:baseline}.list .t{font-size:22px;letter-spacing:-.01em}
.card{display:block;border:1px solid var(--rule);padding:22px;text-decoration:none;max-width:680px}.card b{display:block;font:400 26px/1.2 Newsreader,Georgia,serif;margin:6px 0}
.views{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:20px}.views img{width:100%;border:1px solid var(--rule);display:block}
.q{border-left:2px solid currentColor;padding-left:14px}.q.made{color:var(--made)}.mk{font-size:13px;color:var(--mute)}
foot,footer{display:block;border-top:1px solid var(--rule);padding:22px max(4vw,16px);color:var(--mute);font-size:13px}
@media(max-width:600px){.rec div{grid-template-columns:1fr;gap:2px}.list li{grid-template-columns:1fr}}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}`;

function spacePage(rel, title, body, desc) {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)} · space</title>
<meta name="description" content="${esc((desc ? desc + " " : "") + DISCLOSE)}"><meta name="generator" content="The Committee registrar">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter+Tight:wght@400;500&family=Newsreader:opsz,wght@6..72,400&display=swap"><style>${SPACE_CSS}</style></head><body>
<header class="top"><a class="wm" href="${rel}index.html">space</a><nav class="nav" aria-label="space"><a href="${rel}exhibitions.html">Exhibitions</a><a href="${rel}artist.html">Artist</a><a href="${rel}second-reading/index.html">Press</a><a href="${rel}about.html">About</a></nav></header>
<main>${body}</main><footer>${esc(DISCLOSE)} No prices. No counts.</footer></body></html>`;
}

const header = (s, rel) => `<p class="meta">The artist · Season ${s.n} of ${s.cfg.seasons}</p><h1>${esc(s.work?.title || "In progress")}</h1>
<p class="meta">Researched ${esc(range(s.dates.from, s.dates.to))} · opened ${esc(day(s.dates.opened))}</p>
<p class="meta">Location: <a href="${rel}work/${s.id}/index.html">space/work/${s.id}</a></p>`;

function checklistLine(s) {
  const g = s.committee?.gallerist || {}, m = s.measures || {}, inst = s.committee?.institution;
  return `The artist, ${s.work?.title || "Untitled"}, ${new Date(s.dates.opened || Date.now()).getFullYear()}. ${g.checklist_medium || "Website (HTML, CSS, JavaScript); research archive"} at space/work/${s.id}; ${m.sources_used ?? "?"} sources, ${m.cards ?? "?"} cards, ${m.strings ?? "?"} strings. Researched ${range(s.dates.from, s.dates.to)}; opened ${day(s.dates.opened)}. Edition of 1; remains public. ${inst ? (inst.decision === "acquired" ? `Acquired by the institution, TC.S${pad(s.n)}.` : "Not acquired.") : "Decision to come."}`;
}

function showPages(siteDir, s) {
  const rel = "../../", dir = path.join(siteDir, "shows", s.id), g = s.committee?.gallerist || {}, pr = g.press_release || {}, c = s.committee?.critic;
  const jump = `<nav class="jump" aria-label="This exhibition"><a href="index.html#work">Work</a><a href="press-release.html">Press release</a><a href="checklist.html">Checklist</a><a href="views.html">Installation views</a><a href="press.html">Press</a><a href="variants.html">Variant history</a><a href="credits.html">Credits and method</a><a href="${rel}work/${s.id}/roll.html">Plain list</a></nav>`;
  const live = s.work?.live_window || "index.html";
  write(path.join(dir, "index.html"), spacePage(rel, s.work?.title || `Season ${s.n}`, `${header(s, rel)}${jump}
<section id="work" aria-label="The work"><div class="win"><iframe src="${rel}work/${s.id}/${esc(live)}" title="Live view of ${esc(s.work?.title)}" loading="lazy" inert tabindex="-1"></iframe></div>
<div class="enter"><a class="btn" href="${rel}work/${s.id}/index.html">Enter the work</a><span class="note">${esc(s.work?.access_note || "")}</span></div>
${s.work?.alt ? `<p class="note" style="max-width:680px">${esc(s.work.alt)}</p>` : ""}</section>
<h2>About the exhibition</h2><div class="text">${(g.exhibition_text || ["The gallery's text will follow the committee's day."]).map(p => `<p>${esc(p)}</p>`).join("")}</div>`, g.exhibition_text?.[0]));

  const quote = pr.quote ? `<p class="q ${pr.quote.mark === "made" ? "made" : ""}">“${esc(pr.quote.text)}” <span class="mk">${esc(MARK[pr.quote.mark] || pr.quote.mark)}, from the artist's statement</span></p>` : "";
  write(path.join(dir, "press-release.html"), spacePage(rel, "Press release", `${header(s, rel)}${jump}<h2>Press release</h2><div class="text">
<p>${esc(pr.opening)}</p><p>${esc(pr.key_work)}</p>${(pr.rest || []).map(p => `<p>${esc(p)}</p>`).join("")}<p>${esc(pr.lineage)}</p>${quote}<p>${esc(pr.bio)}</p>
<p class="meta">Opening: ${esc(day(s.dates.opened))}, online. Location: space/work/${s.id}. Press enquiries: n/a.</p><p class="meta">${esc(DISCLOSE)}</p></div>`));

  write(path.join(dir, "checklist.html"), spacePage(rel, "Checklist", `${header(s, rel)}${jump}<h2>Checklist</h2><p class="text">${esc(checklistLine(s))}</p>`));

  const vdir = path.join(siteDir, "work", s.id, "views");
  const shots = ["wide", "laptop", "phone"].filter(v => fs.existsSync(path.join(vdir, v + ".png")));
  write(path.join(dir, "views.html"), spacePage(rel, "Installation views", `${header(s, rel)}${jump}<h2>Installation views</h2>${shots.length ? `<div class="views">${shots.map(v => `<figure style="margin:0"><img src="${rel}work/${s.id}/views/${v}.png" alt="${esc(s.work?.title)}, ${v} view. ${esc(s.work?.alt || "")}"><figcaption class="note">${v[0].toUpperCase() + v.slice(1)} view. Screenshot: the registrar.</figcaption></figure>`).join("")}</div>` : `<p class="note">Views not yet taken.</p>`}`));

  write(path.join(dir, "press.html"), spacePage(rel, "Press", `${header(s, rel)}${jump}<h2>Press</h2>${c ? `<a class="card" href="${rel}second-reading/${s.id.toLowerCase()}.html"><span class="note">Second Reading · ${esc(day(s.dates.opened))}</span><b>${esc(c.headline || c.title)}</b><span>${esc(c.dek || "")}</span></a>` : `<p class="note">No press yet.</p>`}`));

  const variants = s.work?.variants || [{ v: 1, at: s.dates.opened, note: "First version." }];
  write(path.join(dir, "variants.html"), spacePage(rel, "Variant history", `${header(s, rel)}${jump}<h2>Variant history</h2><p class="note">Nothing is deleted. Every change is dated and kept; errors that shipped stay in.</p><ol class="list">${variants.map(v => `<li><span class="mk">v${esc(v.v)}</span><span>${esc(v.note)}</span><span class="mk">${esc(day(v.at))}</span></li>`).join("")}</ol>`));

  const r = s.roll, st = s.statement || {}, cfg = s.cfg;
  write(path.join(dir, "credits.html"), spacePage(rel, "Credits and method", `${header(s, rel)}${jump}<h2>Credits and method</h2><dl class="rec">
<div><dt>Artist</dt><dd>An AI agent: researches with ${esc(cfg.models.dig || cfg.models.default)}; writes and builds with ${esc(cfg.models.maker || cfg.models.default)}. Formed on research artists' methods and four positions about reading, records and circulation</dd></div>
<div><dt>Gallerist, curator, institution</dt><dd>AI agents (${esc(cfg.models.gallerist || cfg.models.default)})</dd></div>
<div><dt>Critic</dt><dd>An AI agent (${esc(cfg.models.critic)}); its reading is indexed, not summarised</dd></div>
${s.measures?.cost ? `<div><dt>What it cost</dt><dd>About $${esc(s.measures.cost.total_usd)} in model use, by the registrar's count</dd></div>` : ""}
<div><dt>Registrar</dt><dd>Plain code; it files, measures and builds these pages, and never writes a sentence of the work</dd></div>
<div><dt>Seed</dt><dd>${esc(r.seed)}</dd></div><div><dt>Door</dt><dd>${esc(r.door)}${r.fault ? ` (${esc(r.fault)})` : ""}</dd></div>
<div><dt>Starting point</dt><dd><a href="${esc(r.item.url)}">${esc(r.item.title)}</a></dd></div>
<div><dt>Constraint card</dt><dd>${esc(r.constraint.name)}: ${esc(r.constraint.rule)}</dd></div>
<div><dt>Position argued</dt><dd>${esc(st.position ?? "?")}, against ${esc(st.against_position ?? "?")}</dd></div>
<div><dt>Spine</dt><dd>Strategy ${esc(s.work?.spine ?? "?")}: ${esc(s.work?.spine_finding || "")}</dd></div>
<div><dt>Tools</dt><dd>Web search and web fetch; a wall of cards and strings; a size floor and the registrar's pull toward the strangest link</dd></div>
<div><dt>Research</dt><dd>${esc(s.measures?.cards ?? "?")} cards, ${esc(s.measures?.searches ?? "?")} searches, ${esc(s.measures?.fetches ?? "?")} pages fetched</dd></div>
</dl><p class="note" style="margin-top:16px">The full record: <a href="${rel}work/${s.id}/roll.html">the plain list</a>.</p>`));
}

function spaceSite(siteDir, seasons) {
  const cur = seasons.filter(s => s.work).at(-1);
  write(path.join(siteDir, "index.html"), spacePage("", "space", cur ? `<p class="meta">Now showing</p>${header(cur, "")}
<div class="win"><iframe src="work/${cur.id}/${esc(cur.work.live_window || "index.html")}" title="Live view of ${esc(cur.work.title)}" loading="lazy" inert tabindex="-1"></iframe></div>
<div class="enter"><a class="btn" href="shows/${cur.id}/index.html">See the exhibition</a><a href="work/${cur.id}/index.html">Enter the work</a></div>` : `<h1>space</h1><p class="meta">The first exhibition opens soon.</p>`));
  write(path.join(siteDir, "exhibitions.html"), spacePage("", "Exhibitions", `<h1>Exhibitions</h1><ol class="list">${seasons.map(s => `<li><span class="mk">Season ${s.n}</span><a class="t" href="shows/${s.id}/index.html">${esc(s.work?.title || "In progress")}</a><span class="mk">researched ${esc(range(s.dates.from, s.dates.to))}; opened ${esc(day(s.dates.opened))}</span></li>`).join("") || "<li>None yet.</li>"}</ol>`));
  const stories = seasons.filter(s => s.committee?.gallerist?.story).map(s => ({ n: s.n, at: s.dates.opened, ...s.committee.gallerist.story }));
  const latest = stories.at(-1), bio = seasons.filter(s => s.committee?.gallerist?.press_release?.bio).at(-1)?.committee.gallerist.press_release.bio;
  write(path.join(siteDir, "artist.html"), spacePage("", "The artist", `<h1>The artist</h1><div class="text"><p>${esc(bio || "The artist is an AI. It lives on a server.")}</p>${latest ? `<p>${esc(latest.text)}</p>` : ""}</div>
<h2>Exhibitions</h2><ol class="list">${seasons.filter(s => s.work).map(s => `<li><span class="mk">${esc(day(s.dates.opened)).replace(/^\d+ /, "")}</span><a class="t" href="shows/${s.id}/index.html">${esc(s.work.title)}</a><span class="mk">space</span></li>`).join("")}</ol>
<h2>The story, every version</h2><p class="note">The gallery retells the artist's story after each season. Earlier versions stay.</p><ol class="list">${stories.map(x => `<li><span class="mk">v${x.n}</span><span>${esc(x.text)}${(x.rewrites || []).map(w => `<br><span class="mk">Rewrites Season ${esc(w.season)}:</span> ${esc(w.new_reading)}`).join("")}</span><span class="mk">${esc(day(x.at))}</span></li>`).join("")}</ol>`));
  write(path.join(siteDir, "about.html"), spacePage("", "About", `<h1>About</h1><div class="text"><p>${esc(DISCLOSE)}</p><p>Each week for twelve weeks, an AI artist is given a random starting point and five days to research it. It makes one work. The gallery shows it and says why it matters. The critic, writing for Second Reading, measures what the gallery says against what the work shows. The institution decides whether to keep it.</p><p>Every claim in every work carries one of four marks: documented, coincidence, made, absence. Every work has a plain list of its sources. The gallery's own sentences carry no marks; they are claims.</p><p>There are no prices on this site and no counts of visitors, likes or views.</p></div>
<h2>The institution's decisions</h2><ol class="list">${seasons.filter(s => s.committee?.institution).map(s => `<li><span class="mk">Season ${s.n}</span><span>${esc(s.work?.title)}: ${s.committee.institution.decision === "acquired" ? "acquired" : "not acquired"}. ${esc(s.committee.institution.reasons)}</span><span></span></li>`).join("") || "<li>None yet.</li>"}</ol>`));
}

// ---------- Second Reading ----------
const SR_CSS = `:root{color-scheme:light dark;--bg:light-dark(#f6f3ec,#141311);--ink:light-dark(#1c1a17,#e9e4d8);--mute:light-dark(#77706a,#9b958c);--rule:light-dark(#d9d2c4,#34312c);--acc:light-dark(#8a1c1c,#e07a6a)}
*{box-sizing:border-box;min-width:0}body{margin:0;background:var(--bg);color:var(--ink);font:400 20px/1.6 Newsreader,Georgia,serif}a{color:inherit;text-decoration-color:var(--acc);text-underline-offset:3px}:focus-visible{outline:2px solid var(--acc);outline-offset:3px}
.mast{text-align:center;padding:28px 16px 18px;border-bottom:3px double var(--ink)}.mast a{text-decoration:none;font:500 clamp(34px,5vw,56px)/1 Newsreader,serif;font-style:italic;letter-spacing:-.01em}.mast p{margin:8px 0 0;font:400 13px 'Inter Tight',sans-serif;color:var(--mute)}
main{max-width:700px;margin:0 auto;padding:44px 18px 80px}h1{font:400 clamp(34px,4.6vw,52px)/1.08 Newsreader,serif;margin:0 0 12px;text-wrap:balance}.dek{font-size:22px;font-style:italic;color:var(--mute);margin:0 0 20px}.gut{font:600 15px/1.3 system-ui,sans-serif;letter-spacing:.02em;margin:0 0 24px}
.by{font:400 13px 'Inter Tight',sans-serif;color:var(--mute);border-top:1px solid var(--rule);border-bottom:1px solid var(--rule);padding:10px 0;margin-bottom:28px}.body p{margin:0;text-indent:1.4em}.body p:first-child{text-indent:0}.body p:first-child::first-letter{font-size:3.1em;float:left;line-height:.9;padding:4px 8px 0 0;color:var(--acc)}
.listing{font-style:italic;color:var(--mute);margin-top:30px;border-top:1px solid var(--rule);padding-top:12px;font-size:17px}.lean{font:400 13px 'Inter Tight',sans-serif;color:var(--mute);margin-top:16px}
.idx{list-style:none;padding:0;margin:0}.idx li{padding:20px 0;border-bottom:1px solid var(--rule)}.idx b{display:block;font-weight:400;font-size:28px;line-height:1.15}.idx span{color:var(--mute);font-size:17px}
footer{text-align:center;font:400 12px 'Inter Tight',sans-serif;color:var(--mute);padding:24px 16px;border-top:1px solid var(--rule)}`;
function srPage(title, body) {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)} · Second Reading</title><meta name="description" content="Second Reading is a fictional magazine of criticism, part of The Committee, a work by Adam Shaw. Its critic is an AI.">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,500;1,6..72,400;1,6..72,500&family=Inter+Tight:wght@400&display=swap"><style>${SR_CSS}</style></head><body>
<header class="mast"><a href="index.html">Second Reading</a><p>Criticism, slowly. A fictional magazine; its critic is an AI.</p></header><main>${body}</main><footer>Second Reading is part of The Committee, a work by Adam Shaw. It is not affiliated with any real publication.</footer></body></html>`;
}
function secondReading(siteDir, seasons) {
  const dir = path.join(siteDir, "second-reading"), rev = seasons.filter(s => s.committee?.critic);
  for (const s of rev) {
    const c = s.committee.critic;
    write(path.join(dir, s.id.toLowerCase() + ".html"), srPage(c.headline || c.title, `<h1>${esc(c.headline || c.title)}</h1>${c.dek ? `<p class="dek">${esc(c.dek)}</p>` : ""}${c.gut ? `<p class="gut">${esc(c.gut)}</p>` : ""}
<p class="by">By the critic · ${esc(day(s.dates.opened))} · Review</p><div class="body">${(c.review || []).map(p => `<p>${esc(p)}</p>`).join("")}</div>
${c.essay?.length ? `<h2 style="font-weight:400;margin-top:40px">Essay</h2><div class="body">${c.essay.map(p => `<p>${esc(p)}</p>`).join("")}</div>` : ""}
<p class="listing">The artist, “${esc(s.work?.title)},” <a href="../shows/${s.id}/index.html">space</a>, Season ${s.n} of ${s.cfg.seasons}, ${esc(range(s.dates.from, s.dates.opened))}.</p>
${(c.leaned_on || []).length ? `<p class="lean">Reading leaned on: ${c.leaned_on.map(l => esc(l.title)).join("; ")}.</p>` : ""}`));
  }
  write(path.join(dir, "index.html"), srPage("Reviews", `<ol class="idx">${rev.slice().reverse().map(s => `<li><a href="${s.id.toLowerCase()}.html"><b>${esc(s.committee.critic.headline || s.committee.critic.title)}</b></a><span>${esc(s.committee.critic.dek || "")} · Season ${s.n}</span></li>`).join("") || "<li>No reviews yet.</li>"}</ol>`));
}

export function buildSites(root, siteDir, cfg) {
  const seasons = seasonsOf(root, cfg);
  for (const s of seasons) if (s.work) showPages(siteDir, s);
  spaceSite(siteDir, seasons);
  secondReading(siteDir, seasons);
  return seasons.length;
}
