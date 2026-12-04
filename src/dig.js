// Days 1 to 5: the artist's research sessions. Server tools search and fetch; client tools pin the wall.
import { prompt, track, textOf } from "./lib/claude.js";

const MARKS = ["documented", "coincidence", "made", "absence"];

export const WALL_TOOLS = [
  { name: "set_question", description: "Day 1 only: record your first notice (what you fixed on in the starting point) and your question.", input_schema: { type: "object", properties: { first_notice: { type: "string" }, question: { type: "string" } }, required: ["first_notice", "question"] } },
  { name: "reject_roll", description: "Day 1 only, once a season: reject the starting point, with a reason. The registrar re-rolls tomorrow.", input_schema: { type: "object", properties: { reason: { type: "string" } }, required: ["reason"] } },
  { name: "log_move", description: "Name the move you are about to make, with a reason. Call before each research step.", input_schema: { type: "object", properties: { move: { type: "string" }, reason: { type: "string" } }, required: ["move", "reason"] } },
  { name: "pin_card", description: "Pin one fact to the wall. Documented and coincidence cards need a source URL you opened or saw in search results this season.", input_schema: { type: "object", properties: { fact: { type: "string" }, source: { type: "string" }, mark: { type: "string", enum: MARKS }, title: { type: "string", description: "Short name for the card, e.g. a person, place, document or date." } }, required: ["fact", "mark", "title"] } },
  { name: "add_string", description: "Connect two cards by id with a verb, a type and a one-line reason.", input_schema: { type: "object", properties: { from: { type: "string" }, to: { type: "string" }, verb: { type: "string" }, type: { type: "string", enum: MARKS }, reason: { type: "string" } }, required: ["from", "to", "verb", "type", "reason"] } },
  { name: "add_lead", description: "File a loose end to follow later.", input_schema: { type: "object", properties: { text: { type: "string" } }, required: ["text"] } },
  { name: "note_hypothesis", description: "Write down what you think the connections mean, so far.", input_schema: { type: "object", properties: { text: { type: "string" } }, required: ["text"] } },
  { name: "break_hypothesis", description: "Strike a hypothesis the evidence broke. It is kept, struck through.", input_schema: { type: "object", properties: { id: { type: "string" }, by: { type: "string" } }, required: ["id", "by"] } },
  { name: "pin_breaker", description: "Pin the strongest evidence against a hypothesis you are keeping.", input_schema: { type: "object", properties: { id: { type: "string" }, breaker: { type: "string" } }, required: ["id", "breaker"] } },
  { name: "log_unused", description: "Log a page you opened but did not use, and why.", input_schema: { type: "object", properties: { url: { type: "string" }, why: { type: "string" } }, required: ["url", "why"] } },
  { name: "end_session", description: "End today's session.", input_schema: { type: "object", properties: { note: { type: "string" } }, required: ["note"] } },
  { name: "stop_dig", description: "Stop the whole dig: a loop has closed or you have enough. Say which.", input_schema: { type: "object", properties: { why: { type: "string" } }, required: ["why"] } }
];

const host = u => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return ""; } };

export function applyWallTool(state, day, name, input) {
  const T = state.trail;
  switch (name) {
    case "set_question":
      state.first_notice = input.first_notice; state.question = input.question;
      T.push({ day, kind: "notice", text: input.first_notice }); T.push({ day, kind: "question", text: input.question });
      return "Noted.";
    case "reject_roll":
      if (day !== 1 || state.rejected_roll) return "Not allowed: one rejection, on Day 1 only.";
      state.rejected_roll = { reason: input.reason, day }; T.push({ day, kind: "reject", text: input.reason });
      return "Rejection filed. End the session; the registrar re-rolls.";
    case "log_move":
      if (/chance/i.test(input.move)) { if (state.chance_used) return "Chance already used this season."; state.chance_used = true; }
      T.push({ day, kind: "move", text: `${input.move}: ${input.reason}` }); return "Logged.";
    case "pin_card": {
      if (!MARKS.includes(input.mark)) return "Mark must be one of " + MARKS.join(", ");
      if ((input.mark === "documented" || input.mark === "coincidence")) {
        if (!input.source) return "Refused: a documented or coincidence card needs a source URL.";
        const h = host(input.source);
        if (!state.opened.some(u => u === input.source || host(u) === h)) return `Refused: ${input.source} isn't among the pages you opened or saw in results this season. Fetch it first.`;
      }
      const id = "K" + String(state.cards.length + 1).padStart(3, "0");
      state.cards.push({ id, title: input.title, fact: input.fact, source: input.source || null, mark: input.mark, day });
      return `Pinned ${id}.`;
    }
    case "add_string": {
      const ids = new Set(state.cards.map(c => c.id));
      if (!ids.has(input.from) || !ids.has(input.to)) return "Refused: both ends must be card ids on the wall.";
      if (/^\s*(linked|related|connected)\b/i.test(input.verb)) return "Refused: use a real verb, not 'linked to'.";
      state.strings.push({ ...input, day }); return "Strung.";
    }
    case "add_lead": state.leads.push({ text: input.text, day, status: "open" }); T.push({ day, kind: "lead", text: input.text }); return "Filed.";
    case "note_hypothesis": { const id = "H" + (state.hypotheses.length + 1); state.hypotheses.push({ id, text: input.text, day, status: "kept" }); T.push({ day, kind: "hyp", text: `${id}: ${input.text}` }); return `Filed as ${id}.`; }
    case "break_hypothesis": { const h = state.hypotheses.find(x => x.id === input.id); if (!h) return "No such hypothesis."; h.status = "broken"; h.by = input.by; T.push({ day, kind: "hyp_broken", text: `${h.id} broken: ${input.by}` }); return "Struck, and kept."; }
    case "pin_breaker": { const h = state.hypotheses.find(x => x.id === input.id); if (!h) return "No such hypothesis."; h.breaker = input.breaker; T.push({ day, kind: "breaker", text: `${h.id}: ${input.breaker}` }); return "Pinned."; }
    case "log_unused": T.push({ day, kind: "unused", text: input.why, url: input.url }); return "Logged.";
    case "end_session": T.push({ day, kind: "end", text: input.note }); return "__END__";
    case "stop_dig": state.stopped = { day, why: input.why }; T.push({ day, kind: "stop", text: input.why }); return "__END__";
  }
  return "Unknown tool.";
}

