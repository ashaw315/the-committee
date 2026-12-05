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
