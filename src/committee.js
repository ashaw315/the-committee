// The curator's studio visit (Day 3) and the committee's responses (Day 7).
import fs from "node:fs";
import path from "node:path";
import { artistPosition, wasFetched } from "./dig.js";
import { check, strings, setAt, withdraw, report, fromStore, fromTexts, either, QUOTE_MAX } from "./originality.js";
import { prompt, jsonOf, track } from "./lib/claude.js";
import { lookAt } from "./views.js";

// The critic's gut verdict, decided before it writes, and the coarse verdict the rest of the run uses.
export const GUTS = [["This fucking blows.", "negative"], ["Skip it.", "negative"], ["It's okay.", "mixed"], ["Pretty good, actually.", "positive"], ["Go see it.", "positive"], ["Drop everything and go.", "positive"]];
export const gutOf = s => GUTS.find(g => g[0].toLowerCase() === String(s || "").trim().toLowerCase());

export function position(root, agent) {
  const p = path.join(root, "archive", "formation", agent + ".md");
  return fs.existsSync(p) ? fs.readFileSync(p, "utf8") : "(Formation has not run yet; act on your mandate alone and say so.)";
}

const wallText = (state, n = 80) => state.cards.slice(0, n).map(c => `${c.id} [${c.mark}] ${c.title}: ${c.fact}`).join("\n");
const trailText = state => state.trail.filter(t => ["move", "hyp", "hyp_broken", "breaker", "notice", "question"].includes(t.kind)).map(t => `Day ${t.day} ${t.kind}: ${t.text}`).join("\n");

async function ask(client, cfg, state, system, user, model, role = "other", has = null) {
  const out = await askJSON(client, cfg, state, system, user, model, role);
  return has ? original(client, cfg, state, system, model, role, out, has) : out;
}

// No plagiarism: check every string in the reply against what was read; one rewrite, then withdraw what is still too close.
async function original(client, cfg, state, system, model, role, obj, has) {
  const scan = o => strings(o).map(x => ({ ...check(x.v, has), where: x.p.join("."), p: x.p, v: x.v }));
  let res = scan(obj), log = { role, rewritten: 0, withdrawn: 0 };
  if (res.some(r => !r.ok)) {
    log.rewritten = res.filter(r => !r.ok).length;
    const fixed = await askJSON(client, cfg, state, system, `Your reply below repeats its sources word for word in these places:\n${report(res)}\n\nRewrite those passages entirely in your own words: new sentences, not rearranged ones. You may keep a quotation of at most ${QUOTE_MAX} words in quotation marks, attributed, at most once per source. Change nothing else. Return the whole reply in the same JSON shape.\n\nYOUR REPLY:\n${JSON.stringify(obj)}`, model, role + ": originality");
    obj = fixed; res = scan(obj);
    for (const r of res.filter(r => !r.ok)) { setAt(obj, r.p, withdraw(r.v, has)); log.withdrawn++; }
  }
  (state.originality ||= []).push(log);
  return obj;
}

async function askJSON(client, cfg, state, system, user, model, role = "other") {
  const messages = [{ role: "user", content: user }];
  for (let attempt = 0; attempt < 2; attempt++) {
    const msg = await client.create({ model: model || cfg.models.default, max_tokens: cfg.budget.max_tokens_writing || 16000, system, messages });
    track(state, msg, role);
    try { return jsonOf(msg); }
    catch (e) {
      if (attempt) throw e;
      messages.push({ role: "assistant", content: msg.content }, { role: "user", content: `That reply ${msg.stop_reason === "max_tokens" ? "ran out of room" : "was not valid JSON"}. Send the JSON again, complete, with no code fence and nothing before or after it. Keep it shorter if you need to.` });
    }
  }
}

