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
  for (const f of ["index.html", "roll.html", "data.js"]) assert.ok(fs.existsSync(path.join(out, "site/seasons", s, f)), `${s} site has ${f}`);
  assert.ok(!fs.existsSync(path.join(out, "site/seasons", s, "bad.html")), "a page without the kit is refused");
}
const m1 = JSON.parse(fs.readFileSync(path.join(out, "archive/S01/measures.json")));
const m2 = JSON.parse(fs.readFileSync(path.join(out, "archive/S02/measures.json")));
assert.equal(m2.susceptibility, m1.next_susceptibility, "susceptibility carries into the next season");
const r1 = JSON.parse(fs.readFileSync(path.join(out, "archive/S01/roll.json"))), r2 = JSON.parse(fs.readFileSync(path.join(out, "archive/S02/roll.json")));
assert.notEqual(r1.constraint.n, r2.constraint.n, "constraint cards don't repeat");
assert.notEqual(r1.constraint.name, "Bridge", "no Bridge card in Season 1");

// Guards on the wall
const st = freshState(1, { susceptibility_start: 0.3 });
assert.match(applyWallTool(st, 1, "pin_card", { title: "x", fact: "y", mark: "documented", source: "https://nowhere.example/a" }), /Refused/, "no unopened sources");
st.opened.push("https://ok.example/a");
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
