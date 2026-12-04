// Builds the critic's reading index from plain-text files in critic/corpus/.
// Convert PDFs first, e.g.:  for f in critic/corpus/*.pdf; do pdftotext -layout "$f"; done
// Name files "Author - Title.txt". Page breaks (form feeds) from pdftotext become page numbers.
// The corpus stays private (gitignored); only the index is committed, and public output paraphrases.
import fs from "node:fs";
import path from "node:path";
import MiniSearch from "minisearch";

const dir = path.resolve("critic/corpus");
const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => f.endsWith(".txt")) : [];
const docs = [];
for (const f of files) {
  const title = f.replace(/\.txt$/, "");
  const pages = fs.readFileSync(path.join(dir, f), "utf8").split("\f");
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
fs.writeFileSync(path.resolve("critic/index.json"), JSON.stringify({ built: new Date().toISOString(), files: files.length, passages: docs.length, index: ms.toJSON() }));
console.log(`Indexed ${docs.length} passages from ${files.length} texts.`);
