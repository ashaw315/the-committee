// Days 1 to 5: the artist's research sessions. Server tools search and fetch; client tools pin the wall.
import { prompt, track, textOf } from "./lib/claude.js";
import { webShape, webAdvice } from "./web.js";
import { MEDIA_TOOLS, mediaTool } from "./media.js";
import { remember, check, fromStore, QUOTE_MAX } from "./originality.js";
import { wrenchOwed } from "./wrench.js";
import fs from "node:fs";
import path from "node:path";
// The artist's own position paper, written once from its reading (formation); empty until formation has run.
export const artistPosition = root => { const p = path.join(root, "archive", "formation", "artist.md"); return fs.existsSync(p) ? "\n\nYOUR POSITION PAPER, written from your reading before the run:\n" + fs.readFileSync(p, "utf8") : ""; };

const MARKS = ["documented", "coincidence", "made", "absence"];

export const WALL_TOOLS = [
  { name: "answer_wrench", description: "After a wrench strikes: say what it changed in your dig and what you gave up because of it. Call it once you have actually worked on it.", input_schema: { type: "object", properties: { what_changed: { type: "string" }, gave_up: { type: "string" } }, required: ["what_changed", "gave_up"] } },
  { name: "keep_promise", description: "After the curator's visit: record what you did about the part of the curator's question you said you would take on board, or why you didn't. Call it once you have acted; you can call it again to add to it.", input_schema: { type: "object", properties: { done: { type: "boolean" }, what: { type: "string", description: "What you did (cards, moves) or why not." } }, required: ["done", "what"] } },
  { name: "last_look", description: "Day 5: before you finish, go back for the pages that would most test your emerging claim (the original document, the primary record, the edit history, the object's own catalogue entry, the dataset's own rows). Record each one: the page, why it is decisive, whether you opened it, and what it showed. Two at least.", input_schema: { type: "object", properties: { url: { type: "string" }, why: { type: "string" }, result: { type: "string", enum: ["opened", "unreachable", "not found"] }, finding: { type: "string", description: "What it showed, and whether it supports or cuts against your claim." } }, required: ["url", "why", "result", "finding"] } },
  { name: "set_question", description: "Day 1 only: record your first notice (what you fixed on in the starting point) and your question.", input_schema: { type: "object", properties: { first_notice: { type: "string" }, question: { type: "string" } }, required: ["first_notice", "question"] } },
  { name: "reject_roll", description: "Day 1 only, once a season: reject the starting point, with a reason. The registrar re-rolls tomorrow.", input_schema: { type: "object", properties: { reason: { type: "string" } }, required: ["reason"] } },
  { name: "log_move", description: "Name the move you are about to make, with a reason. Call before each research step. List the 2 to 4 links you could follow next, each scored for strangeness from 1 (the obvious next step) to 5 (a different field entirely); the registrar sometimes makes you take the strangest. A jump (move \"jump\") leaves the current field for another: give from_field and to_field.", input_schema: { type: "object", properties: { move: { type: "string" }, reason: { type: "string" }, options: { type: "array", items: { type: "object", properties: { link: { type: "string" }, strangeness: { type: "integer", minimum: 1, maximum: 5 } }, required: ["link", "strangeness"] } }, from_field: { type: "string" }, to_field: { type: "string" } }, required: ["move", "reason"] } },
  { name: "no_pictures", description: "If the work should show no pictures or footage (for example, the subject is recent deaths and the only pictures are of victims), say why, once. Otherwise keep media as usual.", input_schema: { type: "object", properties: { why: { type: "string" } }, required: ["why"] } },
  { name: "pin_card", description: "Pin one fact to the wall. A documented card needs a source page you actually opened (fetched), or the primary material; a search snippet is not enough: file it as a lead or fetch the page. A coincidence card needs a source you opened or saw in results.", input_schema: { type: "object", properties: { fact: { type: "string" }, source: { type: "string" }, mark: { type: "string", enum: MARKS }, title: { type: "string", description: "Short name for the card, e.g. a person, place, document or date." }, thread: { type: "string", description: "The thread this card belongs to, in two to five words. Keep names stable; a new name starts a new thread." }, inside: { type: "boolean", description: "True if the fact comes from inside the primary material itself (the data, the object, the full text), not from writing about it." }, answers_wrench: { type: "boolean", description: "True if this card is part of your answer to today's wrench (only after a wrench has struck)." } }, required: ["fact", "mark", "title", "thread"] } },
  { name: "add_string", description: "Connect two cards by id with a verb, a type and a one-line reason.", input_schema: { type: "object", properties: { from: { type: "string" }, to: { type: "string" }, verb: { type: "string" }, type: { type: "string", enum: MARKS }, reason: { type: "string" } }, required: ["from", "to", "verb", "type", "reason"] } },
  { name: "add_lead", description: "File a loose end to follow later.", input_schema: { type: "object", properties: { text: { type: "string" } }, required: ["text"] } },
  { name: "note_hypothesis", description: "Write down what you think the connections mean, so far.", input_schema: { type: "object", properties: { text: { type: "string" } }, required: ["text"] } },
  { name: "break_hypothesis", description: "Strike a hypothesis the evidence broke. It is kept, struck through.", input_schema: { type: "object", properties: { id: { type: "string" }, by: { type: "string" } }, required: ["id", "by"] } },
  { name: "pin_breaker", description: "Pin the strongest evidence against a hypothesis you are keeping.", input_schema: { type: "object", properties: { id: { type: "string" }, breaker: { type: "string" } }, required: ["id", "breaker"] } },
  { name: "log_unused", description: "Log a page you opened but did not use, and why.", input_schema: { type: "object", properties: { url: { type: "string" }, why: { type: "string" } }, required: ["url", "why"] } },
  { name: "end_session", description: "End today's session.", input_schema: { type: "object", properties: { note: { type: "string" } }, required: ["note"] } },
  { name: "stop_dig", description: "Stop the whole dig: a loop has closed or you have enough. Say which.", input_schema: { type: "object", properties: { why: { type: "string" } }, required: ["why"] } }
];

