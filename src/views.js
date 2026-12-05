// Installation views: the registrar screenshots the work at three sizes, as galleries credit their photographers.
// Uses Playwright if it is installed (the GitHub workflow installs it); otherwise it skips and says so.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const SIZES = { wide: [1440, 900], laptop: [1280, 800], phone: [390, 844] };

export async function captureViews(workDir, live = "index.html", log = console.log) {
  let chromium;
  try { ({ chromium } = await import("playwright")); } catch { log("  views: Playwright not installed; skipped"); return []; }
  const out = path.join(workDir, "views"); fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch();
  const taken = [];
  try {
    for (const [name, [w, h]] of Object.entries(SIZES)) {
      const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: name === "phone" ? 2 : 1 });
      await page.goto(pathToFileURL(path.join(workDir, live.split("#")[0])).href + (live.includes("#") ? "#" + live.split("#")[1] : ""), { waitUntil: "load", timeout: 30000 }).catch(() => {});
      await page.waitForTimeout(2500);
      await page.screenshot({ path: path.join(out, name + ".png") });
      await page.close(); taken.push(name);
    }
  } finally { await browser.close(); }
  log(`  views: ${taken.join(", ")}`);
  return taken;
}

// The studio loop: what the work looks like to a visitor, as images the artist can look at before it calls the work done.
export async function lookAt(workDir) {
  let chromium;
  try { ({ chromium } = await import("playwright")); } catch { return null; }
  const browser = await chromium.launch(), shots = [];
  try {
    for (const [label, w, h, scrolls] of [["wide, first screen", 1440, 900, [0]], ["wide, further down", 1440, 900, [1.2, 3]], ["phone, first screen", 390, 844, [0]]]) {
      const page = await browser.newPage({ viewport: { width: w, height: h } });
      const errors = []; page.on("pageerror", e => errors.push(e.message));
      await page.goto(pathToFileURL(path.join(workDir, "index.html")).href, { waitUntil: "load", timeout: 30000 }).catch(() => {});
      await page.waitForTimeout(1500);
      for (const sc of scrolls) {
        await page.evaluate(y => window.scrollTo(0, y * innerHeight), sc); await page.waitForTimeout(700);
        shots.push({ label: sc ? `${label} (${sc} screens down)` : label, b64: (await page.screenshot({ type: "jpeg", quality: 70 })).toString("base64"), errors: [...errors] });
      }
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 2).catch(() => false);
      if (overflow) shots.at(-1).errors.push("the page is wider than the screen (sideways scrolling)");
      await page.close();
    }
  } finally { await browser.close(); }
  return shots;
}
