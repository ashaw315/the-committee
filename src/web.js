// The shape of the wall, measured by the registrar every morning: how far the web reaches from the starting point,
// how much of it is connected, where it branches, and whether its threads touch.
export function webShape(state) {
  const cards = state.cards, byId = new Map(cards.map(c => [c.id, c]));
  const adj = new Map(cards.map(c => [c.id, new Set()]));
  for (const s of state.strings) if (adj.has(s.from) && adj.has(s.to) && s.from !== s.to) { adj.get(s.from).add(s.to); adj.get(s.to).add(s.from); }
  const seed = cards.filter(c => c.inside).map(c => c.id);
  if (!seed.length && cards.length) seed.push(cards[0].id);
  const dist = new Map(seed.map(i => [i, 0])), q = [...seed];
  while (q.length) { const x = q.shift(); for (const y of adj.get(x)) if (!dist.has(y)) { dist.set(y, dist.get(x) + 1); q.push(y); } }
  const deg = c => adj.get(c.id).size;
  const cross = state.strings.filter(s => byId.get(s.from) && byId.get(s.to) && byId.get(s.from).thread !== byId.get(s.to).thread).length;
  const threads = [...new Set(cards.map(c => c.thread))];
  const touching = threads.filter(t => state.strings.some(s => { const a = byId.get(s.from), b = byId.get(s.to); return a && b && a.thread !== b.thread && (a.thread === t || b.thread === t); })).length;
  const far = [...dist.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id, d]) => `${id} ${byId.get(id).title} (${d} hops)`);
  return {
    cards: cards.length,
    connected: dist.size, connected_share: cards.length ? +(dist.size / cards.length).toFixed(2) : 0,
    reach: dist.size ? Math.max(...dist.values()) : 0,
    isolated: cards.filter(c => deg(c) === 0).map(c => c.id),
    branching: cards.filter(c => deg(c) >= 3).length,
    cross_strings: cross,
    threads: threads.length, threads_touching: touching,
    far,
    loose_leads: (state.leads || []).filter(l => l.status === "open").length
  };
}

// What the registrar says about the shape, worst problem first. Thresholds come from config dig.web.
export function webAdvice(w, t = {}) {
  const T = { min_reach: 4, min_connected_share: 0.7, max_isolated: 8, min_cross_strings: 8, ...t };
  const out = [];
  if (w.cards >= 10 && w.connected_share < T.min_connected_share) out.push(`Only ${w.connected} of ${w.cards} cards connect back to the starting point. String the stranded ones to what they touch, honestly typed, or say why they don't belong.`);
  if (w.isolated.length > T.max_isolated) out.push(`${w.isolated.length} cards have no string at all (${w.isolated.slice(0, 8).join(", ")}${w.isolated.length > 8 ? ", ..." : ""}). A card with no string is a note, not part of the web.`);
  if (w.cards >= 20 && w.reach < T.min_reach) out.push(`Your furthest card is ${w.reach} hops from the starting point. Go further out: follow a card at the edge (${w.far[0] || "none yet"}) to something it leads to.`);
  if (w.threads >= 3 && w.cross_strings < T.min_cross_strings) out.push(`Your threads barely touch (${w.cross_strings} strings between threads). Find what joins two of them.`);
  if (w.cards >= 20 && w.branching < Math.ceil(w.cards / 15)) out.push(`The web is a line, not a web: few cards lead in more than two directions. Branch from a rich card.`);
  return out;
}