export async function curatorVisit({ client, root, cfg, state, roll }) {
  const system = prompt(root, "shared", "curator") + "\n\nPOSITION PAPER:\n" + position(root, "institution");
  const user = `Starting point: ${roll.item.title}. Constraint: ${roll.constraint.name}.\nArtist's question: ${state.question}\nArtist's susceptibility: ${state.susceptibility.toFixed(2)}\n\nTRAIL SO FAR:\n${trailText(state)}\n\nWALL SO FAR:\n${wallText(state)}`;
  const v = await ask(client, cfg, state, system, user, cfg.models.curator, "curator", fromStore(state));
  state.trail.push({ day: 3, kind: "visit", text: v.exchanges?.[0]?.text || "" });
  return v;
}

export function earlierClaims(previous = []) {
  return previous.filter(p => p.statement).map(p => `Season ${p.season}, "${p.statement.title}": argued from position ${p.statement.position ?? "?"} against ${p.statement.against_position ?? "?"}. Claim: ${p.statement.claim || ""}`).join("\n");
}

export async function statement({ client, root, cfg, state, roll, previous = [], log = () => {} }) {
  const system = prompt(root, "shared", "artist") + "\n\n" + prompt(root, "statement") + artistPosition(root);
  const strings = state.strings.map(s => `${s.from} ${s.verb} ${s.to} [${s.type}] (${s.reason})`).join("\n");
  const hyps = state.hypotheses.map(h => `${h.id} (${h.status}) ${h.text}${h.breaker ? " | breaker: " + h.breaker : ""}${h.by ? " | broken by: " + h.by : ""}`).join("\n");
  const user = `Starting point: ${roll.item.title} (${roll.item.url}). Constraint: ${roll.constraint.name}.\nFirst notice: ${state.first_notice}\nQuestion: ${state.question}\nWhy the dig stopped: ${state.stopped?.why || "budget"}\n\nWALL:\n${wallText(state, 300)}\n\nSTRINGS:\n${strings}\n\nHYPOTHESES:\n${hyps}\n\nSOURCES OPENED: ${[...new Set(state.opened)].slice(0, 200).join(" ")}${(state.last_look || []).length ? `\n\nTHE LAST LOOK (the pages you went back for):\n${state.last_look.map(l => `${l.result}: ${l.url} (${l.why}) ${l.finding}`).join("\n")}` : ""}${state.promise ? `\n\nWHAT YOU DID WITH THE CURATOR'S QUESTION: ${state.promise.done ? "kept" : "not kept"}: ${state.promise.what}` : ""}${previous.length ? `\n\nYOUR EARLIER SEASONS (don't argue from last season's position; don't restate an earlier claim):\n${earlierClaims(previous)}` : ""}`;
  const draft = await ask(client, cfg, state, system, user, cfg.models.statement, "artist: statement", fromStore(state));
  if (cfg.features?.claim_check === false) return draft;
  // Before anyone sees it, the artist tests its own claim against everything on its wall: dates, sequence, and which "documented" lines are really inferences.
  const fullWall = state.cards.map(c => `${c.id} [${c.mark}] day ${c.day} ${c.title}: ${c.fact}${c.source ? " <" + c.source + ">" : ""}`).join("\n");
  const checked = await ask(client, cfg, state, system,
    `Here is your draft statement, then every card on your wall. Before anyone sees the statement, test it against the wall as a hostile reader would.\n1. Check every date and sequence your claim depends on: could the thing you say was skipped, hidden or ignored have existed at that moment?\n2. Find any card that contradicts or undercuts the claim, especially your own cards.\n3. Find any sentence marked documented that is really your inference, and mark it made.\n4. If the claim survives, keep it and put the strongest card against it in the "against" paragraph. If it does not, narrow it to what the wall does support; a smaller true claim beats a larger broken one.\nReturn the revised statement in the same JSON shape, with one extra field "check": a short list of what you tested and what you changed.\n\nDRAFT:\n${JSON.stringify(draft)}\n\nEVERY CARD:\n${fullWall}\n\nSTRINGS:\n${strings}`,
    cfg.models.statement, "artist: claim check", fromStore(state));
  let final = checked;
  // Before the lock (proof runs 2 and 4): the thesis arrived at the desk, in none of the logged hypotheses. It must come from the wall.
  const kept = new Set(state.hypotheses.filter(h => h.status !== "broken").map(h => h.id));
  if (cfg.features?.thesis_on_wall !== false && kept.size && !kept.has(final.from_hypothesis)) {
    log(`  statement's claim cites ${final.from_hypothesis || "no hypothesis"}; sent back to ground it on the wall`);
    final = await ask(client, cfg, state, system, `Your claim must grow from a kept hypothesis on the wall, and "from_hypothesis" ${final.from_hypothesis ? `names ${final.from_hypothesis}, which is not a kept hypothesis` : "is empty"}. The kept hypotheses are:\n${state.hypotheses.filter(h => h.status !== "broken").map(h => `${h.id}: ${h.text}`).join("\n")}\nRewrite the claim (and the statement where it depends on it) so it narrows or sharpens one of these, and name it. Keep every fact and mark honest. Same JSON shape, with the "check" field.\n\nSTATEMENT:\n${JSON.stringify(final)}`, cfg.models.statement, "artist: claim check", fromStore(state));
  }
  // A position argued two seasons running is sent back once.
  const lastPos = previous.at(-1)?.statement?.position;
  if (lastPos != null && final.position === lastPos) {
    log(`  statement repeated last season's position ${lastPos}; sent back once`);
    final = await ask(client, cfg, state, system, `You argued from position ${lastPos} last season, and this statement argues from it again. Rewrite the statement from a different position that this wall supports, with ${lastPos} or another as the position that cuts against you. Keep every fact and mark honest; change the argument, not the evidence. Same JSON shape, with the "check" field.\n\nSTATEMENT:\n${JSON.stringify(final)}\n\nYOUR EARLIER SEASONS:\n${earlierClaims(previous)}`, cfg.models.statement, "artist: claim check", fromStore(state));
  }
  return { ...final, draft_claim: draft.claim };
}