export const floorOf = state => {
  const f = state.floor || { min_cards: 150, min_threads: 4, min_jumps: 3 };
  const threads = new Set(state.cards.map(c => c.thread).filter(Boolean)).size;
  const jumps = (state.jumps || []).length;
  const short = [];
  const w = webShape(state), wt = state.web_floor === false ? { min_reach: 0, min_connected_share: 0, min_cross_strings: 0 } : (f.web || {});
  const live = state.cards.filter(c => !c.struck).length;
  if (live < f.min_cards) short.push(`${f.min_cards - live} more cards${live < state.cards.length ? " (struck cards don't count)" : ""}`);
  const inside = state.cards.filter(c => c.inside).length;
  if (inside < (f.min_inside ?? 20)) short.push(`${(f.min_inside ?? 20) - inside} more cards from inside the primary material itself (inside: true)`);
  if (w.reach < (wt.min_reach ?? 4)) short.push(`a card at least ${wt.min_reach ?? 4} hops from the starting point (now ${w.reach})`);
  if (w.connected_share < (wt.min_connected_share ?? 0.7)) short.push(`${Math.round((wt.min_connected_share ?? 0.7) * 100)}% of cards connected to the starting point (now ${Math.round(w.connected_share * 100)}%)`);
  if (w.cross_strings < (wt.min_cross_strings ?? 8)) short.push(`${(wt.min_cross_strings ?? 8) - w.cross_strings} more strings between threads`);
  if (threads < f.min_threads) short.push(`${f.min_threads - threads} more threads`);
  if (jumps < f.min_jumps) short.push(`${f.min_jumps - jumps} more jumps into another field`);
  return { cards: state.cards.length, threads, jumps, short };
};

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
      if (/jump/i.test(input.move)) {
        if (!input.from_field || !input.to_field || input.from_field.trim().toLowerCase() === input.to_field.trim().toLowerCase()) return "Refused: a jump needs a from_field and a different to_field.";
        (state.jumps ||= []).push({ day, from: input.from_field, to: input.to_field, reason: input.reason });
      }
      T.push({ day, kind: "move", text: `${input.move}: ${input.reason}`, options: input.options });
      state.moves_n = (state.moves_n || 0) + 1;
      const every = state.pull_every || 3, opts = (input.options || []).filter(o => o && o.link);
      if (opts.length > 1 && state.moves_n % every === 0) {
        const odd = [...opts].sort((a, b) => b.strangeness - a.strangeness)[0];
        T.push({ day, kind: "pull", text: odd.link });
        return `Logged. The registrar pulls: take the strangest option, "${odd.link}", before anything else. Pin what you find and string it back if you can, honestly typed.`;
      }
      return "Logged.";
    case "pin_card": {
      if (!MARKS.includes(input.mark)) return "Mark must be one of " + MARKS.join(", ");
      { const o = check(`${input.title || ""}. ${input.fact || ""}`, fromStore(state));
        if (!o.ok) return `Refused: this card repeats its source word for word (${[...o.copied, ...o.long_quotes].map(c => `"${c.slice(0, 90)}"`).join("; ")}). Put the fact in your own words, or quote at most ${QUOTE_MAX} words in quotation marks.`; }
      if ((input.mark === "documented" || input.mark === "coincidence")) {
        if (!input.source) return "Refused: a documented or coincidence card needs a source URL.";
        const h = host(input.source);
        if (!state.opened.some(u => u === input.source || host(u) === h)) return `Refused: ${input.source} isn't among the pages you opened or saw in results this season. Fetch it first.`;
      }
      // Before the lock (proof run 4): eleven cards built from search snippets were marked documented, two of them from a page
      // the artist had recorded as blocked. Documented now means a page you actually opened (or the primary material itself).
      if (input.mark === "documented" && !wasFetched(state, input.source)) return `Refused: you haven't opened ${input.source}; you've only seen it in search results, or the fetch failed. Documented means a page you opened. Fetch it and pin again, or file what the snippet says as a lead (add_lead).`;
      if (state.wrench?.type === "lost_source" && input.source && host(input.source) === state.wrench.host) return `Refused: ${state.wrench.host} has gone dark (the wrench). Find this elsewhere.`;
      const id = "K" + String(state.cards.length + 1).padStart(3, "0");
      state.cards.push({ id, title: input.title, fact: input.fact, source: input.source || null, mark: input.mark, thread: input.thread || "unthreaded", inside: !!input.inside, day, ...(state.wrench && input.answers_wrench ? { answers_wrench: true } : {}) });
      return `Pinned ${id}.`;
    }
    case "add_string": {
      const ids = new Set(state.cards.map(c => c.id));
      if (!ids.has(input.from) || !ids.has(input.to)) return "Refused: both ends must be card ids on the wall.";
      if (/^\s*(linked|related|connected)\b/i.test(input.verb)) return "Refused: use a real verb, not 'linked to'.";
      state.strings.push({ ...input, day }); return "Strung.";
    }
    case "add_lead": state.leads.push({ text: input.text, day, status: "open" }); T.push({ day, kind: "lead", text: input.text }); return "Filed.";
    case "note_hypothesis": { if (!String(input.text || "").trim()) return "Refused: a hypothesis needs its text (the text field)."; const id = "H" + (state.hypotheses.length + 1); state.hypotheses.push({ id, text: input.text, day, status: "kept" }); T.push({ day, kind: "hyp", text: `${id}: ${input.text}` }); return `Filed as ${id}.`; }
    case "break_hypothesis": { const h = state.hypotheses.find(x => x.id === input.id); if (!h) return "No such hypothesis."; h.status = "broken"; h.by = input.by; T.push({ day, kind: "hyp_broken", text: `${h.id} broken: ${input.by}` }); return "Struck, and kept."; }
    case "pin_breaker": { const h = state.hypotheses.find(x => x.id === input.id); if (!h) return "No such hypothesis."; h.breaker = input.breaker; T.push({ day, kind: "breaker", text: `${h.id}: ${input.breaker}` }); return "Pinned."; }
    case "log_unused": T.push({ day, kind: "unused", text: input.why, url: input.url }); return "Logged.";
    case "no_pictures": state.no_pictures = { why: input.why, day }; T.push({ day, kind: "no_pictures", text: input.why }); return "Filed.";
    case "answer_wrench": { if (!state.wrench) return "No wrench has struck."; state.wrench.answer = { ...input, day }; T.push({ day, kind: "wrench_answer", text: `changed: ${input.what_changed}; gave up: ${input.gave_up}` }); return "Filed."; }
    case "keep_promise": { state.promise = { done: input.done, what: input.what, day }; T.push({ day, kind: "promise", text: `${input.done ? "kept" : "not kept"}: ${input.what}` }); return "Filed."; }
    case "last_look": { (state.last_look ||= []).push({ ...input, day }); T.push({ day, kind: "last_look", text: `${input.result}: ${input.url} (${input.why}) ${input.finding}`, url: input.url }); return `Filed (${state.last_look.length}).`; }
    case "end_session": {
      const f = floorOf(state), today = state.cards.filter(c => c.day === day).length, share = Math.ceil((state.floor?.min_cards || 150) / 5);
      { const owed = state.out_of_turns ? null : wrenchOwed(state); if (owed) return `Not yet: the wrench still needs ${owed.join("; ")}.`; }
      if (day === 5 && state.features?.promises !== false && state.visit?.taken_on_board && !state.promise) return "Not yet: you told the curator you would take something on board. Do it, or say why not, with keep_promise.";
      if (day === 5 && state.features?.last_look !== false && (state.last_look || []).length < 2 && !state.out_of_turns) return "Not yet: take the last look. Name and open the two or three pages that would most test your claim, and record each with last_look.";
      if (day < 5 && today < share && !state.out_of_turns) return `Not yet: you have pinned ${today} cards today; a day's share of the floor is ${share}. Follow an open lead, open more of the material, or jump.`;
      if (day === 5 && f.short.length) return `Not yet: today is the last day and the wall needs ${f.short.join(", ")} (now ${f.cards} cards, ${f.threads} threads, ${f.jumps} jumps). Keep digging.`;
      T.push({ day, kind: "end", text: input.note }); return "__END__";
    }
    case "stop_dig": {
      const f = floorOf(state);
      if (f.short.length) return `Refused: the wall is too small to stop. It needs ${f.short.join(", ")} (now ${f.cards} cards, ${f.threads} threads, ${f.jumps} jumps). Follow an open lead, or jump.`;
      state.stopped = { day, why: input.why }; T.push({ day, kind: "stop", text: input.why }); return "__END__";
    }
  }
  return "Unknown tool.";
}