// Record what the server-side tools did, from the content blocks they return.
function recordServerBlocks(state, day, content) {
  for (const b of content) {
    if (b.type === "server_tool_use" && b.name === "web_search") state.trail.push({ day, kind: "search", text: b.input?.query });
    if (b.type === "server_tool_use" && b.name === "web_fetch") state.trail.push({ day, kind: "fetch", text: b.input?.url, url: b.input?.url });
    if (b.type === "web_search_tool_result" && Array.isArray(b.content)) for (const r of b.content) if (r.url) state.opened.push(r.url);
    if (b.type === "web_fetch_tool_result") { const u = b.content?.url || b.content?.content?.source?.url; if (u) { state.opened.push(u); state.trail.push({ day, kind: "opened", text: b.content?.content?.title || u, url: u }); } }
  }
}

export function briefing(state, roll, extras) {
  const recent = state.cards.slice(-60).map(c => `${c.id} [${c.mark}] ${c.title}: ${c.fact}${c.source ? " (" + c.source + ")" : ""}`).join("\n");
  const hyps = state.hypotheses.map(h => `${h.id} (${h.status}) ${h.text}${h.breaker ? " | breaker: " + h.breaker : ""}`).join("\n");
  const leads = state.leads.filter(l => l.status === "open").slice(-20).map(l => "- " + l.text).join("\n");
  const moves = state.trail.filter(t => t.kind === "move").slice(-15).map(t => `Day ${t.day}: ${t.text}`).join("\n");
  return [
    `SEASON ${state.season}. Starting point (door: ${roll.door}): ${roll.item.title}\n${roll.item.url}\n${roll.item.summary}\nRaw fields: ${JSON.stringify(roll.item.raw).slice(0, 1500)}`,
    `CONSTRAINT CARD: ${roll.constraint.name}. ${roll.constraint.rule}`,
    `SUSCEPTIBILITY: ${state.susceptibility.toFixed(2)}`,
    extras.reception ? `LAST SEASON'S RECEPTION:\n${extras.reception}` : "",
    extras.earlier ? `EARLIER SEASONS (for bridges; never your subject):\n${extras.earlier}` : "",
    state.first_notice ? `YOUR FIRST NOTICE: ${state.first_notice}\nYOUR QUESTION: ${state.question}` : "",
    `WALL SO FAR (${state.cards.length} cards, ${state.strings.length} strings; most recent shown):\n${recent || "(empty)"}`,
    hyps ? `HYPOTHESES:\n${hyps}` : "",
    leads ? `OPEN LEADS:\n${leads}` : "",
    moves ? `RECENT MOVES:\n${moves}` : "",
    extras.visit ? `TODAY THE CURATOR VISITED:\n${extras.visit}` : ""
  ].filter(Boolean).join("\n\n");
}

export async function session({ client, root, cfg, state, roll, day, extras, log = () => {} }) {
  const B = cfg.budget;
  const system = prompt(root, "shared", "artist");
  const tools = [
    { type: cfg.tools.web_search.type, name: cfg.tools.web_search.name, max_uses: B.searches_per_day },
    { type: cfg.tools.web_fetch.type, name: cfg.tools.web_fetch.name, max_uses: B.fetches_per_day },
    ...WALL_TOOLS
  ];
  const opener = day === 1
    ? "Day 1. Read the starting point. Call set_question with your first notice and question (or reject_roll, once). Then begin digging: name each move, search and fetch, pin cards, string them, file leads."
    : `Day ${day}. Continue the dig. Name each move, search and fetch, pin cards, string them, note or break hypotheses. End the session with end_session, or stop_dig if a loop has closed.`;
  const messages = [{ role: "user", content: briefing(state, roll, extras) + "\n\n" + opener }];
  for (let turn = 0; turn < B.turns_per_session; turn++) {
    const msg = await client.create({ model: cfg.models.default, max_tokens: B.max_tokens, system, tools, messages, betas: cfg.tools.web_fetch.beta ? [cfg.tools.web_fetch.beta] : undefined });
    track(state, msg);
    recordServerBlocks(state, day, msg.content);
    messages.push({ role: "assistant", content: msg.content });
    if (msg.stop_reason === "pause_turn") continue;
    const uses = msg.content.filter(b => b.type === "tool_use");
    if (!uses.length) { const t = textOf(msg); if (t) state.trail.push({ day, kind: "note", text: t.slice(0, 600) }); break; }
    let ended = false;
    const results = uses.map(u => { const r = applyWallTool(state, day, u.name, u.input || {}); if (r === "__END__") ended = true; return { type: "tool_result", tool_use_id: u.id, content: r === "__END__" ? "Session ended." : r }; });
    messages.push({ role: "user", content: results });
    log(`  turn ${turn + 1}: ${uses.map(u => u.name).join(", ")} | cards ${state.cards.length}`);
    if (ended || state.rejected_roll?.day === day) break;
  }
  state.days_done.push(day);
  return state;
}
