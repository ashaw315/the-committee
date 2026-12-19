// The critic visits a real gallery show through its documentation and writes a scored review.
// Separate from the locked season runner: it reuses the critic's position paper and reading, and changes neither.
//
//   node src/visit.js <exhibition or gallery URL> [--out visits]
//
// It reads the gallery's page, the press release (PDF or inline), the works pages and the installation photographs
// (shown to the critic as images; never saved or republished), then writes visits/<date>-<slug>.md and .json.
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execFileSync } from "node:child_process";
import { makeClient, prompt, jsonOf, track, costOf } from "./lib/claude.js";
import { position, retrieve } from "./committee.js";
import { check, strings, report, fromTexts, QUOTE_MAX } from "./originality.js";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, "config/run.json"), "utf8"));
const UA = cfg.user_agent || "TheCommittee/1.0 (art project)";
const args = process.argv.slice(2);
const START = args.find(a => /^https?:\/\//.test(a));
const OUT = path.join(ROOT, args.includes("--out") ? args[args.indexOf("--out") + 1] : "visits");
const MAX_IMAGES = 20, MAX_WORK_PAGES = 14;
const log = (...a) => console.log(...a);
if (!START) { console.error("Usage: node src/visit.js <exhibition URL>"); process.exit(1); }

const get = async (url, as = "text") => {
  const r = await fetch(url, { headers: { "User-Agent": UA, Accept: "*/*" }, redirect: "follow", signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error(`${r.status} for ${url}`);
  return as === "buffer" ? Buffer.from(await r.arrayBuffer()) : r.text();
};
const decode = s => s.replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&rsquo;|&#8217;/g, "'").replace(/&lsquo;|&#8216;/g, "'").replace(/&ldquo;|&rdquo;|&#822[01];/g, '"').replace(/&ndash;|&#8211;/g, "–").replace(/&mdash;|&#8212;/g, "—").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n));
const textOfHtml = html => decode(html.replace(/<(script|style|noscript|svg)[\s\S]*?<\/\1>/gi, " ").replace(/<br\s*\/?>|<\/(p|div|h\d|li|tr)>/gi, "\n").replace(/<[^>]+>/g, " ")).replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n").trim();
const abs = (href, base) => { try { return new URL(decode(href), base).href.replace(/#.*$/, ""); } catch { return null; } };
const titleOf = html => decode((html.match(/<meta property="og:title" content="([^"]+)"/i) || html.match(/<title>([^<]+)<\/title>/i) || [, ""])[1]).trim();

function linksOf(html, base) {
  const out = new Set();
  for (const m of html.matchAll(/href=["']([^"']+)["']/gi)) { const u = abs(m[1], base); if (u) out.add(u); }
  return [...out];
}
function imagesOf(html, base) {
  const found = [];
  const add = (u, alt = "") => { const a = abs(u, base); if (a && /\.(jpe?g|png|webp)(\?|$)/i.test(a)) found.push({ url: a, alt }); };
  for (const m of html.matchAll(/<img\b[^>]*>/gi)) {
    const tag = m[0], alt = decode((tag.match(/alt=["']([^"']*)["']/i) || [, ""])[1]);
    const srcset = (tag.match(/(?:data-)?srcset=["']([^"']+)["']/i) || [])[1];
    if (srcset) add(srcset.split(",").map(s => s.trim().split(/\s+/)[0]).pop(), alt);
    for (const attr of ["data-src", "data-lazy-src", "src"]) { const v = (tag.match(new RegExp(`${attr}=["']([^"']+)["']`, "i")) || [])[1]; if (v) { add(v, alt); break; } }
  }
  for (const m of html.matchAll(/(?:data-src|data-image|url\()\s*["']?([^"')\s]+\.(?:jpe?g|png|webp)[^"')\s]*)/gi)) add(m[1]);
  const og = (html.match(/<meta property="og:image" content="([^"]+)"/i) || [])[1]; if (og) add(og, "overview image");
  // One copy of each picture: drop resize segments (Artlogic's w_...,h_...) when comparing, and prefer the largest.
  const key = u => u.replace(/\/w_\d+[^/]*\//, "/").replace(/\?.*$/, "");
  const seen = new Map();
  for (const im of found) if (!seen.has(key(im.url)) || /w_2400|w_1200/.test(im.url)) seen.set(key(im.url), im);
  // Installation views first (they show the hang, scale and rooms), then single works; a cap must never drop the views.
  const isView = im => /install|view|dsc|_nl|room|gallery-shot/i.test(im.url.replace(/\/images\/view\//, "/")) || /install/i.test(im.alt);
  const list = [...seen.values()].filter(im => !/logo|icon|favicon|sprite|placeholder/i.test(im.url));
  return [...list.filter(isView), ...list.filter(im => !isView(im))];
}

async function imageBlock(url, i) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "visit-"));
  const src = path.join(dir, "in"), dst = path.join(dir, "out.jpg");
  // Ask Artlogic-style image servers for a large copy (pages often embed 740 px thumbnails).
  fs.writeFileSync(src, await get(url.replace(/\/w_\d+(,h_\d+)?,(c_\w+,)?/, "/w_1568,h_1568,c_limit,"), "buffer"));
  // Shrink to what the model reads (1568 px) and re-encode, so every picture is well under the size limit.
  try { execFileSync("convert", [src + "[0]", "-resize", "1568x1568>", "-quality", "82", dst]); } catch { fs.copyFileSync(src, dst); }
  const data = fs.readFileSync(dst);
  if (data.length > 3.5e6) throw new Error("image too large");
  return { type: "image", source: { type: "base64", media_type: "image/jpeg", data: data.toString("base64") } };
}

async function pdfText(url) {
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "visit-")), "pr.pdf");
  fs.writeFileSync(f, await get(url, "buffer"));
  try { return execFileSync("pdftotext", ["-layout", f, "-"], { encoding: "utf8" }).trim(); } catch { return ""; }
}

async function gather(start) {
  let html = await get(start), url = start;
  const host = new URL(start).host, same = u => { try { return new URL(u).host === host; } catch { return false; } };
  // Given a gallery's home page, follow its current exhibition.
  if (!/exhibitions?\/[^/]+/.test(new URL(start).pathname)) {
    const show = linksOf(html, start).find(u => same(u) && /\/exhibitions?\/[^/?#]+\/?$/.test(new URL(u).pathname) && !/\/exhibitions?\/?$/.test(new URL(u).pathname));
    if (show) { url = show; html = await get(show); log(`  following the current exhibition: ${show}`); }
  }
  const links = linksOf(html, url).filter(same);
  const pdf = links.find(u => /\.pdf(\?|$)/i.test(u) && /press|release|pr[-_]/i.test(u)) || links.find(u => /\.pdf(\?|$)/i.test(u));
  const worksIndex = links.find(u => /\/works\/?$/.test(u));
  let workLinks = links.filter(u => /\/works\/.+/.test(u));
  if (!workLinks.length && worksIndex) { try { workLinks = linksOf(await get(worksIndex), worksIndex).filter(u => same(u) && /\/works\/.+/.test(u)); } catch {} }
  workLinks = [...new Set(workLinks)].slice(0, MAX_WORK_PAGES);
  const works = [];
  for (const w of workLinks) {
    try { const h = await get(w); works.push({ url: w, title: titleOf(h), text: textOfHtml(h).slice(0, 900) }); } catch (e) { log(`  works page failed: ${w} (${e.message})`); }
  }
  let release = { url: pdf || url, text: "" };
  if (pdf) { try { release.text = await pdfText(pdf); } catch (e) { log(`  press release PDF failed: ${e.message}`); } }
  const page = textOfHtml(html);
  if (!release.text) release = { url, text: page };
  const images = imagesOf(html, url);
  const t = titleOf(html), fromUrl = decodeURIComponent(new URL(url).pathname.split("/").filter(Boolean).pop() || "").replace(/^\d+-/, "").replace(/-/g, " ");
  return { url, title: /\d{4}/.test(t) && fromUrl ? `${t.split("|")[0].trim()}: ${fromUrl.replace(t.split("|")[0].trim().toLowerCase(), "").trim().replace(/^./, c => c.toUpperCase())}` : t, page: page.slice(0, 12000), release, works, images };
}

async function askJSON(client, system, content, state, role, max = 6000) {
  const messages = [{ role: "user", content }];
  for (let k = 0; k < 2; k++) {
    const msg = await client.create({ model: cfg.models.critic, max_tokens: max, system, messages });
    track(state, msg, role);
    try { return jsonOf(msg); } catch (e) { if (k) throw e; messages.push({ role: "assistant", content: msg.content }, { role: "user", content: "That was not valid JSON. Send the JSON again, complete, with nothing before or after it." }); }
  }
}
// The gut verdict and the score band each allows.
export const VERDICTS = [
  ["This show fucking blows.", 1, 3, "👎"], ["Skip it.", 3.5, 4.5, "👎"], ["It's okay.", 5, 6, "✊"],
  ["Pretty good, actually.", 6.5, 7.5, "👍"], ["Go see it.", 8, 8.5, "👍"], ["Drop everything and go.", 9, 10, "👍👍"],
];
const verdictOf = r => VERDICTS.find(v => v[0].toLowerCase() === String(r.verdict || "").trim().toLowerCase());
const agrees = r => { const v = verdictOf(r); return v && r.score >= v[1] && r.score <= v[2]; };
const words = r => (r.review || []).join(" ").split(/\s+/).filter(Boolean).length;
const slug = s => s.toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/[\s_]+/g, "-").slice(0, 60) || "visit";

async function main() {
  const state = { usage: { input_tokens: 0, output_tokens: 0, searches: 0, fetches: 0, by: {} } };
  log(`Visiting ${START}`);
  const show = await gather(START);
  log(`  ${show.title}: release ${show.release.text.split(/\s+/).length} words, ${show.works.length} works pages, ${show.images.length} pictures found`);
  if (!show.images.length) log("  no pictures found: the review will say it saw none");

  const blocks = [];
  for (const im of show.images.slice(0, MAX_IMAGES)) {
    try { blocks.push({ type: "text", text: `Photograph ${blocks.filter(b => b.type === "image").length + 1}${im.alt ? ` (the page labels it: ${im.alt})` : ""}:` }, await imageBlock(im.url, blocks.length)); }
    catch (e) { log(`  picture skipped: ${im.url} (${e.message})`); }
  }
  const nPics = blocks.filter(b => b.type === "image").length;
  log(`  showing ${nPics} pictures (installation views first)`);

  const query = `${show.title} ${show.release.text.slice(0, 1500)}`;
  const passages = await retrieve(ROOT, query);
  log(`  reading: ${passages.length} passages from ${new Set(passages.map(p => p.title)).size} texts`);

  const system = `${prompt(ROOT, "visit")}\n\nYOUR POSITION PAPER:\n${position(ROOT, "critic")}`;
  const brief = `THE SHOW: ${show.title}\nPage: ${show.url}\n\nTHE PRESS RELEASE (${show.release.url}):\n${show.release.text.slice(0, 14000)}\n\nTHE WORKS LIST (from the gallery's works pages):\n${show.works.map((w, i) => `${i + 1}. ${w.title} <${w.url}>\n${w.text.slice(0, 500)}`).join("\n\n") || "(no works pages found)"}\n\nTHE EXHIBITION PAGE (text):\n${show.page.slice(0, 5000)}\n\nPASSAGES FROM YOUR READING:\n${passages.map(p => `[${p.id}] ${p.title}, p.${p.page}: ${p.text}`).join("\n\n") || "(no reading available; say so)"}\n\nYou are shown ${nPics} photographs from the gallery's pages below. Write the review.`;
  let review = await askJSON(client, system, [{ type: "text", text: brief }, ...blocks], state, "critic: visit");

  // Length, then originality: one rewrite each.
  const n = words(review);
  if (n < 300 || n > 500) {
    log(`  review was ${n} words; sent back once`);
    review = await askJSON(client, system, [{ type: "text", text: `${brief}\n\nYOUR REVIEW (${n} words):\n${JSON.stringify(review)}\n\nThe review must be 300 to 500 words. ${n > 500 ? "Cut it" : "Develop it"}, keeping the argument, the score and the facts. Same JSON shape.` }], state, "critic: visit length");
  }
  if (!agrees(review)) {
    log(`  verdict "${review.verdict}" and score ${review.score} don't agree; sent back once`);
    review = await askJSON(client, system, [{ type: "text", text: `${brief}\n\nYOUR REVIEW:\n${JSON.stringify(review)}\n\nYour verdict must be one of the six, word for word, and your score must sit inside its range: ${VERDICTS.map(v => `"${v[0]}" ${v[1]}–${v[2]}`).join("; ")}. Reread your own review and choose the verdict it actually argues, then the score. Revise the score line to match. Same JSON shape.` }], state, "critic: visit verdict");
    if (!agrees(review)) throw new Error(`verdict and score still disagree (${review.verdict}, ${review.score}); not filed`);
  }
  const has = fromTexts([show.release.text, show.page, ...show.works.map(w => w.text), ...passages.map(p => p.text)]);
  const scan = o => strings(o).map(x => ({ ...check(x.v, has), where: x.p.join(".") }));
  let bad = scan(review).filter(r => !r.ok);
  if (bad.length) {
    log(`  ${bad.length} passages repeated their sources; sent back once`);
    review = await askJSON(client, system, [{ type: "text", text: `Your review repeats its sources word for word here:\n${report(scan(review))}\n\nRewrite those passages in your own words. You may keep one quotation of at most ${QUOTE_MAX} words from the release, in quotation marks. Change nothing else. Same JSON shape.\n\nYOUR REVIEW:\n${JSON.stringify(review)}` }], state, "critic: visit originality");
    bad = scan(review).filter(r => !r.ok);
    if (bad.length) throw new Error(`the review still repeats its sources (${bad.map(b => b.where).join(", ")}); not filed`);
  }

  const cost = costOf(state.usage, cfg.prices_per_million).total_usd;

  const date = new Date().toISOString().slice(0, 10), name = `${date}-${slug(show.title)}`;
  fs.mkdirSync(OUT, { recursive: true });
  const filed = { ...review, show: { title: show.title, url: show.url, release: show.release.url, works: show.works.map(w => ({ title: w.title, url: w.url })), pictures: show.images.slice(0, MAX_IMAGES).map(i => i.url) }, visited: date, words: words(review), reading: passages.map(p => p.title), model: cfg.models.critic, cost_usd: +cost.toFixed(2) };
  fs.writeFileSync(path.join(OUT, name + ".json"), JSON.stringify(filed, null, 2));
  const md = `# ${review.headline}\n\n*${review.dek}*\n\n**${show.title}** · [the gallery's page](${show.url}) · visited through its documentation on ${date}\n\n## ${verdictOf(review)[3]} ${review.verdict}\n\n**${review.score} / 10.** ${review.score_line}\n\n${review.review.join("\n\n")}\n\n---\n\n**Best:** ${review.best}\n\n**Weakest:** ${review.weakest}\n\n**Reading leaned on:** ${(review.leaned_on || []).map(l => `${l.title} (${l.use})`).join("; ") || "none"}\n\n*Written by an AI critic (Second Reading is a fictional magazine) from the gallery's press release, works pages and ${nPics} photographs. Pictures belong to the gallery and the artist and are not reproduced here. ${filed.words} words.*\n`;
  fs.writeFileSync(path.join(OUT, name + ".md"), md);
  writeIndex(OUT);
  log(`  filed ${name}: ${review.score}/10, ${filed.words} words, $${filed.cost_usd}`);
}

function writeIndex(dir) {
  const esc = s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const all = fs.readdirSync(dir).filter(f => f.endsWith(".json")).sort().reverse().map(f => ({ f, ...JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")) }));
  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Second Reading · Visits</title><style>body{font:17px/1.6 Georgia,serif;max-width:40rem;margin:4rem auto;padding:0 1.25rem;color:#1a1a1a}h1{font:600 1rem/1 system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase}article{border-top:1px solid #ddd;padding:2rem 0}h2{font-size:1.5rem;line-height:1.25;margin:.2rem 0}.meta{font:13px system-ui,sans-serif;color:#666}.score{font:600 2.2rem system-ui,sans-serif;float:right;margin-left:1rem}.note{font:13px system-ui,sans-serif;color:#777}.verdict{font:700 1.4rem system-ui,sans-serif;margin:.2rem 0}</style></head><body><h1>Second Reading · Visits</h1><p class="note">Reviews of real exhibitions, written by an AI critic from each gallery's press release, works pages and installation photographs. Second Reading is a fictional magazine.</p>${all.map(r => `<article><div class="score">${esc(r.score)}</div><p class="verdict">${esc((VERDICTS.find(v => v[0] === r.verdict) || [, , , ""])[3])} ${esc(r.verdict || "")}</p><div class="meta">${esc(r.show?.title)} · ${esc(r.visited)} · <a href="${esc(r.show?.url)}">gallery page</a></div><h2>${esc(r.headline)}</h2><p><em>${esc(r.dek)}</em></p><p class="meta">${esc(r.score_line)}</p>${(r.review || []).map(p => `<p>${esc(p)}</p>`).join("")}<p class="meta"><b>Best:</b> ${esc(r.best)}<br><b>Weakest:</b> ${esc(r.weakest)}</p></article>`).join("")}</body></html>`;
  fs.writeFileSync(path.join(dir, "index.html"), html);
}

const client = await makeClient({ mock: false, cfg });
main().catch(e => { console.error("Visit failed:", e.message); process.exit(1); });