const norm = u => String(u || "").replace(/^https?:\/\/(www\.)?/i, "").replace(/#.*$/, "").replace(/\/+$/, "").toLowerCase();
export function wasFetched(state, url) {
  const urls = String(url || "").match(/https?:\/\/[^\s;,]+/g) || [];
  if (!urls.length) return false;
  const pages = new Set([...(state.fetched || []), ...state.trail.filter(t => t.kind === "opened").map(t => t.url), state.roll?.item?.url, state.roll?.primary?.url, state.wrench?.item?.url, state.wrench?.primary?.url].filter(Boolean).map(norm));
  return urls.some(u => pages.has(norm(u)));
}

// Record what the server-side tools did, from the content blocks they return.
function recordServerBlocks(state, day, content) {
  for (const b of content) {
    if (b.type === "server_tool_use" && b.name === "web_search") state.trail.push({ day, kind: "search", text: b.input?.query });
    if (b.type === "server_tool_use" && b.name === "web_fetch") state.trail.push({ day, kind: "fetch", text: b.input?.url, url: b.input?.url });
    if (b.type === "web_search_tool_result" && Array.isArray(b.content)) for (const r of b.content) if (r.url) state.opened.push(r.url);
    if (b.type === "web_fetch_tool_result") {
      const u = b.content?.url || b.content?.content?.source?.url, failed = b.content?.type === "web_fetch_tool_error";
      if (u) { state.opened.push(u); if (!failed) { state.trail.push({ day, kind: "opened", text: b.content?.content?.title || u, url: u }); (state.fetched ||= []).push(u); } }
      const src = b.content?.content?.source;
      if (src && src.type === "text" && typeof src.data === "string") remember(state, src.data);
    }
  }
}

export function briefing(state, roll, extras) {
  const recent = state.cards.slice(-60).map(c => `${c.id} [${c.mark}] ${c.title}: ${c.fact}${c.source ? " (" + c.source + ")" : ""}`).join("\n");
  const hyps = state.hypotheses.map(h => `${h.id} (${h.status}) ${h.text}${h.breaker ? " | breaker: " + h.breaker : ""}`).join("\n");
  const leads = state.leads.filter(l => l.status === "open").slice(-20).map(l => "- " + l.text).join("\n");
  const moves = state.trail.filter(t => t.kind === "move").slice(-15).map(t => `Day ${t.day}: ${t.text}`).join("\n");
  const f = floorOf(state);
  const threads = Object.entries(state.cards.reduce((a, c) => (a[c.thread] = (a[c.thread] || 0) + 1, a), {})).map(([t, n]) => `${t} (${n})`).join(", ");
  const inside = state.cards.filter(c => c.inside).length;
  return [
    `SEASON ${state.season}. Starting point (door: ${roll.door}): ${roll.item.title}\n${roll.item.url}\n${roll.item.summary}\nRaw fields: ${JSON.stringify(roll.item.raw).slice(0, 1500)}`,
    roll.primary ? `THE PRIMARY MATERIAL ITSELF (${roll.primary.what}, first part, from ${roll.primary.url}):\n${roll.primary.text}` : "",
    `FLOOR: ${f.cards} cards, ${f.threads} threads, ${f.jumps} jumps, ${inside} cards from inside the material.${f.short.length ? " Still needed before you may stop: " + f.short.join(", ") + "." : " Floor met."}`,
    roll.richness ? `HOW RICH THE STARTING POINT LOOKED ON DAY 0: ${roll.richness.kind} (${roll.richness.score} of 10; ${roll.richness.counts.names} names, ${roll.richness.counts.years} years, ${roll.richness.counts.words} words${roll.richness.stub ? "; a stub" : ""}). Suggested first move: ${roll.richness.first_move}. A thin start can still be rich in absences; if you keep a thin roll, say why.` : "",
    (() => { const w = webShape(state), adv = webAdvice(w, state.floor?.web); return state.cards.length ? `THE SHAPE OF YOUR WEB: ${w.connected} of ${w.cards} cards connected to the starting point; furthest ${w.reach} hops (${w.far.join("; ")}); ${w.cross_strings} strings between threads, ${w.threads_touching} of ${w.threads} threads touching another; ${w.isolated.length} cards with no string; ${w.loose_leads} open leads.${adv.length ? "\nTHE REGISTRAR'S NOTE ON THE SHAPE:\n- " + adv.join("\n- ") : ""}` : ""; })(),
    threads ? `THREADS: ${threads}` : "",
    `MEDIA KEPT: ${(state.media || []).filter(m => m.kind !== "data").length} pictures or videos, ${(state.media || []).filter(m => m.kind === "data").length} data files.${(state.media || []).length ? " " + state.media.map(m => `${m.id} ${m.title}`).join("; ") : " None yet: look for the picture, map, document scan or footage the work could show."}`,
    (state.jumps || []).length ? `JUMPS SO FAR: ${state.jumps.map(j => `${j.from} -> ${j.to}`).join("; ")}` : "",
    `CONSTRAINT CARD: ${(state.constraint_now || roll.constraint).name}. ${(state.constraint_now || roll.constraint).rule}${state.constraint_now ? ` (swapped by a wrench; the original card was "${roll.constraint.name}")` : ""}`,
    state.wrench ? `${state.wrench.struck_on === extras.day ? "THIS MORNING A WRENCH STRUCK" : `THE WRENCH (struck on Day ${state.wrench.struck_on})`}:\n${state.wrench.text}\n${(() => { const o = wrenchOwed(state); return o ? `Before this day can end you owe: ${o.join("; ")}.` : "You have answered it."; })()}` : "",
    `SUSCEPTIBILITY: ${state.susceptibility.toFixed(2)}`,
    extras.reception ? `LAST SEASON'S RECEPTION:\n${extras.reception}` : "",
    extras.earlier ? `EARLIER SEASONS (for bridges; never your subject). These are arguments you have already made: don't set out to make them again; test, extend or argue against them if this material leads there:\n${extras.earlier}` : "",
    state.first_notice ? `YOUR FIRST NOTICE: ${state.first_notice}\nYOUR QUESTION: ${state.question}` : "",
    `WALL SO FAR (${state.cards.length} cards, ${state.strings.length} strings; most recent shown):\n${recent || "(empty)"}`,
    hyps ? `HYPOTHESES:\n${hyps}` : "",
    leads ? `OPEN LEADS:\n${leads}` : "",
    moves ? `RECENT MOVES:\n${moves}` : "",
    extras.visit ? `TODAY THE CURATOR VISITED:\n${extras.visit}` : "",
    state.visit?.taken_on_board && extras.day > 3 && state.features?.promises !== false ? `YOU TOLD THE CURATOR YOU WOULD TAKE THIS ON BOARD:\n${state.visit.taken_on_board}\n${state.promise ? `Recorded (Day ${state.promise.day}, ${state.promise.done ? "kept" : "not kept"}): ${state.promise.what}` : "Not yet done. Do it before Day 5 ends and record it with keep_promise; the critic will check."}` : "",
    extras.day === 5 && state.features?.last_look !== false ? `TODAY: THE LAST LOOK. Before you finish, name the two or three pages that would most test the claim you are forming, the ones a hostile critic would open first, and open them. Record each with last_look, whatever it shows.${(state.last_look || []).length ? " Recorded so far: " + state.last_look.map(l => `${l.result} ${l.url}`).join("; ") : ""}` : ""
  ].filter(Boolean).join("\n\n");
}

export async function session({ client, root, cfg, state, roll, day, extras, mediaDir, log = () => {} }) {
  const B = cfg.budget;
  state.features = cfg.features || {};
  const system = prompt(root, "shared", "artist") + (cfg.features?.artist_position === false ? "" : artistPosition(root));
  const tools = [
    { type: cfg.tools.web_search.type, name: cfg.tools.web_search.name, max_uses: B.searches_per_day },
    { type: cfg.tools.web_fetch.type, name: cfg.tools.web_fetch.name, max_uses: B.fetches_per_day, ...(cfg.tools.web_fetch.max_content_tokens ? { max_content_tokens: cfg.tools.web_fetch.max_content_tokens } : {}) },
    ...WALL_TOOLS,
    ...(mediaDir && cfg.features?.media !== false ? MEDIA_TOOLS : [])
  ];
  state.floor = cfg.dig || state.floor;
  state.pull_every = cfg.features?.pull === false ? Infinity : (cfg.dig?.pull_every || [])[state.season - 1] || 3;
  state.web_floor = cfg.features?.web_floor !== false;
  const opener = day === 1
    ? "Day 1. Start inside the material, not with writing about it: read the primary material above, fetch more of it if you can (the full data file, the full record, the full text), and pin at least twenty cards from inside it (inside: true) before you search for anything about it. Then call set_question with your first notice and question (or reject_roll, once), and begin digging: name each move with its options, search and fetch, pin cards with their thread, string them, file leads."
    : `Day ${day}. Continue the dig. Name each move, search and fetch, pin cards, string them, note or break hypotheses. End the session with end_session, or stop_dig if a loop has closed.`;
  const messages = [{ role: "user", content: briefing(state, roll, extras) + "\n\n" + opener }];
  if (roll.primary?.text && !state.fp_primary) { remember(state, roll.primary.text); state.fp_primary = true; }
  const maxTurns = B.turns_per_session + (day === 5 ? (cfg.dig?.day5_extra_turns || 0) : 0);
  let nudges = 0; state.out_of_turns = false;
  for (let turn = 0; turn < maxTurns; turn++) {
    if (turn >= maxTurns - 3) state.out_of_turns = true;
    if (clearDesk(messages, B.context_trim_tokens || 300000, briefing(state, roll, extras) + `\n\nDay ${day}, continued. The registrar cleared your desk to keep the day within limits: the pages you opened earlier today are put away, but everything you pinned, strung and noted is on the wall above. Carry on from your open leads: name your next move, search, fetch, pin.`)) log("  cleared the desk: the day continues from a fresh briefing");
    const msg = await client.create({ model: cfg.models.dig || cfg.models.default, max_tokens: B.max_tokens, system, tools, messages, betas: cfg.tools.web_fetch.beta ? [cfg.tools.web_fetch.beta] : undefined });
    track(state, msg, "artist: dig");
    recordServerBlocks(state, day, msg.content);
    messages.push({ role: "assistant", content: msg.content });
    if (msg.stop_reason === "pause_turn") continue;
    const uses = msg.content.filter(b => b.type === "tool_use");
    if (!uses.length) {
      const t = textOf(msg); if (t) state.trail.push({ day, kind: "note", text: t.slice(0, 600) });
      if ((nudges = (nudges || 0) + 1) > 2) break;
      messages.push({ role: "user", content: "Keep working with the tools: name your next move with its options, then search, fetch and pin. End the day only with end_session." });
      continue;
    }
    let ended = false;
    const results = [];
    for (const u of uses) {
      const r = MEDIA_TOOLS.some(t => t.name === u.name) ? await mediaTool(state, day, u.name, u.input || {}, { mediaDir, ua: cfg.user_agent }) : applyWallTool(state, day, u.name, u.input || {});
      if (r === "__END__") ended = true;
      results.push({ type: "tool_result", tool_use_id: u.id, content: r === "__END__" ? "Session ended." : r });
    }
    messages.push({ role: "user", content: results });
    log(`  turn ${turn + 1}: ${uses.map(u => u.name).join(", ")} | cards ${state.cards.length}`);
    if (ended || state.rejected_roll?.day === day) break;
  }
  state.days_done.push(day);
  return state;
}

// Bug fix (proof run 2): a day's conversation can outgrow the model's context. Each fetch is capped in config;
// as a backstop, once the conversation passes a size, the registrar clears the desk: the day carries on in a fresh
// conversation that starts from a new briefing (the wall, open leads, recent moves). Earlier turns are never edited,
// because editing them broke the model's signed reasoning (third failure of proof run 2).
// Pages already opened are fingerprinted and their facts are on cards, so nothing the work needs is lost.
export function clearDesk(messages, limit, fresh) {
  if (JSON.stringify(messages).length / 4 < limit) return false;
  messages.splice(0, messages.length, { role: "user", content: fresh });
  return true;
}
