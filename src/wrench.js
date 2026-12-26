// Wrenches: sealed events that drop into the dig and change its rules, forcing a pivot. Fully automatic.
// Decided at the roll (seeded, so a season can be replayed), revealed only on the morning they strike.
//   intruder          a second starting point, from another door, that the wall must take in
//   lost_source       the site the wall leans on most goes dark: its cards are struck and it can't be used again
//   broken_hypothesis the leading hypothesis is declared broken; work as if it were wrong
//   swapped_constraint the constraint card is swapped for another one, from today to the end of the dig
import fs from "node:fs";
import path from "node:path";

export const WRENCHES = ["intruder", "lost_source", "broken_hypothesis", "swapped_constraint"];
const host = u => { try { return new URL(u).host.replace(/^www\./, ""); } catch { return ""; } };

// About one season in three, on Day 2, 3 or 4. Never the same kind twice running, and never three seasons in a row without one.
export function pickWrench(previous, R, cfg = {}) {
  const w = cfg.wrench || {};
  if (w.enabled === false || cfg.features?.wrenches === false) return null;
  const forced = process.env.WRENCH && WRENCHES.includes(process.env.WRENCH) ? process.env.WRENCH : null;
  const recent = previous.slice(-3).map(p => p.wrench).filter(Boolean);
  const due = previous.length >= 3 && recent.length === 0;
  const roll = R.next ? R.next() : Math.random();
  if (!forced && !due && roll >= (w.chance ?? 0.34)) return null;
  const last = previous.map(p => p.wrench?.type).filter(Boolean).at(-1);
  const type = forced || R.pick(WRENCHES.filter(t => t !== last));
  const day = +(process.env.WRENCH_DAY || 0) || R.pick([2, 3, 4]);
  return { type, day };
}

// Strike the wrench on its morning. Returns what the artist is told.
export async function applyWrench({ state, roll, root, cfg, doors, doorOrder, primarySample, R, day }) {
  const w = { ...roll.wrench, struck_on: day, cards_before: state.cards.length, hypotheses_before: state.hypotheses.length };
  if (w.type === "intruder") {
    const order = doorOrder([{ door: roll.door }], R).filter(d => d !== roll.door);
    for (const d of order) {
      try {
        const item = await doors[d](R, cfg.user_agent);
        let sample = null; try { sample = await primarySample(d, item, cfg.user_agent, 3000); } catch {}
        w.item = { door: d, title: item.title, url: item.url, summary: String(item.summary || "").slice(0, 600) };
        w.primary = sample ? { what: sample.what, url: sample.url, text: sample.text.slice(0, 3000) } : null;
        break;
      } catch { /* try the next door */ }
    }
    if (!w.item) return null;
    w.text = `An intruder has arrived: ${w.item.title} <${w.item.url}> (through the ${w.item.door.replace(/_/g, " ")} door). ${w.item.summary}\nIt belongs on your wall. Find what really connects it to what you have: strings with reasons, not decoration. If, after honest work, it will not connect, say so and show why; that is a finding too.${w.primary ? `\nIts own material:\n${w.primary.text}` : ""}`;
  }
  if (w.type === "lost_source") {
    const counts = {};
    const spare = new Set([host(roll.item?.url), host(roll.primary?.url)]);
    for (const c of state.cards) { const h = host(c.source); if (h && !spare.has(h)) counts[h] = (counts[h] || 0) + 1; }
    const [gone, n] = Object.entries(counts).sort((a, b) => b[1] - a[1])[0] || [];
    if (!gone) return null;
    for (const c of state.cards) if (host(c.source) === gone) c.struck = true;
    w.host = gone; w.struck = n;
    w.text = `A source has gone dark: ${gone}. Your ${n} cards from it are struck from the wall (they stay visible, struck through, and no longer count), and nothing from ${gone} can be pinned again. Rebuild what those cards held from other sources, or admit where your argument stood on one site.`;
  }
  if (w.type === "broken_hypothesis") {
    const live = state.hypotheses.filter(h => h.status !== "broken");
    const h = live.at(-1);
    if (!h) return null;
    h.status = "broken"; h.broken_by = "wrench";
    w.hypothesis = { id: h.id, text: h.text };
    w.text = `Your leading hypothesis, ${h.id} ("${h.text}"), is declared broken. Work today as if it were wrong: look for what would show it false, and log at least one new hypothesis that does not depend on it. If you come back to it later, you must bring evidence you did not have this morning.`;
  }
  if (w.type === "swapped_constraint") {
    const all = JSON.parse(fs.readFileSync(path.join(root, "config/constraints.json"), "utf8"));
    const pool = all.filter(c => c.n !== roll.constraint?.n && !c.not_season_1);
    const card = R.pick(pool.length ? pool : all);
    state.constraint_now = card;
    w.from = roll.constraint; w.to = card;
    w.text = `Your constraint card has been swapped. From today to the end of the dig the rule is "${card.name}": ${card.rule} What you pinned under "${roll.constraint?.name}" stays, but every new move follows the new card.`;
  }
  state.wrench = w;
  return w;
}

// What a wrench still asks of the artist before the day can end.
export function wrenchOwed(state, minCards = 3) {
  const w = state.wrench; if (!w) return null;
  const answering = state.cards.filter(c => c.answers_wrench).length;
  const owed = [];
  if (answering < minCards) owed.push(`${minCards - answering} more cards that answer the wrench (answers_wrench: true)`);
  if (w.type === "broken_hypothesis" && state.hypotheses.length <= w.hypotheses_before) owed.push("a new hypothesis that does not depend on the broken one");
  if (!w.answer) owed.push("your answer to the wrench (answer_wrench: what it changed, and what you gave up)");
  return owed.length ? owed : null;
}

export const wrenchLine = w => w ? `${w.type.replace(/_/g, " ")} on Day ${w.struck_on}: ${w.text.split("\n")[0]}${w.answer ? `\nThe artist's answer: changed ${w.answer.what_changed}; gave up ${w.answer.gave_up}` : "\n(The artist never answered it.)"}` : "";