// The text a passage comes from, without its part or page: 'Owens, "The Allegorical Impulse," part 2' -> 'Owens, "The Allegorical Impulse'.
export const textOf = t => String(t || "").replace(/[\s,"\u201d]*\b(?:part|p\.)\s*\d+.*$/i, "").replace(/[\s,"\u201d]+$/, "").trim();

export function retrieve(root, query, k = 8) {
  const p = path.join(root, "critic", "index.json");
  if (!fs.existsSync(p)) return [];
  return import("minisearch").then(({ default: MiniSearch }) => {
    const raw = JSON.parse(fs.readFileSync(p, "utf8"));
    const ms = MiniSearch.loadJS(raw.index, { fields: ["text", "title"], storeFields: ["title", "text", "page"] });
    // Before the lock: the critic kept leaning on one essay because its passages always ranked first.
    // At most two passages from any one text, so a second and third voice reach the critic.
    const base = t => textOf(t);
    const per = {}, out = [];
    for (const r of ms.search(query, { prefix: true, fuzzy: 0.1 }).slice(0, 200)) {
      const b = base(r.title); if ((per[b] = (per[b] || 0) + 1) > 2) continue;
      out.push({ id: r.id, title: r.title, page: r.page, text: r.text }); if (out.length >= k) break;
    }
    return out;
  });
}

