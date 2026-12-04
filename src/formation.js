#!/usr/bin/env node
// Season 0: formation. Each committee member reads its whole corpus in batches, then writes a fixed position paper.
//   node src/formation.js critic        reads critic/index.json passages
//   node src/formation.js museum        downloads MoMA's CC0 exhibitions and collection CSVs; forms the gallerist and the institution
// Papers are filed in archive/formation/ and never revised.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { makeClient, textOf } from "./lib/claude.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, "config/run.json"), "utf8"));
const OUT = path.join(ROOT, "archive", "formation");
fs.mkdirSync(OUT, { recursive: true });
const which = process.argv[2];
const client = await makeClient({ mock: process.argv.includes("--mock"), cfg });

async function say(system, user, max = 2500) {
  const m = await client.create({ model: cfg.models.default, max_tokens: max, system, messages: [{ role: "user", content: user }] });
  return textOf(m);
}
function file(name, text) {
  const f = path.join(OUT, name);
  if (fs.existsSync(f)) throw new Error(`${name} already filed; formation is never revised.`);
  fs.writeFileSync(f, text);
  console.log("filed", f);
}

async function batches(items, size, system, render) {
  const notes = [];
  for (let i = 0; i < items.length; i += size) {
    notes.push(await say(system, render(items.slice(i, i + size)), 1200));
    console.log(`  batch ${i / size + 1}/${Math.ceil(items.length / size)}`);
  }
  return notes;
}

if (which === "critic") {
  const raw = JSON.parse(fs.readFileSync(path.join(ROOT, "critic/index.json"), "utf8"));
  const docs = Object.values(raw.index.storedFields || {});
  const sys = "You are forming as an art critic. Read these passages from your reading list closely. Write notes: what recurs, what you admire, what you reject, and which side you take in any dispute they belong to. Cite titles.";
  const notes = await batches(docs, 40, sys, b => b.map(d => `${d.title} p.${d.page}: ${d.text}`).join("\n\n"));
  fs.writeFileSync(path.join(OUT, "critic-notes.md"), notes.join("\n\n---\n\n"));
  file("critic.md", await say("You are an art critic. From your reading notes, write your position paper of about 2,000 words. You must take sides in the canon's disputes: Greenberg or Rosenberg, Fried or the minimalists, Bishop or Bourriaud, Hickey or Graw. Say what you value, your vocabulary, and what you dismiss. This paper is fixed for the whole run.", notes.join("\n\n").slice(0, 150000), 4000));
} else if (which === "museum") {
  const base = "https://media.githubusercontent.com/media/MuseumofModernArt";
  const get = async u => { for (const x of [u, u.replace("media.githubusercontent.com/media", "raw.githubusercontent.com")]) { const r = await fetch(x); if (r.ok) return r.text(); } throw new Error("could not download " + u); };
  const csv = t => { const rows = []; let row = [], cell = "", q = false; for (let i = 0; i < t.length; i++) { const c = t[i]; if (q) { if (c === '"' && t[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; } else if (c === '"') q = true; else if (c === ",") { row.push(cell); cell = ""; } else if (c === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; } else if (c !== "\r") cell += c; } if (cell || row.length) { row.push(cell); rows.push(row); } const [h, ...rs] = rows; return rs.map(r => Object.fromEntries(h.map((k, i) => [k, r[i]]))); };
  const ex = csv(await get(`${base}/exhibitions/main/MoMAExhibitions1929to1989.csv`));
  // Rows are one per person per show; group them, keeping curators (check column names against the CSV's header if MoMA changes it).
  const grouped = new Map();
  for (const r of ex) { const g = grouped.get(r.ExhibitionID) || { ...r, curators: [] }; if (/curator/i.test(r.ExhibitionRole || "")) g.curators.push(r.DisplayName); grouped.set(r.ExhibitionID, g); }
  const shows = [...grouped.values()];
  const facts = { shows: shows.length, by_decade: shows.reduce((o, r) => { const d = (r.ExhibitionBeginDate || "").slice(-4).slice(0, 3) + "0s"; o[d] = (o[d] || 0) + 1; return o; }, {}) };
  const sysG = "You are forming as a gallerist. Read these exhibition records. Note what kinds of shows get made, how they are titled, who curates, what recurs.";
  const notesG = await batches(shows, 150, sysG, b => b.map(r => `${r.ExhibitionTitle} (${r.ExhibitionBeginDate}) curated by ${r.curators.join(", ") || "n/a"}`).join("\n"));
  file("gallerist.md", await say("You are a gallerist. From your notes and the fact sheet, write your position paper (about 2,000 words): what a programme looks like, how shows are titled and framed, how an artist's story is built. Fixed for the run.", `FACT SHEET: ${JSON.stringify(facts)}\n\nNOTES:\n${notesG.join("\n\n").slice(0, 150000)}`, 4000));
  const col = csv(await get(`${base}/collection/main/Artworks.csv`));
  const by = (k, f) => col.reduce((o, r) => { const v = f(r[k]); if (v) o[v] = (o[v] || 0) + 1; return o; }, {});
  const top = o => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 40);
  const factsI = { works: col.length, acquired_by_decade: by("DateAcquired", v => v && v.slice(0, 3) + "0s"), top_artists: top(by("Artist", v => v)), top_classifications: top(by("Classification", v => v)), credit_kinds: top(by("CreditLine", v => v && v.split(/[,.]/)[0])) };
  const sample = col.filter((_, i) => i % 40 === 0);
  const notesI = await batches(sample, 300, "You are forming as a museum's acquisitions committee. Read these records. Note what gets acquired, when, how it arrives (gift, purchase, fund) and what is absent.", b => b.map(r => `${r.Title} | ${r.Artist} | ${r.Date} | ${r.Classification} | acquired ${r.DateAcquired} | ${r.CreditLine}`).join("\n"));
  file("institution.md", await say("You are a museum institution. From your notes and the counted fact sheet, write your collecting policy as a position paper (about 2,000 words): what lasts, what you keep, what you pass on, and why. Fixed for the run.", `FACT SHEET (counted by code): ${JSON.stringify(factsI)}\n\nNOTES:\n${notesI.join("\n\n").slice(0, 150000)}`, 4000));
} else {
  console.log("usage: node src/formation.js critic|museum");
}
