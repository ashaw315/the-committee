// Runs two full mock seasons offline and checks the archive, the guards and the site.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { checkPage } from "../src/make.js";
import { applyWallTool } from "../src/dig.js";
import { freshState } from "../src/lib/archive.js";

const out = path.resolve(".mock-test");
fs.rmSync(out, { recursive: true, force: true });
for (const s of [1, 2]) execFileSync("node", ["src/run.js", "--season", String(s), "--all", "--mock", "--out", out], { stdio: "pipe" });

for (const s of ["S01", "S02"]) {
  for (const f of ["roll.json", "statement.json", "work.json", "committee.json", "measures.json", "wall.json"]) assert.ok(fs.existsSync(path.join(out, "archive", s, f)), `${s}/${f} filed`);
  for (const f of ["index.html", "roll.html", "data.js"]) assert.ok(fs.existsSync(path.join(out, "site/work", s, f)), `${s} work has ${f}`);
  assert.ok(!fs.existsSync(path.join(out, "site/work", s, "bad.html")), "a page without the kit is refused");
  for (const f of ["index.html", "press-release.html", "checklist.html", "views.html", "press.html", "variants.html", "credits.html"]) assert.ok(fs.existsSync(path.join(out, "site/shows", s, f)), `space has ${s}/${f}`);
  assert.ok(fs.existsSync(path.join(out, "site/second-reading", s.toLowerCase() + ".html")), `Second Reading reviews ${s}`);
}
const m1 = JSON.parse(fs.readFileSync(path.join(out, "archive/S01/measures.json")));
const m2 = JSON.parse(fs.readFileSync(path.join(out, "archive/S02/measures.json")));
assert.equal(m2.susceptibility, m1.next_susceptibility, "susceptibility carries into the next season");
const r1 = JSON.parse(fs.readFileSync(path.join(out, "archive/S01/roll.json"))), r2 = JSON.parse(fs.readFileSync(path.join(out, "archive/S02/roll.json")));
assert.notEqual(r1.constraint.n, r2.constraint.n, "constraint cards don't repeat");
assert.notEqual(r1.constraint.name, "Bridge", "no Bridge card in Season 1");

for (const f of ["index.html", "exhibitions.html", "artist.html", "about.html", "second-reading/index.html"]) assert.ok(fs.existsSync(path.join(out, "site", f)), `site has ${f}`);
const home = fs.readFileSync(path.join(out, "site/index.html"), "utf8");
assert.match(home, /fictional gallery/, "the fiction is disclosed on space");
assert.ok(!/\$\s?\d/.test(home), "no prices");
const rel = fs.readFileSync(path.join(out, "site/shows/S01/press-release.html"), "utf8");
assert.match(rel, /Press enquiries: n\/a/);

