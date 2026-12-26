// Installation views: the registrar screenshots the work at three sizes, as galleries credit their photographers.
// Uses Playwright if it is installed (the GitHub workflow installs it); otherwise it skips and says so.
import fs from "node:fs";
import path from "node:path";
import http from "node:http";

// Bug fix (proof run 7): pages opened as file:// can't fetch() their own data, so screenshots showed a work's fallback
// (19 of 40 rows). Serve the work folder over a local web server for every screenshot instead.
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".csv": "text/csv", ".txt": "text/plain", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif", ".webp": "image/webp", ".geojson": "application/json", ".webm": "video/webm", ".mp4": "video/mp4" };
export async function serve(dir) {
  const root = path.resolve(dir);
  const server = http.createServer((req, res) => {
    const rel = decodeURIComponent(new URL(req.url, "http://x").pathname).replace(/^\/+/, "") || "index.html";
    const f = path.resolve(root, rel);
    if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { "Content-Type": TYPES[path.extname(f).toLowerCase()] || "application/octet-stream" });
    fs.createReadStream(f).pipe(res);
  });
  await new Promise(r => server.listen(0, "127.0.0.1", r));
  return { url: p => `http://127.0.0.1:${server.address().port}/${p}`, close: () => new Promise(r => server.close(r)) };
}

const SIZES = { wide: [1440, 900], laptop: [1280, 800], phone: [390, 844] };

export async function captureViews(workDir, live = "index.html", log = console.log) {
  let chromium;
  try { ({ chromium } = await import("playwright")); } catch { log("  views: Playwright not installed; skipped"); return []; }
  const out = path.join(workDir, "views"); fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch(), site = await serve(workDir);
  const taken = [];
  try {
    for (const [name, [w, h]] of Object.entries(SIZES)) {
      const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: name === "phone" ? 2 : 1 });
      await page.goto(site.url(live), { waitUntil: "load", timeout: 30000 }).catch(() => {});
      await page.waitForTimeout(2500);
      await page.screenshot({ path: path.join(out, name + ".png") });
      await page.close(); taken.push(name);
    }
  } finally { await browser.close(); await site.close(); }
  log(`  views: ${taken.join(", ")}`);
  return taken;
}

// The studio loop: what the work looks like to a visitor, as images the artist can look at before it calls the work done.
export async function lookAt(workDir) {
  let chromium;
  try { ({ chromium } = await import("playwright")); } catch { return null; }
  const browser = await chromium.launch(), shots = [], site = await serve(workDir);
  try {
    for (const [label, w, h, scrolls] of [["wide, first screen", 1440, 900, [0]], ["wide, further down", 1440, 900, [1.2, 3, 5]], ["phone, first screen", 390, 844, [0]]]) {
      const page = await browser.newPage({ viewport: { width: w, height: h } });
      const errors = []; page.on("pageerror", e => errors.push(e.message));
      await page.goto(site.url("index.html"), { waitUntil: "load", timeout: 30000 }).catch(() => {});
      await page.waitForTimeout(1500);
      for (const sc of scrolls) {
        await page.evaluate(y => window.scrollTo(0, y * innerHeight), sc); await page.waitForTimeout(700);
        shots.push({ label: sc ? `${label} (${sc} screens down)` : label, b64: (await page.screenshot({ type: "jpeg", quality: 70 })).toString("base64"), errors: [...errors] });
      }
      // Before the run: works built on interaction were judged only by their first state. On the wide screen, try up to
      // three of the page's own controls (buttons, toggles, sliders, same-page links) and look after each.
      if (label === "wide, first screen") {
        const controls = await page.$$('button, [role="button"], summary, a[href^="#"]:not([href="#"]), select, input[type="range"], [tabindex="0"]');
        let tried = 0;
        for (const el of controls) {
          if (tried >= 3) break;
          try {
            if (!(await el.isVisible())) continue;
            const name = ((await el.innerText().catch(() => "")) || (await el.getAttribute("aria-label")) || (await el.evaluate(e => e.tagName.toLowerCase()))).trim().slice(0, 40);
            const tag = await el.evaluate(e => e.tagName.toLowerCase() + (e.type ? ":" + e.type : ""));
            await el.scrollIntoViewIfNeeded({ timeout: 2000 });
            if (tag === "select") { const opts = await el.evaluate(e => [...e.options].map(o => o.value)); if (opts.length > 1) await el.selectOption(opts.at(-1)); }
            else if (tag === "input:range") { await el.evaluate(e => { e.value = e.max || 100; e.dispatchEvent(new Event("input", { bubbles: true })); e.dispatchEvent(new Event("change", { bubbles: true })); }); }
            else await el.click({ timeout: 2000 });
            await page.waitForTimeout(900);
            shots.push({ label: `wide, after using "${name}" (${tag})`, b64: (await page.screenshot({ type: "jpeg", quality: 70 })).toString("base64"), errors: [...errors] });
            tried++;
          } catch { /* a control that can't be used; try the next */ }
        }
        await page.evaluate(() => window.scrollTo(0, 0)).catch(() => {});
      }
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 2).catch(() => false);
      if (overflow) shots.at(-1).errors.push("the page is wider than the screen (sideways scrolling)");
      await page.close();
    }
  } finally { await browser.close(); await site.close(); }
  return shots;
}
