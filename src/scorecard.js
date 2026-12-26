// The scorecard: one page per season that says whether each layer did its job. Used to prove the baseline before the run,
// and filed every season after. Plain code: it reads the archive and judges nothing it can't count.
import fs from "node:fs";
import path from "node:path";
import { Archive } from "./lib/archive.js";
import { wasFetched } from "./dig.js";
import { textOf } from "./committee.js";

export function scorecard(out, n, cfg) {
  const L = f => Archive.load(out, n, f) || {};
  const st = L("state.json"), m = L("measures.json"), s = L("statement.json"), w = L("work.json"), c = L("committee.json");
  const web = m.web || {}, d = cfg.dig || {}, wt = d.web || {}, ori = m.originality || {};
  const inside = (st.cards || []).filter(x => x.inside).length;
  const roll = L("roll.json"), prevSt = n > 1 ? (Archive.load(out, n - 1, "statement.json") || {}) : {};
  // Count distinct texts, not passages: two pages of the same essay are one text.
  const texts = new Set((c.critic?.leaned_on || []).map(x => textOf(x.title)).filter(Boolean));
  const rows = [
    ["Dig size", `${(st.cards || []).length} cards`, (st.cards || []).length >= (d.min_cards ?? 150)],
    ["Inside the material", `${inside} cards`, inside >= (d.min_inside ?? 20)],
    ["Threads and jumps", `${web.threads ?? "?"} threads, ${(st.jumps || []).length} jumps`, (web.threads ?? 0) >= (d.min_threads ?? 4) && (st.jumps || []).length >= (d.min_jumps ?? 3)],
    ["Web reach", `${web.reach ?? "?"} hops`, (web.reach ?? 0) >= (wt.min_reach ?? 4)],
    ["Web connected", `${Math.round((web.connected_share ?? 0) * 100)}%`, (web.connected_share ?? 0) >= (wt.min_connected_share ?? 0.7)],
    ["Strings between threads", `${web.cross_strings ?? "?"}`, (web.cross_strings ?? 0) >= (wt.min_cross_strings ?? 8)],
    ["Media kept", `${(st.media || []).filter(x => x.kind !== "data").length} pictures or videos, ${(st.media || []).filter(x => x.kind === "data").length} data files${st.no_pictures ? `; no pictures by choice: ${st.no_pictures.why}` : ""}`, (st.media || []).length > 0 || !!st.no_pictures],
    ["Claim grows from the wall", s.from_hypothesis ? `from ${s.from_hypothesis}` : "no hypothesis named", cfg.features?.thesis_on_wall === false ? null : (st.hypotheses || []).some(h => h.id === s.from_hypothesis && h.status !== "broken")],
    ["Documented cards from opened pages", (() => { const bad = (st.cards || []).filter(c => c.mark === "documented" && !wasFetched(st, c.source)).length; return `${bad} not opened`; })(), (st.cards || []).every(c => c.mark !== "documented" || wasFetched(st, c.source))],
    ["Door", `${roll.door || "?"}${roll.fault ? " (after a fallback)" : ""}`, null],
    ["Position", `${s.position ?? "?"} against ${s.against_position ?? "?"}${prevSt.position != null ? `; last season ${prevSt.position}` : ""}`, prevSt.position != null && s.position != null ? s.position !== prevSt.position : null],
    ["Wrench", st.wrench ? `${st.wrench.type.replace(/_/g, " ")}, Day ${st.wrench.struck_on}; ${st.cards.filter(x => x.answers_wrench).length} answering cards; ${st.wrench.answer ? "answered" : "not answered"}` : roll.wrench ? "rolled but missed" : "none this season", st.wrench ? !!st.wrench.answer && st.cards.filter(x => x.answers_wrench).length >= 3 : null],
    ["Curator's note acted on", st.visit?.taken_on_board ? (st.promise ? `${st.promise.done ? "kept" : "not kept, with a reason"}` : "nothing recorded") : "nothing taken on board", st.visit?.taken_on_board ? !!st.promise : null],
    ["Last look", `${(st.last_look || []).length} pages (${(st.last_look || []).filter(l => l.result === "opened").length} opened)`, cfg.features?.last_look === false ? null : (st.last_look || []).length >= 2],
    ["Claim check ran", s.check ? "yes" : "no", !!s.check],
    ["Claim changed by the check", s.draft_claim && s.claim !== s.draft_claim ? "narrowed" : "kept", null],
    ["Studio visits", `${(st.trail || []).filter(t => t.kind === "studio").length}`, cfg.features?.studio_loop === false ? null : (st.trail || []).some(t => t.kind === "studio")],
    ["Spine", w.spine ? `strategy ${w.spine}` : "none", !!w.spine],
    ["Plagiarism", `${ori.rewritten ?? 0} passages rewritten, ${ori.withdrawn ?? 0} withdrawn; ${ori.fingerprints ?? 0} fingerprints`, (ori.withdrawn ?? 0) === 0 && (ori.fingerprints ?? 0) > 0],
    ["Critic leaned on its reading", `${texts.size} distinct texts`, texts.size > 0],
    ["Critic's verdict", `${c.critic?.gut || "(no gut verdict)"} (${c.critic?.verdict || "?"})`, cfg.features?.critic_sees_work === false ? null : !!c.critic?.gut && !c.critic?.gut_unmatched],
    ["Critic looked at the work", `${st.critic_saw ?? 0} screenshots`, cfg.features?.critic_sees_work === false ? null : (st.critic_saw || 0) > 0],
    ["Cost", m.cost ? `$${m.cost.total_usd}` : "?", m.cost ? m.cost.total_usd < 15 : null]
  ];
  const mark = v => v === true ? "pass" : v === false ? "FAIL" : "note";
  const md = `# Scorecard, Season ${n}\n\n| Layer | Result | |\n|---|---|---|\n${rows.map(r => `| ${r[0]} | ${r[1]} | ${mark(r[2])} |`).join("\n")}\n\n${rows.filter(r => r[2] === false).length} failing of ${rows.filter(r => r[2] !== null).length} checked.\n`;
  const file = path.join(out, "archive", `S${String(n).padStart(2, "0")}`, "scorecard.md");
  fs.writeFileSync(file, md);
  return { md, failing: rows.filter(r => r[2] === false).map(r => r[0]) };
}