export async function day7({ client, root, cfg, state, roll, statementDoc, work, previous, workDir = null, look = true }) {
  const earlier = previous.map(p => `Season ${p.season}: ${p.work?.title || "?"}. ${p.gallerist?.story?.text || ""}${p.gallerist?.press_release?.lineage ? ` Lineage named that season (don't reuse these names): ${p.gallerist.press_release.lineage}` : ""}`).join("\n");
  const inside = state.cards.filter(c => c.inside).length;
  const facts = `Research: ${state.cards.length} cards (${inside} from inside the primary material), ${state.strings.length} strings, ${new Set(state.cards.map(c => c.thread)).size} threads, ${(state.jumps || []).length} jumps, ${state.usage.fetches} pages fetched, ${state.usage.searches} searches. Hypotheses: ${state.hypotheses.map(h => `${h.id} ${h.status}: ${h.text}`).join(" | ")}${state.visit?.taken_on_board ? `\nThe artist told the curator it would take on board: ${state.visit.taken_on_board}. Afterwards: ${state.promise ? `${state.promise.done ? "kept" : "not kept"}: ${state.promise.what}` : "nothing recorded"}` : ""}${(state.last_look || []).length ? `\nLast look (pages the artist went back for before writing): ${state.last_look.map(l => `${l.result} ${l.url}: ${l.finding}`).join(" | ")}` : ""}`;
  const workText = `Title: ${work.title}\nForm: ${work.description}\nSpine: strategy ${work.spine} (${work.spine_finding || ""})${work.second ? `; second: strategy ${work.second} (${work.second_finding || ""})` : ""}\nAccess: ${work.access_note || ""}`;
  const stText = `${statementDoc.title} (argues from position ${statementDoc.position ?? "?"}, against ${statementDoc.against_position ?? "?"})\n${statementDoc.paragraphs.map(p => `[${p.mark}] ${p.text}`).join("\n")}`;
  // Before the run (gallery-visit lesson): the gallerist, critic and institution look at the work itself, not only the artist's description of it.
  let shots = [], pageText = "";
  if (cfg.features?.critic_sees_work !== false && workDir && look) {
    try { shots = (await lookAt(workDir)) || []; } catch { shots = []; }
    try { pageText = fs.readFileSync(path.join(workDir, "index.html"), "utf8").replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 5000); } catch {}
  }
  state.critic_saw = shots.length;
  const withWork = text => shots.length || pageText ? [
    { type: "text", text: `${text}\n\nTHE WORK ITSELF. Below are ${shots.length} screenshots of the live page as a visitor meets it (wide screen, further down, after clicking its controls, phone), then the page's own visible text. Judge the piece you see, not the artist's description of it: the description above is a claim to test against these.${pageText ? `\n\nTHE PAGE'S TEXT:\n${pageText}` : ""}` },
    ...shots.flatMap(sh => [{ type: "text", text: `Screenshot: ${sh.label}${sh.errors?.length ? ` (the page reported: ${sh.errors.slice(0, 2).join("; ")})` : ""}` }, { type: "image", source: { type: "base64", media_type: "image/jpeg", data: sh.b64 } }]),
  ] : text;
  const g = await ask(client, cfg, state, prompt(root, "shared", "gallerist") + "\n\nPOSITION PAPER:\n" + position(root, "gallerist"),
    withWork(`Season ${state.season} of ${cfg.seasons}.\nTHE WORK:\n${workText}\n\nTHE ARTIST'S STATEMENT:\n${stText}\n\n${facts}\n\nSome of the wall:\n${wallText(state, 50)}\n\nEarlier seasons and the story so far:\n${earlier || "(first season)"}`), cfg.models.gallerist, "gallerist", fromStore(state));
  const query = [statementDoc.title, statementDoc.claim || "", ...statementDoc.paragraphs.filter(p => p.part === "means").map(p => p.text), work.description].join(" ");
  const passages = cfg.features?.critic_reading === false ? [] : await retrieve(root, query);
  const every4 = state.season % 4 === 0, final = state.season === cfg.seasons;
  const pr = g.press_release || {};
  const release = [pr.opening, pr.key_work, ...(pr.rest || []), pr.lineage, pr.quote ? `"${pr.quote.text}"` : "", pr.bio].filter(Boolean).join("\n");
  // Before the run: the critic remembers what it argued, so it can hold the artist to an earlier charge.
  const priorReviews = previous.map(p => `Season ${p.season}: "${p.critic?.headline || p.critic?.title || ""}" (${p.critic?.gut || p.critic?.verdict || "?"}). You said the best was: ${String(p.critic?.best || "").slice(0, 300)} The weakest: ${String(p.critic?.weakest || "").slice(0, 400)}`).join("\n") + (previous.length ? `\n\nTHE ARTIST'S EARLIER CLAIMS:\n${earlierClaims(previous)}` : "");
  const c = await ask(client, cfg, state, prompt(root, "shared", "critic") + "\n\nPOSITION PAPER:\n" + position(root, "critic"),
    withWork(`Season ${state.season} of ${cfg.seasons}${every4 ? " (write the longer essay too)" : ""}${final ? " (final season: write the monograph essay)" : ""}.\nTHE WORK:\n${workText}\n\nTHE ARTIST'S STATEMENT:\n${stText}\n\nSPACE'S PRESS RELEASE:\n${release}\n\nSPACE'S EXHIBITION TEXT:\n${(g.exhibition_text || []).join("\n")}\n\n${facts}\n\nFrames:\n${wallText(state, 60)}\n\nThe dig:\n${trailText(state)}\n\nYOUR EARLIER REVIEWS:\n${priorReviews || "(none: this is the first)"}\n\nPASSAGES FROM YOUR READING:\n${passages.map(p => `[${p.id}] ${p.title}, p.${p.page}: ${p.text}`).join("\n\n") || "(no reading indexed yet; say so)"}\n\nEVERY CARD WITH ITS SOURCE (check here before you say something was or wasn't opened):\n${state.cards.map(c => `${c.id} [${c.mark}] ${c.title}${c.source ? " <" + c.source + ">" : " (no source)"}`).join("\n")}\n\nPAGES THE ARTIST ACTUALLY OPENED:\n${[...new Set(state.fetched || state.trail.filter(t => t.kind === "opened").map(t => t.url))].slice(0, 200).join("\n")}\n\nPAGES IT ONLY SAW IN SEARCH RESULTS (or failed to open):\n${[...new Set(state.opened)].filter(u => !wasFetched(state, u)).slice(0, 150).join("\n")}`), cfg.models.critic, "critic", either(fromStore(state), fromTexts(passages.map(p => p.text))));
  { const gg = gutOf(c.gut); if (gg) c.verdict = gg[1]; else if (c.gut) c.gut_unmatched = c.gut; }
  const visit = state.visit ? state.visit.exchanges.map(e => `${e.speaker}: ${e.text}`).join("\n") : "";
  const i = await ask(client, cfg, state, prompt(root, "shared", "institution") + "\n\nPOSITION PAPER:\n" + position(root, "institution"),
    withWork(`THE WORK:\n${workText}\nStatement: ${statementDoc.title}. Claim: ${statementDoc.claim || ""}\n${facts}\nAlready in the collection or passed over:\n${previous.map(p => `Season ${p.season}, ${p.work?.title || "?"}: ${p.institution?.decision || "?"}`).join("\n") || "(nothing yet)"}\nCurator's studio visit:\n${visit}\nThe critic's review, "${c.headline || ""}":\n${(c.review || []).join("\n")}`), cfg.models.institution, "institution", fromStore(state));
  return { gallerist: g, critic: { ...c, passages }, institution: i };
}

// Susceptibility rises after a pass or a bad review, falls after an acquisition.
export function nextSusceptibility(s, institution, critic) {
  let d = institution.decision === "acquired" ? -0.1 : 0.06;
  const r = (critic.review || []).join(" ").toLowerCase();
  if (/\b(fails|weak|unearned|thin|doesn't work)\b/.test(r)) d += 0.03;
  return Math.max(0, Math.min(1, +(s + d).toFixed(2)));
}
