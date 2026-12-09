// Free check: open every door once from wherever this runs (GitHub's runners), without calling any model.
import fs from "node:fs";
import { doors, primarySample } from "./roll.js";
import { rng, newSeed } from "./lib/rng.js";
const cfg = JSON.parse(fs.readFileSync(new URL("../config/run.json", import.meta.url)));
let bad = 0;
for (const d of ["wikipedia_random", "aic_object", "met_object", "cleveland_object", "museum_object", "gov_dataset", "todays_news"]) {
  try {
    const item = await doors[d](rng(newSeed()), cfg.user_agent);
    const door = /object/.test(d) ? "museum_object" : d;
    let sample = "";
    try { const p = await primarySample(door, item, cfg.user_agent, 2000); sample = p ? `${p.what}, ${p.text.length} chars` : "no primary material"; } catch (e) { sample = `primary material failed: ${e.message}`; }
    console.log(`ok   ${d}: ${item.title?.slice(0, 70)} | ${sample}`);
  } catch (e) { bad++; console.log(`FAIL ${d}: ${e.message}`); }
}
process.exit(bad ? 1 : 0);
