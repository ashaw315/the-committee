#!/usr/bin/env node
// Runs one step of a season, a whole week, or whatever today's date calls for.
//   node src/run.js --season 1 --step 0      one step (0 roll + Day 1, 1..4 Days 2..5, 5 statement + build, 6 committee)
//   node src/run.js --season 1 --all         the whole week, back to back (each dig day its own session)
//   node src/run.js --seasons 1-12           the whole piece, every season back to back
//   node src/run.js --auto                   the step for today, from config start_date (used by the GitHub Action)
//   --mock                                   scripted agents, no network, for tests
//   --out DIR                                write archive/ and site/ under DIR instead of the repo
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Archive, freshState } from "./lib/archive.js";
import { makeClient } from "./lib/claude.js";
import { roll as doRoll } from "./roll.js";
import { session } from "./dig.js";
import { applyWrench } from "./wrench.js";
import { doors, doorOrder, primarySample } from "./roll.js";
import { rng } from "./lib/rng.js";
import { curatorVisit, statement, day7, nextSusceptibility } from "./committee.js";
import { make } from "./make.js";
import { measures, writeData, writePlainList } from "./registrar.js";
import { buildSites } from "./sites.js";
import { scorecard } from "./scorecard.js";
import { fits, spentSoFar, writeStatus, alert, explain, stepDone } from "./status.js";
import { captureViews } from "./views.js";
import { r2Ready, publishMedia, get as r2get, BUCKETS } from "./lib/r2.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const flag = n => args.includes("--" + n);
const opt = n => { const i = args.indexOf("--" + n); return i >= 0 ? args[i + 1] : undefined; };
const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, "config/run.json"), "utf8"));
const OUT = opt("out") ? path.resolve(opt("out")) : ROOT;
const proof = OUT !== ROOT;
if (OUT !== ROOT && !fs.existsSync(path.join(OUT, "site", "kit"))) { fs.mkdirSync(path.join(OUT, "site"), { recursive: true }); fs.cpSync(path.join(ROOT, "site", "kit"), path.join(OUT, "site", "kit"), { recursive: true }); }
const mock = flag("mock");
const log = (...a) => console.log(...a);

function today() {
  const start = new Date(cfg.start_date + "T00:00:00Z");
  const days = Math.floor((Date.now() - start) / 864e5);
  if (days < 0) return null;
  const season = Math.floor(days / cfg.days_per_season) + 1;
  if (season > cfg.seasons) return null;
  return { season, step: days % cfg.days_per_season };
}

// Everything owed up to today: an unfinished previous season first, then this season's steps up to today's.
function owedSteps(t) {
  const out = [];
  for (let s = Math.max(1, t.season - 1); s <= t.season; s++) {
    const last = s < t.season ? 6 : t.step;
    for (let n = 0; n <= last; n++) if (!stepDone(OUT, s, n)) out.push({ season: s, step: n });
  }
  return out;
}

function previousSeasons(season) {
  return Archive.seasons(OUT).filter(n => n < season).map(n => ({
    season: n,
    door: Archive.load(OUT, n, "roll.json")?.door,
    wrench: Archive.load(OUT, n, "roll.json")?.wrench,
    constraint: Archive.load(OUT, n, "roll.json")?.constraint,
    presentation: Archive.load(OUT, n, "roll.json")?.presentation,
    work: Archive.load(OUT, n, "work.json"),
    gallerist: Archive.load(OUT, n, "committee.json")?.gallerist,
    critic: Archive.load(OUT, n, "committee.json")?.critic,
    institution: Archive.load(OUT, n, "committee.json")?.institution,
    next_susceptibility: Archive.load(OUT, n, "measures.json")?.next_susceptibility,
    statement: Archive.load(OUT, n, "statement.json")
  }));
}

function extrasFor(prev) {
  const last = prev.at(-1);
  // Before the run: the artist hears the whole reception, not one paragraph (and the critic writes a headline, not a title).
  const c = last?.critic;
  const reception = last ? `Second Reading: "${c?.headline || c?.title || ""}". Verdict: ${c?.gut || c?.verdict || "?"}\n${(c?.review || []).join("\n").slice(0, 5000)}\nBest: ${c?.best || ""}\nWeakest: ${c?.weakest || ""}` : "";
  const earlier = prev.map(p => `Season ${p.season}: ${p.work?.title || "?"}: argued from position ${p.statement?.position ?? "?"}. Claim: ${p.statement?.claim || p.statement?.title || ""}`).join("\n");
  return { reception, earlier };
}

