// Status, spend and alerts for the unattended run (after the-product's loop).
// Every morning writes one status line; a failure, a pause at the spend ceiling or a season behind sends an email.
import fs from "node:fs";
import path from "node:path";
import { costOf } from "./lib/claude.js";
import { Archive } from "./lib/archive.js";

// What the run has spent so far: every season's recorded usage, priced at the config's rates.
export function spentSoFar(out, cfg) {
  const dir = path.join(out, "archive");
  if (!fs.existsSync(dir)) return 0;
  let usd = 0;
  for (const s of fs.readdirSync(dir).filter(d => /^S\d\d$/.test(d))) {
    try { const st = JSON.parse(fs.readFileSync(path.join(dir, s, "state.json"), "utf8")); usd += costOf(st.usage, cfg.prices_per_million).total_usd || 0; } catch { /* a season with no state yet */ }
  }
  return +usd.toFixed(2);
}

// The spend ceiling: before a step, will it fit under the run's budget?
export function fits(out, cfg, n) {
  const ceiling = cfg.budget?.run_usd;
  if (!ceiling) return { ok: true };
  const spent = spentSoFar(out, cfg), est = (cfg.budget?.step_estimate_usd || [])[n] ?? 1;
  return { ok: spent + est <= ceiling, spent, est, ceiling };
}

export function writeStatus(out, line) {
  const stamp = new Date().toISOString().slice(0, 16).replace("T", " ") + " UTC";
  fs.mkdirSync(path.join(out, "archive"), { recursive: true });
  fs.writeFileSync(path.join(out, "STATUS.md"), `${stamp}: ${line}\n`);
  fs.appendFileSync(path.join(out, "archive", "status.log"), `${stamp}: ${line}\n`);
  console.log(`status: ${line}`);
}

export async function alert(subject, text) {
  const key = process.env.RESEND_API_KEY, to = process.env.ALERT_EMAIL;
  if (!key || !to) { console.log(`(no alert email configured) ${subject}`); return false; }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: process.env.ALERT_FROM || "The Committee <onboarding@resend.dev>", to: [to], subject: `The Committee: ${subject}`, text }),
    });
    if (!res.ok) console.error(`The alert email was not sent (HTTP ${res.status}).`);
    return res.ok;
  } catch (e) { console.error(`The alert email was not sent (${e.message}).`); return false; }
}

// Plain words for a failure, with what to do about it.
export function explain(e) {
  const m = String(e?.message || e);
  if (/usage limits|credit balance is too low/i.test(m)) return { why: "the Anthropic workspace is out of credits or at its spending limit", fix: "Raise the limit or add credits in the Anthropic Console (Settings, Limits / Plans & Billing). The next morning's run catches up on its own." };
  if (/overloaded|529|rate.?limit|429/i.test(m)) return { why: "the model was overloaded or rate-limited", fix: "Nothing to do: the next morning's run catches up on its own." };
  return { why: m.slice(0, 300), fix: "Read the run's log in GitHub Actions. The next morning's run tries the step again." };
}

// Which steps a season has finished, from what is filed.
export function stepDone(out, season, n) {
  const st = Archive.load(out, season, "state.json") || {};
  if (n === 0) return !!Archive.load(out, season, "roll.json") && (st.days_done || []).includes(1);
  if (n >= 1 && n <= 4) return (st.days_done || []).includes(n + 1) || (!!st.stopped && st.stopped.day <= n + 1);
  if (n === 5) return !!Archive.load(out, season, "work.json");
  if (n === 6) return !!Archive.load(out, season, "committee.json");
  return true;
}
