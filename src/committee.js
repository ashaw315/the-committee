// The curator's studio visit (Day 3) and the committee's responses (Day 7).
import fs from "node:fs";
import path from "node:path";
import { prompt, jsonOf, track } from "./lib/claude.js";

export function position(root, agent) {
  const p = path.join(root, "archive", "formation", agent + ".md");
  return fs.existsSync(p) ? fs.readFileSync(p, "utf8") : "(Formation has not run yet; act on your mandate alone and say so.)";
}

const wallText = (state, n = 80) => state.cards.slice(0, n).map(c => `${c.id} [${c.mark}] ${c.title}: ${c.fact}`).join("\n");
const trailText = state => state.trail.filter(t => ["move", "hyp", "hyp_broken", "breaker", "notice", "question"].includes(t.kind)).map(t => `Day ${t.day} ${t.kind}: ${t.text}`).join("\n");

async function ask(client, cfg, state, system, user, model) {
  const msg = await client.create({ model: model || cfg.models.default, max_tokens: cfg.budget.max_tokens, system, messages: [{ role: "user", content: user }] });
  track(state, msg);
  return jsonOf(msg);
}

export async function curatorVisit({ client, root, cfg, state, roll }) {
  const system = prompt(root, "shared", "curator") + "\n\nPOSITION PAPER:\n" + position(root, "institution");
  const user = `Starting point: ${roll.item.title}. Constraint: ${roll.constraint.name}.\nArtist's question: ${state.question}\nArtist's susceptibility: ${state.susceptibility.toFixed(2)}\n\nTRAIL SO FAR:\n${trailText(state)}\n\nWALL SO FAR:\n${wallText(state)}`;
  const v = await ask(client, cfg, state, system, user);
  state.trail.push({ day: 3, kind: "visit", text: v.exchanges?.[0]?.text || "" });
  return v;
}

export async function statement({ client, root, cfg, state, roll }) {
  const system = prompt(root, "shared", "statement");
  const strings = state.strings.map(s => `${s.from} ${s.verb} ${s.to} [${s.type}] (${s.reason})`).join("\n");
  const hyps = state.hypotheses.map(h => `${h.id} (${h.status}) ${h.text}${h.breaker ? " | breaker: " + h.breaker : ""}${h.by ? " | broken by: " + h.by : ""}`).join("\n");
  const user = `Starting point: ${roll.item.title} (${roll.item.url}). Constraint: ${roll.constraint.name}.\nFirst notice: ${state.first_notice}\nQuestion: ${state.question}\nWhy the dig stopped: ${state.stopped?.why || "budget"}\n\nWALL:\n${wallText(state, 300)}\n\nSTRINGS:\n${strings}\n\nHYPOTHESES:\n${hyps}\n\nSOURCES OPENED: ${[...new Set(state.opened)].slice(0, 200).join(" ")}`;
  return ask(client, cfg, state, system, user, cfg.models.statement);
}

function retrieve(root, query, k = 8) {
  const p = path.join(root, "critic", "index.json");
  if (!fs.existsSync(p)) return [];
  return import("minisearch").then(({ default: MiniSearch }) => {
    const raw = JSON.parse(fs.readFileSync(p, "utf8"));
    const ms = MiniSearch.loadJS(raw.index, { fields: ["text", "title"], storeFields: ["title", "text", "page"] });
    return ms.search(query, { prefix: true, fuzzy: 0.1 }).slice(0, k).map(r => ({ id: r.id, title: r.title, page: r.page, text: r.text }));
  });
}

export async function day7({ client, root, cfg, state, roll, statementDoc, work, previous }) {
  const earlier = previous.map(p => `Season ${p.season}: ${p.work?.title || "?"}. ${p.gallerist?.story?.text || ""}`).join("\n");
  const g = await ask(client, cfg, state, prompt(root, "shared", "gallerist") + "\n\nPOSITION PAPER:\n" + position(root, "gallerist"),
    `This season's work: ${work.description}\nStatement: ${statementDoc.title}\n${statementDoc.paragraphs.map(p => p.text).join("\n")}\n\nEarlier seasons and the story so far:\n${earlier || "(first season)"}`);
  const query = [statementDoc.title, ...statementDoc.paragraphs.filter(p => p.part === "means").map(p => p.text), work.description].join(" ");
  const passages = await retrieve(root, query);
  const every4 = state.season % 4 === 0, final = state.season === cfg.seasons;
  const c = await ask(client, cfg, state, prompt(root, "shared", "critic") + "\n\nPOSITION PAPER:\n" + position(root, "critic"),
    `Season ${state.season}${every4 ? " (write the longer essay too)" : ""}${final ? " (final season: write the monograph essay)" : ""}.\nThe work: ${work.description}\nStatement:\n${statementDoc.paragraphs.map(p => `[${p.mark}] ${p.text}`).join("\n")}\nThe gallerist's context: ${g.context?.kind}: ${g.context?.text || ""}\nThe gallerist's story: ${g.story?.text}\n\nFrames:\n${wallText(state, 60)}\n\nThe dig:\n${trailText(state)}\n\nPASSAGES FROM YOUR READING:\n${passages.map(p => `[${p.id}] ${p.title}, p.${p.page}: ${p.text}`).join("\n\n") || "(no reading indexed yet; say so)"}`, cfg.models.critic);
  const visit = state.visit ? state.visit.exchanges.map(e => `${e.speaker}: ${e.text}`).join("\n") : "";
  const i = await ask(client, cfg, state, prompt(root, "shared", "institution") + "\n\nPOSITION PAPER:\n" + position(root, "institution"),
    `The work: ${work.description}\nStatement: ${statementDoc.title}\nCurator's studio visit:\n${visit}\nThe critic's review:\n${(c.review || []).join("\n")}`);
  return { gallerist: g, critic: { ...c, passages }, institution: i };
}

// Susceptibility rises after a pass or a bad review, falls after an acquisition.
export function nextSusceptibility(s, institution, critic) {
  let d = institution.decision === "acquired" ? -0.1 : 0.06;
  const r = (critic.review || []).join(" ").toLowerCase();
  if (/\b(fails|weak|unearned|thin|doesn't work)\b/.test(r)) d += 0.03;
  return Math.max(0, Math.min(1, +(s + d).toFixed(2)));
}