async function step(client, season, n) {
  const A = new Archive(OUT, season);
  const prev = previousSeasons(season);
  let state = A.state() || freshState(season, cfg);
  if (prev.at(-1)?.next_susceptibility != null && !A.state()) state.susceptibility = prev.at(-1).next_susceptibility;
  // Bug fix (proof run 2): a crash before the state was first saved left only roll.json; a resume rebuilds from it.
  if (!state.roll && n > 0) { const filed = Archive.load(OUT, season, "roll.json"); if (filed) { state.roll = filed; log("  resumed from the filed roll"); } }
  const siteDir = path.join(OUT, "site", "work", `S${String(season).padStart(2, "0")}`);
  if (n === 6 && !mock && r2Ready() && !fs.existsSync(path.join(ROOT, "critic/index.json"))) {
    try { log(`  critic's reading: ${await r2get(BUCKETS.private, "critic/index.json", path.join(ROOT, "critic/index.json")) ? "fetched from R2" : "not on R2 yet"}`); }
    catch (e) { log(`  critic's reading: could not fetch (${e.message})`); }
  }
  (state.dates ||= {})[n] = new Date().toISOString();
  const d = state.dates, fmt = x => x ? new Date(x).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "America/New_York" }) : null, dates = { research_from: fmt(d[0]), research_to: fmt(d[4] || d[n]), opened: fmt(d[6] || d[5]) };
  const extras = extrasFor(prev);
  log(`Season ${season}, step ${n}`);

  if (n === 0) {
    let roll = A.read("roll.json") || await doRoll({ root: ROOT, season, cfg, archive: A, mock, previous: prev });
    state.roll = roll; log(`  rolled: ${roll.door} -> ${roll.item.title} | card: ${roll.constraint.name} | chaos dial ${roll.presentation.chaos_dial}`);
    await session({ client, root: ROOT, cfg, state, roll, day: 1, extras, mediaDir: siteDir, log });
    if (state.rejected_roll && !A.has("roll_rejected.json")) {
      fs.renameSync(A.file("roll.json"), A.file("roll_rejected.json"));
      roll = await doRoll({ root: ROOT, season, cfg, archive: A, mock, previous: prev });
      state.roll = roll; state.days_done = []; log(`  roll rejected; re-rolled: ${roll.item.title}`);
      await session({ client, root: ROOT, cfg, state, roll, day: 1, extras, mediaDir: siteDir, log });
    }
  } else if (n >= 1 && n <= 4) {
    const day = n + 1;
    if (state.roll.wrench && state.roll.wrench.day === day && !state.wrench && !mock) {
      const w = await applyWrench({ state, roll: state.roll, root: ROOT, cfg, doors, doorOrder, primarySample, R: rng((state.roll.seed ^ 0x5eed) >>> 0), day });
      log(w ? `  a wrench struck: ${w.type.replace(/_/g, " ")}` : "  the wrench missed (nothing to strike)");
    }
    if (day === 3 && !state.visit) { state.visit = await curatorVisit({ client, root: ROOT, cfg, state, roll: state.roll }); log("  curator visited"); }
    if (!state.stopped) await session({ client, root: ROOT, cfg, state, roll: state.roll, day, extras: { ...extras, day, visit: day === 3 ? state.visit.exchanges.map(e => `${e.speaker}: ${e.text}`).join("\n") + (state.visit.taken_on_board ? `\nYou said you would take on board: ${state.visit.taken_on_board}` : "") : "" }, mediaDir: siteDir, log });
    else log(`  dig already stopped on Day ${state.stopped.day}: ${state.stopped.why}`);
  } else if (n === 5) {
    // Bug fix (proof run 4): a build that failed after the statement was filed must resume from the filed statement.
    let st = Archive.load(OUT, season, "statement.json");
    if (st) log("  resumed from the filed statement");
    else { st = await statement({ client, root: ROOT, cfg, state, roll: state.roll, previous: prev, log }); A.file_once("statement.json", st); }
    const payload = { season, dates, roll: state.roll, first_notice: state.first_notice, question: state.question, cards: state.cards, strings: state.strings, trail: state.trail, hypotheses: state.hypotheses, jumps: state.jumps || [], media: state.media || [], statement: st, visit: state.visit };
    writeData(siteDir, payload);
    const work = await make({ client, root: ROOT, cfg, state, roll: state.roll, statementDoc: st, outDir: siteDir, previous: prev, mock, log });
    A.file_once("work.json", { ...work, variants: [{ v: 1, at: new Date().toISOString(), note: "First version." }] });
    writePlainList(siteDir, payload);
    A.saveState(state);
    if (!mock) await captureViews(siteDir, work.live_window || "index.html", log);
    if (!mock) await publishMedia(siteDir, `S${String(season).padStart(2, "0")}`, log).catch(e => log(`  media upload failed, kept in the repo: ${e.message}`));
    buildSites(OUT, path.join(OUT, "site"), cfg);
    log(`  built: ${work.title} (${work.files.length} files)`);
  } else if (n === 6) {
    const st = A.read("statement.json"), work = A.read("work.json");
    const committee = await day7({ client, root: ROOT, cfg, state, roll: state.roll, statementDoc: st, work, previous: prev, workDir: siteDir, look: !mock });
    A.file_once("committee.json", { visit: state.visit, ...committee });
    const m = measures(state);
    m.next_susceptibility = nextSusceptibility(state.susceptibility, committee.critic);
    A.file_once("measures.json", m);
    A.file_once("wall.json", { cards: state.cards, strings: state.strings, hypotheses: state.hypotheses, leads: state.leads, trail: state.trail });
    const payload = { season, dates, roll: state.roll, first_notice: state.first_notice, question: state.question, cards: state.cards, strings: state.strings, trail: state.trail, hypotheses: state.hypotheses, jumps: state.jumps || [], media: state.media || [], statement: st, visit: state.visit, committee: { visit: state.visit, ...committee }, work };
    writeData(siteDir, payload);
    writePlainList(siteDir, payload);
    A.saveState(state);
    buildSites(OUT, path.join(OUT, "site"), cfg);
    log(`  committee: ${committee.critic.gut || committee.critic.verdict}; susceptibility ${state.susceptibility} -> ${m.next_susceptibility}`);
    const sc = scorecard(OUT, season, cfg); log(sc.failing.length ? `  scorecard: failing ${sc.failing.join(", ")}` : "  scorecard: all checked layers pass");
  }
  A.saveState(state);
}