// Guards on the wall
const st = freshState(1, { susceptibility_start: 0.3 });
assert.match(applyWallTool(st, 1, "pin_card", { title: "x", fact: "y", mark: "documented", source: "https://nowhere.example/a" }), /Refused/, "no unopened sources");
st.opened.push("https://ok.example/a");
assert.match(applyWallTool(st, 1, "pin_card", { title: "x", fact: "y", mark: "documented", source: "https://ok.example/a" }), /Refused: you haven't opened/, "seen in results is not documented");
(st.fetched ||= []).push("https://ok.example/a");
assert.match(applyWallTool(st, 1, "pin_card", { title: "x", fact: "y", mark: "documented", source: "https://ok.example/a" }), /Pinned K001/);
applyWallTool(st, 1, "pin_card", { title: "z", fact: "w", mark: "made" });
assert.match(applyWallTool(st, 1, "add_string", { from: "K001", to: "K002", verb: "linked to", type: "made", reason: "r" }), /real verb/, "strings need verbs");
applyWallTool(st, 1, "log_move", { move: "chance", reason: "r" });
assert.match(applyWallTool(st, 2, "log_move", { move: "chance", reason: "r" }), /already used/, "chance once a season");

// The ceiling on pages
assert.ok(checkPage("x.html", "<p>hi</p>").length > 0, "kit required");
assert.ok(checkPage("../evil.html", "").length > 0, "no escaping the folder");
assert.ok(checkPage("a.html", '<script src="../../kit/kit.js"></script><script>KIT.legend()</script><script src="https://cdn.example/x.js"></script>').some(p => /external/.test(p)), "no external scripts");
assert.deepEqual(checkPage("a.html", '<script src="../../kit/kit.js"></script><script>KIT.legend()</script><a href="https://source.example">source</a>'), [], "links out to sources are fine");

fs.rmSync(out, { recursive: true, force: true });
console.log("mock week: all checks passed");

// The size floor, jumps and the pull
{
  const s2 = freshState(1, { susceptibility_start: 0.3 });
  s2.floor = { min_cards: 3, min_threads: 2, min_jumps: 1, min_inside: 0, web: { min_reach: 0, min_connected_share: 0, min_cross_strings: 0 } }; s2.pull_every = 2;
  assert.match(applyWallTool(s2, 2, "stop_dig", { why: "done" }), /too small/, "no stopping below the floor");
  assert.match(applyWallTool(s2, 5, "end_session", { note: "n" }), /Not yet/, "Day 5 can't end below the floor");
  assert.match(applyWallTool(s2, 2, "log_move", { move: "jump", reason: "r", from_field: "policy", to_field: "policy" }), /different/, "a jump changes field");
  applyWallTool(s2, 2, "log_move", { move: "jump", reason: "r", from_field: "policy", to_field: "metallurgy" });
  assert.match(applyWallTool(s2, 2, "log_move", { move: "go deeper", reason: "r", options: [{ link: "the obvious", strangeness: 1 }, { link: "the odd one", strangeness: 5 }] }), /the odd one/, "the registrar pulls toward the strangest");
  for (const t of ["a", "b", "c"]) applyWallTool(s2, 2, "pin_card", { title: t, fact: t, mark: "made", thread: t === "a" ? "one" : "two" });
  assert.equal(applyWallTool(s2, 3, "stop_dig", { why: "loop closed" }), "__END__", "stops once the floor is met");
}
console.log("floor, jumps and pull: all checks passed");

// The web's shape and the starting point's richness
{
  const { webShape, webAdvice } = await import("../src/web.js");
  const { richness } = await import("../src/richness.js");
  const s3 = freshState(1, { susceptibility_start: 0.3 });
  s3.cards = [["K001", "a", true], ["K002", "a"], ["K003", "b"], ["K004", "b"], ["K005", "c"]].map(([id, thread, inside]) => ({ id, thread, inside: !!inside, title: id, fact: "", mark: "documented" }));
  s3.strings = [["K001", "K002"], ["K002", "K003"], ["K003", "K004"]].map(([from, to]) => ({ from, to, verb: "v", type: "documented" }));
  const w = webShape(s3);
  assert.equal(w.reach, 3, "reach counts hops from the starting point");
  assert.equal(w.connected, 4, "an unstrung card is not connected");
  assert.equal(w.cross_strings, 1, "one string crosses threads");
  assert.deepEqual(w.isolated, ["K005"]);
  assert.ok(Array.isArray(webAdvice(w)));
  const r = richness({ item: { summary: "Francis Cotes painted Lewis Cage at Milgate House in 1768; shown at the Royal Academy in 1769.", raw: { id: 1 } }, primary: null });
  assert.ok(r.score > 0 && ["thin", "moderate", "rich"].includes(r.kind), "richness scores a roll");
}
console.log("web shape and richness: all checks passed");

// Media: only open licences, no hotlinking
{
  const { mediaTool } = await import("../src/media.js");
  const s4 = freshState(1, { susceptibility_start: 0.3 });
  s4.media_candidates = { M1: { open: false, licence: "CC BY-NC 2.0", title: "x", file: "https://x/y.jpg" } };
  assert.match(await mediaTool(s4, 1, "keep_media", { id: "M1", why: "w" }, { mediaDir: "/tmp/none", ua: "t" }), /not an open licence/, "non-open media refused");
  assert.match(await mediaTool(s4, 1, "keep_data", { url: "https://nowhere.example/a.csv", why: "w" }, { mediaDir: "/tmp/none", ua: "t" }), /opened/, "data must have been opened");
  assert.ok(checkPage("a.html", '<script src="../../kit/kit.js"></script><script>KIT.legend()</script><img src="https://upload.example/p.jpg">').some(p => /hotlinked/.test(p)), "no hotlinked images");
  assert.deepEqual(checkPage("a.html", '<script src="../../kit/kit.js"></script><script>KIT.legend()</script><img src="media/MD01.jpg" alt="x">'), [], "kept media is fine");
}
console.log("media: all checks passed");

// No plagiarism
{
  const O = await import("../src/originality.js");
  const src = "The Bundesliga was founded in 1962 in Dortmund and the first season began in August 1963 with sixteen clubs drawn from the five regional leagues of West Germany.";
  const has = O.fromTexts([src]);
  assert.equal(O.check("Sixteen clubs from five regional leagues opened the first season in 1963.", has).ok, true, "a paraphrase passes");
  assert.equal(O.check("As one source puts it, the first season began in August 1963 with sixteen clubs drawn from the five regional leagues.", has).ok, false, "nine copied words are caught");
  assert.equal(O.check('The league "began in August 1963 with sixteen clubs drawn from the five" regional leagues.', has).ok, true, "a short quotation in quotation marks is allowed");
  assert.equal(O.check('It says "the Bundesliga was founded in 1962 in Dortmund and the first season began in August 1963 with sixteen clubs".', has).ok, false, "a quotation over 15 words is caught");
  assert.ok(O.withdraw("A fine sentence of mine. The first season began in August 1963 with sixteen clubs drawn from the five regional leagues.", has).includes("Withdrawn"), "what stays too close is withdrawn");
  const s5 = freshState(1, { susceptibility_start: 0.3 }); O.remember(s5, src);
  assert.match(applyWallTool(s5, 1, "pin_card", { title: "Founding", fact: "the first season began in August 1963 with sixteen clubs drawn from the five regional leagues of West Germany", mark: "made", thread: "t" }), /word for word/, "a card can't copy its source");
}
console.log("no plagiarism: all checks passed");

// Bug fix: a day that outgrows the context continues from a fresh briefing, without editing earlier turns
{
  const { clearDesk } = await import("../src/dig.js");
  const big = "x".repeat(400000);
  const msgs = [{ role: "user", content: "go" }];
  for (let i = 0; i < 6; i++) msgs.push({ role: "assistant", content: [{ type: "thinking", thinking: "t", signature: "s" }, { type: "text", text: big }] }, { role: "user", content: "next" });
  assert.equal(clearDesk(msgs.slice(0, 3), 300000, "fresh"), false, "a small day is left alone");
  assert.equal(clearDesk(msgs, 300000, "fresh briefing"), true, "a large day is cleared");
  assert.equal(msgs.length, 1); assert.equal(msgs[0].role, "user"); assert.equal(msgs[0].content, "fresh briefing");
}
console.log("context trim: all checks passed");

// Doors rotate: the least-used doors come first, never the same door twice running
{
  const { doorOrder } = await import("../src/roll.js");
  const { rng } = await import("../src/lib/rng.js");
  const wiki3 = [{ door: "wikipedia_random" }, { door: "wikipedia_random" }, { door: "wikipedia_random" }];
  for (let k = 0; k < 20; k++) {
    const o = doorOrder(wiki3, rng(1000 + k));
    assert.notEqual(o[0], "wikipedia_random", "a door used three times waits");
    assert.equal(new Set(o).size, 4, "every door is in the fallback order");
  }
  const counts = {}; let prev = [];
  for (let s = 0; s < 12; s++) { const d = doorOrder(prev, rng(77 + s))[0]; if (prev.length) assert.notEqual(d, prev.at(-1).door, "no door twice running"); prev.push({ door: d }); counts[d] = (counts[d] || 0) + 1; }
  assert.deepEqual(Object.values(counts), [3, 3, 3, 3], "twelve seasons cover each door three times");
}
console.log("door rotation: all checks passed");

// Bug fix: a cut-off write_page (no path or content) is refused, not a crash
{
  const { checkPage } = await import("../src/make.js");
  assert.ok(checkPage(undefined, undefined)[0].includes("path"), "missing path is refused");
  assert.ok(checkPage("index.html", "")[0].includes("content"), "missing content is refused");
}
console.log("cut-off pages: all checks passed");

// Before the lock: documented means opened
{
  const { wasFetched } = await import("../src/dig.js");
  const st = { fetched: ["https://example.org/a"], trail: [{ kind: "opened", url: "https://www.example.org/b/" }], roll: { item: { url: "https://en.wikipedia.org/wiki/X" } } };
  assert.ok(wasFetched(st, "http://example.org/a#x"), "a fetched page counts");
  assert.ok(wasFetched(st, "https://example.org/b"), "an opened page counts");
  assert.ok(wasFetched(st, "https://en.wikipedia.org/wiki/X"), "the starting point counts");
  assert.ok(wasFetched(st, "https://seen.example/c; https://example.org/a"), "one opened source among several counts");
  assert.ok(!wasFetched(st, "https://example.org/c"), "a page only seen in results does not count");
}
console.log("documented means opened: all checks passed");

// Bug fixes after proof run 5: passages group by text; empty hypotheses are refused
{
  const { textOf } = await import("../src/committee.js");
  assert.equal(textOf('Owens, "The Allegorical Impulse," part 2'), textOf('Owens, "The Allegorical Impulse,"'));
  assert.equal(textOf('Owens, "The Allegorical Impulse," part 2, p.15'), 'Owens, "The Allegorical Impulse');
  assert.notEqual(textOf("Fried, Art and Objecthood"), textOf('Owens, "The Allegorical Impulse,"'));
  const { applyWallTool } = await import("../src/dig.js");
  const s2 = freshState(1, { susceptibility_start: 0.3 });
  assert.match(applyWallTool(s2, 1, "note_hypothesis", {}), /Refused/);
}
console.log("passages by text, empty hypotheses: all checks passed");

// Before the run: the critic's gut verdict maps to the coarse verdict
{
  const { gutOf } = await import("../src/committee.js");
  assert.equal(gutOf("skip it.")[1], "negative");
  assert.equal(gutOf("Pretty good, actually.")[1], "positive");
  assert.equal(gutOf("meh"), undefined);
}
console.log("gut verdicts: all checks passed");

// Bug fixes after proof run 7: works are served over http for screenshots, and data files stay beside the page
{
  const fs = await import("node:fs"), os = await import("node:os"), path = await import("node:path");
  const { serve } = await import("../src/views.js");
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "serve-")); fs.mkdirSync(path.join(d, "media"));
  fs.writeFileSync(path.join(d, "index.html"), "<p>hi</p>"); fs.writeFileSync(path.join(d, "media", "DT01.json"), "[1,2,3]");
  const site = await serve(d);
  const r = await fetch(site.url("media/DT01.json")); assert.equal(r.status, 200); assert.deepEqual(await r.json(), [1, 2, 3]);
  assert.equal((await fetch(site.url("../../etc/passwd"))).status, 404, "no escaping the folder");
  await site.close();
  const s = 'fetch("media/DT01.json"); img.src="media/MD01.jpg"';
  const t = s.replace(/(["'(])(?:\.\/)?media\/([^"')\s]+\.(?:jpe?g|png|gif|webp|svg|webm|ogv|mp4))/gi, `$1https://r2/S07/media/$2`);
  assert.ok(t.includes('"media/DT01.json"') && t.includes("https://r2/S07/media/MD01.jpg"), "only pictures move to R2");
}
console.log("served screenshots, data beside the page: all checks passed");

// Wrenches: automatic, about one season in three, never the same kind twice running, never three dry seasons
{
  const { pickWrench, applyWrench, wrenchOwed, WRENCHES } = await import("../src/wrench.js");
  const { rng } = await import("../src/lib/rng.js");
  const { applyWallTool } = await import("../src/dig.js");
  let hits = 0, prev = [];
  for (let s = 0; s < 120; s++) {
    const w = pickWrench(prev, rng(((s + 1) * 2654435761) >>> 0), { wrench: { chance: 0.34 } });
    if (w) { hits++; assert.ok(WRENCHES.includes(w.type) && [2, 3, 4].includes(w.day)); if (prev.map(p => p.wrench?.type).filter(Boolean).at(-1)) assert.notEqual(w.type, prev.map(p => p.wrench?.type).filter(Boolean).at(-1), "never the same kind twice running"); }
    if (prev.length >= 3 && prev.slice(-3).every(p => !p.wrench)) assert.ok(w, "never three dry seasons in a row");
    prev.push({ wrench: w });
  }
  assert.ok(hits > 30 && hits < 70, `about a third to a half of seasons (${hits}/120)`);
  assert.equal(pickWrench([], rng(1), { features: { wrenches: false } }), null, "the switch turns them off");

  const base = () => ({ cards: [
    { id: "K001", source: "https://a.org/1", mark: "documented" }, { id: "K002", source: "https://a.org/2", mark: "documented" },
    { id: "K003", source: "https://b.org/1", mark: "documented" }, { id: "K004", source: "https://seed.org/x", mark: "documented" }, { id: "K005", source: "https://seed.org/y", mark: "documented" }, { id: "K006", source: "https://seed.org/z", mark: "documented" }],
    hypotheses: [{ id: "H1", status: "open", text: "first" }, { id: "H2", status: "open", text: "second" }], trail: [], opened: ["https://a.org/1"], fetched: ["https://a.org/1"], strings: [], jumps: [] });
  const roll = { door: "wikipedia_random", item: { url: "https://seed.org/x" }, constraint: { n: 1, name: "Walk a real route", rule: "r" } };

  let st = base();
  await applyWrench({ state: st, roll: { ...roll, wrench: { type: "lost_source", day: 3 } }, root: ".", cfg: {}, R: rng(5), day: 3 });
  assert.equal(st.wrench.host, "a.org", "the most-used site goes dark, never the starting point");
  assert.ok(st.cards.filter(c => c.struck).length === 2 && !st.cards.find(c => c.id === "K004").struck);
  assert.match(applyWallTool(st, 3, "pin_card", { title: "t", fact: "f", mark: "documented", source: "https://a.org/1" }), /gone dark/);

  st = base();
  await applyWrench({ state: st, roll: { ...roll, wrench: { type: "broken_hypothesis", day: 2 } }, root: ".", cfg: {}, R: rng(5), day: 2 });
  assert.equal(st.hypotheses[1].status, "broken"); assert.ok(wrenchOwed(st).some(o => /new hypothesis/.test(o)));

  st = base();
  await applyWrench({ state: st, roll: { ...roll, wrench: { type: "swapped_constraint", day: 4 } }, root: ".", cfg: {}, R: rng(5), day: 4 });
  assert.ok(st.constraint_now && st.constraint_now.n !== 1, "a different card");
  assert.match(applyWallTool(st, 4, "end_session", {}), /wrench still needs/, "the day can't end until it's answered");
  for (let k = 0; k < 3; k++) applyWallTool(st, 4, "pin_card", { title: "w" + k, fact: "f" + k, mark: "made", answers_wrench: true });
  applyWallTool(st, 4, "answer_wrench", { what_changed: "x", gave_up: "y" });
  assert.equal(wrenchOwed(st), null, "answered");
}
console.log("wrenches: all checks passed");

// After the-product: catch-up, the spend ceiling and plain-words failures
{
  const fs = await import("node:fs"), os = await import("node:os"), path = await import("node:path");
  const { fits, explain, spentSoFar, stepDone } = await import("../src/status.js");
  const out = fs.mkdtempSync(path.join(os.tmpdir(), "status-")); fs.mkdirSync(path.join(out, "archive", "S01"), { recursive: true });
  fs.writeFileSync(path.join(out, "archive", "S01", "state.json"), JSON.stringify({ usage: { by: { "dig|claude-haiku-5-5": { input: 1e8, output: 0, cache_read: 0, cache_write: 0 } } }, days_done: [1, 2] }));
  const cfg = { prices_per_million: { "claude-haiku-5-5": { input: 0.1, output: 0.5, cache_read: 0.01 } }, budget: { run_usd: 10.5, step_estimate_usd: [0.6, 0.6] } };
  assert.equal(spentSoFar(out, cfg), 10, "spend adds up the filed seasons");
  assert.equal(fits(out, cfg, 0).ok, false, "a step that would pass the ceiling waits");
  assert.match(explain(new Error("You have reached your specified workspace API usage limits.")).fix, /Raise the limit/);
  assert.equal(stepDone(out, 1, 1), true, "Day 2 is filed"); assert.equal(stepDone(out, 1, 2), false, "Day 3 is owed");
  assert.equal(stepDone(out, 1, 0), false, "no roll filed, so the roll is owed");
}
console.log("catch-up and spend: all checks passed");
