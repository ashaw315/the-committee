// Free check: screenshot a filed work through the local server and report what the visitor's view contains.
import { lookAt } from "./views.js";
const dir = process.argv[2];
const shots = await lookAt(dir);
if (!shots?.length) { console.log("FAIL: no screenshots"); process.exit(1); }
for (const s of shots) console.log(`${s.label} | ${Math.round(s.b64.length * 0.75 / 1024)} KB | errors: ${s.errors.join("; ") || "none"}`);
const { inspect } = await import("./views.js");
const found = await inspect(dir);
console.log(`opening check: ${found?.length ?? "n/a"} problems`);
for (const p of found || []) console.log(`  - ${p}`);
