#!/usr/bin/env node
// Season 0: formation. Each committee member reads its whole corpus in batches, then writes a fixed position paper.
//   node src/formation.js critic        reads critic/index.json passages
//   node src/formation.js museum        downloads MoMA's CC0 exhibitions and collection CSVs; forms the gallerist and the institution
// Papers are filed in archive/formation/ and never revised.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { makeClient, textOf } from "./lib/claude.js";
import { check, fingerprints, fromTexts, withdraw, QUOTE_MAX } from "./originality.js";

// No plagiarism in what formation writes: rewrite once in its own words, then withdraw sentences still too close.
// hasFor(text) gives the fingerprint test for that text (so a rewrite is checked afresh).
async function ownWords(text, hasFor, system, max, model) {
  let o = check(text, hasFor(text));
  if (o.ok) return { text, rewritten: false, withdrawn: 0 };
  const again = await say(system + `\nWrite entirely in your own words. Quote at most ${QUOTE_MAX} words, in quotation marks, attributed, at most once per source.`, `These passages of your text repeat the reading word for word:\n${[...o.copied, ...o.long_quotes].map(c => `- "${c}"`).join("\n")}\n\nRewrite them in your own words and return the whole text.\n\n${text}`, max, model);
  const has = hasFor(again);
  o = check(again, has);
  return { text: o.ok ? again : withdraw(again, has), rewritten: true, withdrawn: o.ok ? 0 : o.copied.length + o.long_quotes.length };
}

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, "config/run.json"), "utf8"));
const OUT = path.join(ROOT, "archive", "formation");
fs.mkdirSync(OUT, { recursive: true });
const which = process.argv[2];
const client = await makeClient({ mock: process.argv.includes("--mock"), cfg });

async function say(system, user, max = 2500, model = cfg.models.default) {
  const m = await client.create({ model, max_tokens: max, system, messages: [{ role: "user", content: user }] });
  if (m.stop_reason === "max_tokens") console.log(`  warning: a reply was cut off at ${max} tokens`);
  return textOf(m);
}
function file(name, text) {
  const f = path.join(OUT, name);
  if (fs.existsSync(f)) {
    // Once the run starts, formation is never revised. Before it, FORMATION_REPLACE=yes supersedes a paper, keeping the old one.
    if (process.env.FORMATION_REPLACE !== "yes") throw new Error(`${name} already filed; formation is never revised.`);
    const old = path.join(OUT, "superseded", `${new Date().toISOString().slice(0, 10)}-${name}`);
    fs.mkdirSync(path.dirname(old), { recursive: true }); fs.renameSync(f, old);
    console.log(`  superseded ${name} (kept at ${path.relative(OUT, old)})`);
  }
  fs.writeFileSync(f, text);
  console.log("filed", f);
}

async function batches(items, size, system, render) {
  const notes = [];
  for (let i = 0; i < items.length; i += size) {
    notes.push(await say(system, render(items.slice(i, i + size)), 3000));
    console.log(`  batch ${i / size + 1}/${Math.ceil(items.length / size)}`);
  }
  return notes;
}

