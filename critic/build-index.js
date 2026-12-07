// Builds a reading index from plain-text files: the critic's (default) or the artist's.
//   node critic/build-index.js [corpus dir] [out file]
// Convert PDFs first, e.g.:  for f in critic/corpus/*.pdf; do pdftotext -layout "$f"; done
// Name files "Author - Title.txt". Page breaks (form feeds) from pdftotext become page numbers.
// The corpus and the index hold the texts' words, so both stay private: on R2, never in git.
import fs from "node:fs";
import path from "node:path";
import MiniSearch from "minisearch";

const dir = path.resolve(process.argv[2] || "critic/corpus");
const out = path.resolve(process.argv[3] || "critic/index.json");
const walk = d => fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]) : [];
const files = walk(dir).filter(f => f.endsWith(".txt"));
const docs = [];
for (const f of files) {
  const title = path.basename(f).replace(/\.txt$/, "");
  const pages = fs.readFileSync(f, "utf8").split("\f");
  pages.forEach((pg, pi) => {
    const words = pg.replace(/\s+/g, " ").trim().split(" ");
    for (let i = 0; i < words.length; i += 350) {
      const text = words.slice(i, i + 400).join(" ");
      if (text.length > 200) docs.push({ id: `${docs.length}`, title, page: pi + 1, text });
    }
  });
}
const ms = new MiniSearch({ fields: ["text", "title"], storeFields: ["title", "text", "page"] });
ms.addAll(docs);
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify({ built: new Date().toISOString(), files: files.length, titles: files.map(f => path.basename(f, ".txt")), passages: docs.length, index: ms.toJSON() }));
console.log(`Indexed ${docs.length} passages from ${files.length} texts into ${path.relative(process.cwd(), out)}.`);