async function main() {
  const client = await makeClient({ mock, cfg });
  if (OUT !== ROOT) { fs.mkdirSync(path.join(OUT, "site", "kit"), { recursive: true }); fs.copyFileSync(path.join(ROOT, "site/kit/kit.js"), path.join(OUT, "site/kit/kit.js")); }
  if (flag("auto")) {
    const t = today();
    if (!t) { log("Nothing scheduled today (before start_date or after the last season)."); return; }
    // After the-product's loop: run every step that is owed, not only today's. A morning that failed (an outage, a
    // spending limit) is made up the next morning, in order, before today's step, instead of being skipped.
    const owed = owedSteps(t);
    if (!owed.length) { writeStatus(OUT, `Season ${t.season}, step ${t.step}: already done.`); return; }
    if (owed.length > 1) log(`Catching up: ${owed.map(o => `S${o.season} step ${o.step}`).join(", ")}`);
    const max = cfg.catch_up_max ?? 5;
    for (const o of owed.slice(0, max)) {
      const room = fits(OUT, cfg, o.step);
      if (!room.ok) {
        const msg = `Paused at the spend ceiling: $${room.spent} spent of $${room.ceiling}; Season ${o.season} step ${o.step} would need about $${room.est}.`;
        writeStatus(OUT, msg);
        if (!proof) await alert("paused at the spend ceiling", `${msg}\n\nRaise budget.run_usd in config/run.json (and the Anthropic workspace limit if needed). The next morning's run catches up on its own.`);
        return;
      }
      try { await step(client, o.season, o.step); }
      catch (e) {
        const x = explain(e);
        writeStatus(OUT, `FAILED at Season ${o.season} step ${o.step}: ${x.why}`);
        if (!proof) await alert(`Season ${o.season}, step ${o.step} failed`, `What happened: ${x.why}\n\nWhat to do: ${x.fix}\n\nSteps still owed: ${owed.map(q => `Season ${q.season} step ${q.step}`).join(", ")}.`);
        throw e;
      }
    }
    const left = owedSteps(t);
    if (left.length) {
      writeStatus(OUT, `Behind: ${left.length} steps still owed (${left.map(o => `S${o.season} step ${o.step}`).join(", ")}); the next run continues.`);
      if (!proof) await alert("behind schedule", `The run caught up as far as it could this morning. Still owed: ${left.map(o => `Season ${o.season} step ${o.step}`).join(", ")}. The next morning's run continues.`);
    } else writeStatus(OUT, `Season ${t.season}, step ${t.step}: done. Spent so far $${spentSoFar(OUT, cfg)}.`);
  } else {
    // --seasons 1-12 runs several whole seasons back to back: the full piece, compressed into hours.
    const range = opt("seasons");
    const seasons = range ? (([a, b]) => Array.from({ length: (b ?? a) - a + 1 }, (_, i) => a + i))(range.split("-").map(Number)) : [Number(opt("season") || 1)];
    const st = String(opt("step") || 0), [s0, s1] = st.split("-").map(Number);
    const steps = flag("all") || range ? [0, 1, 2, 3, 4, 5, 6] : Array.from({ length: (s1 ?? s0) - s0 + 1 }, (_, i) => s0 + i);
    for (const season of seasons) for (const s of steps) await step(client, season, s);
  }
}
main().catch(e => { console.error(e); process.exit(1); });