const PAPERS = {
  critic: { index: "critic/index.json", model: cfg.models.critic,
    notes: "You are forming as an art critic. Read these passages from your reading list closely. Write notes: what recurs, what you admire, what you reject, and which side you take in any dispute they belong to. Cite titles.",
    paper: "You are an art critic. From your reading notes, write your position paper of about 2,500 words. You must take sides in the canon's disputes: Greenberg or Rosenberg, Fried or the minimalists, Bishop or Bourriaud, Hickey or Graw, and on art made with or by machines. Say what you value, your vocabulary, the writers you argue with, and what you dismiss. Paraphrase; quote at most a few words from any source. This paper is fixed for the whole run." },
  artist: { index: "artist/index.json", model: cfg.models.maker, second: "critic/index.json",
    notes2: "You are an artist whose medium is research, reading the critics who will judge your work. For this text, note in your own words what it argues, what it would demand of a research-based or machine-made work, and what you would take or resist as a maker. Cite the title.",
    notes: "You are forming as an artist whose medium is research. Read these passages by artists and writers whose work is built from records, archives and following leads. Write notes: their methods, what they refuse, how they present what they found, and what you would take or reject. Cite titles.",
    paper: "You are an AI artist whose medium is research, about to begin a twelve-week run. From your reading notes and your four positions (on reading, machine images, circulation and records), write your position paper of about 2,500 words: your method, what you believe a work owes its sources, what you refuse to do, which of these artists and writers you follow and where you part from them, and the kind of claim you are willing to make. Paraphrase; quote at most a few words from any source. This paper is fixed for the whole run." }
};
if (PAPERS[which]) {
  const P = PAPERS[which];
  const raw = JSON.parse(fs.readFileSync(path.join(ROOT, P.index), "utf8"));
  let docs = Object.values(raw.index.storedFields || {});
  // A second shelf: the artist also reads the critics, weighted below its own reading in the paper.
  const second = P.second && fs.existsSync(path.join(ROOT, P.second)) ? Object.values(JSON.parse(fs.readFileSync(path.join(ROOT, P.second), "utf8")).index.storedFields || {}).map(d => ({ ...d, title: "[criticism] " + d.title })) : [];
  if (second.length) console.log(`  second shelf: ${second.length} passages of criticism`);
  docs = docs.concat(second);
  const byTitle = docs.reduce((m, d) => ((m[d.title] ||= []).push(d), m), {});
  const titles = Object.keys(byTitle).sort();
  console.log(`${which}: ${docs.length} passages from ${titles.length} texts`);
  if (!docs.length) { console.log(`No reading found for the ${which}: upload PDFs to committee-private/${which}/pdfs/ first. Nothing written.`); process.exit(0); }
  // Book by book, several at once; each book's notes are saved as they finish, so a run that times out resumes where it stopped.
  const dir = path.join(ROOT, which, "private", "notes");
  fs.mkdirSync(dir, { recursive: true });
  const slug = t => t.replace(/[^\w.-]+/g, "_").slice(0, 120);
  const todo = titles.filter(t => !fs.existsSync(path.join(dir, slug(t) + ".md")));
  console.log(`  ${titles.length - todo.length} texts already noted; ${todo.length} to read`);
  const CONC = Number(process.env.FORMATION_CONCURRENCY || 6);
  let done = 0;
  async function readText(t) {
    const ps = byTitle[t].sort((a, b) => a.page - b.page || Number(a.id) - Number(b.id));
    const chunks = [];
    const sys = t.startsWith("[criticism] ") && P.notes2 ? P.notes2 : P.notes;
    for (let i = 0; i < ps.length; i += 60) chunks.push(await say(sys, ps.slice(i, i + 60).map(d => `${d.title} p.${d.page}: ${d.text}`).join("\n\n"), 3000));
    // Condense a long book's notes so every text weighs the same in the final paper, whatever its length.
    const note = chunks.length > 2 ? await say(`${P.notes}\nCondense these notes on one text into one page: its argument, what you take, what you reject, and the disputes it belongs to. Keep page references.`, `TEXT: ${t}\n\n${chunks.join("\n\n")}`, 3000) : chunks.join("\n\n");
    const book = fromTexts(ps.map(d => d.text));
    const clean = await ownWords(note, () => book, P.notes, 3500);
    fs.writeFileSync(path.join(dir, slug(t) + ".md"), `# ${t}\n\n${clean.text}\n`);
    console.log(`  ${++done}/${todo.length} ${t}`);
  }
  const queue = [...todo];
  await Promise.all(Array.from({ length: CONC }, async () => { while (queue.length) { const t = queue.shift(); try { await readText(t); } catch (e) { console.log(`  could not read ${t}: ${e.message}`); } } }));
  const notes = titles.map(t => path.join(dir, slug(t) + ".md")).filter(f => fs.existsSync(f)).map(f => fs.readFileSync(f, "utf8"));
  // The notes paraphrase and quote the reading, so they stay private (uploaded to R2 by the workflow), never in git.
  const own = notes.filter(n => !n.startsWith("# [criticism] ")), crit = notes.filter(n => n.startsWith("# [criticism] "));
  const body = crit.length ? `YOUR OWN SHELF (weigh this first: it is your formation):\n${own.join("\n\n").slice(0, 400000)}\n\nTHE CRITICS' SHELF (read second, for the arguments you will meet; take from it, but do not let it set your method):\n${crit.join("\n\n").slice(0, 200000)}` : `NOTES, ONE PER TEXT:\n${notes.join("\n\n").slice(0, 600000)}`;
  const m = await client.create({ model: P.model || cfg.models.default, max_tokens: 8000, system: P.paper, messages: [{ role: "user", content: `TITLES READ (${titles.length}): ${titles.join("; ")}\n\n${body}` }] });
  // Check the paper against the whole reading without holding it all in memory: keep only the paper's own fingerprints, then scan the corpus for them.
  const corpusHas = txt => { const mine = new Set(fingerprints(txt)), shared = new Set(); for (const d of docs) for (const h of fingerprints(d.text)) if (mine.has(h)) shared.add(h); return h => shared.has(h); };
  const res = await ownWords(textOf(m), corpusHas, P.paper, 8000, P.model);
  console.log(`  originality: ${res.rewritten ? "rewritten once" : "clean"}${res.withdrawn ? `, ${res.withdrawn} passages withdrawn` : ""}`);
  file(`${which}.md`, res.text);
} else if (which === "museum") {
  const base = "https://media.githubusercontent.com/media/MuseumofModernArt";
  const get = async u => { for (const x of [u, u.replace("media.githubusercontent.com/media", "raw.githubusercontent.com")]) { const r = await fetch(x); if (r.ok) return r.text(); } throw new Error("could not download " + u); };
  const csv = t => { const rows = []; let row = [], cell = "", q = false; for (let i = 0; i < t.length; i++) { const c = t[i]; if (q) { if (c === '"' && t[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; } else if (c === '"') q = true; else if (c === ",") { row.push(cell); cell = ""; } else if (c === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; } else if (c !== "\r") cell += c; } if (cell || row.length) { row.push(cell); rows.push(row); } const [h, ...rs] = rows; return rs.map(r => Object.fromEntries(h.map((k, i) => [k, r[i]]))); };
  const ex = csv(await get(`${base}/exhibitions/master/MoMAExhibitions1929to1989.csv`));
  // Rows are one per person per show; group them, keeping curators (check column names against the CSV's header if MoMA changes it).
  const grouped = new Map();
  for (const r of ex) { const g = grouped.get(r.ExhibitionID) || { ...r, curators: [] }; if (/curator/i.test(r.ExhibitionRole || "")) g.curators.push(r.DisplayName); grouped.set(r.ExhibitionID, g); }
  const shows = [...grouped.values()];
  const facts = { shows: shows.length, by_decade: shows.reduce((o, r) => { const d = (r.ExhibitionBeginDate || "").slice(-4).slice(0, 3) + "0s"; o[d] = (o[d] || 0) + 1; return o; }, {}) };
  const sysG = "You are forming as a gallerist. Read these exhibition records. Note what kinds of shows get made, how they are titled, who curates, what recurs.";
  const notesG = await batches(shows, 150, sysG, b => b.map(r => `${r.ExhibitionTitle} (${r.ExhibitionBeginDate}) curated by ${r.curators.join(", ") || "n/a"}`).join("\n"));
  file("gallerist.md", await say("You are the gallerist of space, a fictional gallery in The Committee. You have studied one real museum's published exhibition record (MoMA, 1929 to 1989) as a reference; you are not that museum and never speak as it. From your notes and the fact sheet, write your position paper (about 2,000 words): what a programme looks like, how shows are titled and framed, how an artist's story is built. Refer to the museum by name, in the third person. Fixed for the run.", `FACT SHEET: ${JSON.stringify(facts)}\n\nNOTES:\n${notesG.join("\n\n").slice(0, 150000)}`, 8000, cfg.models.gallerist || cfg.models.default));
  const col = csv(await get(`${base}/collection/main/Artworks.csv`));
  const by = (k, f) => col.reduce((o, r) => { const v = f(r[k]); if (v) o[v] = (o[v] || 0) + 1; return o; }, {});
  const top = o => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 40);
  const factsI = { works: col.length, acquired_by_decade: by("DateAcquired", v => v && v.slice(0, 3) + "0s"), top_artists: top(by("Artist", v => v)), top_classifications: top(by("Classification", v => v)), credit_kinds: top(by("CreditLine", v => v && v.split(/[,.]/)[0])) };
  const sample = col.filter((_, i) => i % 40 === 0);
  const notesI = await batches(sample, 300, "You are forming as a museum's acquisitions committee. Read these records. Note what gets acquired, when, how it arrives (gift, purchase, fund) and what is absent.", b => b.map(r => `${r.Title} | ${r.Artist} | ${r.Date} | ${r.Classification} | acquired ${r.DateAcquired} | ${r.CreditLine}`).join("\n"));
  file("institution.md", await say("You are the institution in The Committee: a fictional museum that decides each season whether to acquire the artist's work. You have studied one real museum's published collection data (MoMA's, counted below) as a reference for how a serious collection is shaped; it is not your collection, and you never speak as MoMA or claim its holdings. Refer to it by name, in the third person, as evidence. From your notes and the fact sheet, write your collecting policy as a position paper (about 2,000 words): what lasts, what you keep, what you pass on, and why, including how you judge works made by an AI, online, from research. Fixed for the run.", `FACT SHEET (counted by code): ${JSON.stringify(factsI)}\n\nNOTES:\n${notesI.join("\n\n").slice(0, 150000)}`, 8000, cfg.models.institution || cfg.models.default));
} else {
  console.log("usage: node src/formation.js critic|artist|museum");
}
