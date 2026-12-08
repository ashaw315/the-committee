// No plagiarism. Everything an agent reads is fingerprinted; everything it writes is checked against those fingerprints
// before it is filed. A fingerprint is a number made from nine consecutive words, so no source text is stored.
// Allowed: a quotation of up to 15 words in quotation marks. Anything else that repeats nine words of a source is sent
// back to be rewritten in the agent's own words, and withdrawn if it is still too close.
export const N = 9, QUOTE_MAX = 15;

const words = t => String(t || "").toLowerCase().replace(/[’']/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim().split(" ").filter(Boolean);
function fnv(s) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h; }
export function fingerprints(text) { const w = words(text), out = []; for (let i = 0; i + N <= w.length; i++) out.push(fnv(w.slice(i, i + N).join(" "))); return out; }

// Add a source text's fingerprints to a season's store (state.fp, kept as base-36 strings so it files as JSON).
export function remember(state, text) {
  if (!text || text.length < 80) return;
  const s = new Set(state.fp || []);
  for (const h of fingerprints(text)) s.add(h.toString(36));
  state.fp = [...s];
}

// Quotations under the limit, in quotation marks, are allowed; longer ones are flagged.
function splitQuotes(text) {
  const long = [];
  const outside = String(text || "").replace(/[“"]([^”"]{1,600})[”"]/g, (m, q) => { if (words(q).length > QUOTE_MAX) { long.push(q.slice(0, 160)); return m; } return " "; });
  return { outside, long };
}

// Check one text. `has(h)` says whether a fingerprint is in the sources. Returns the copied runs, in the writer's words.
export function check(text, has) {
  const { outside, long } = splitQuotes(text);
  const raw = String(outside).split(/\s+/).filter(Boolean), w = words(outside);
  const hits = [];
  for (let i = 0; i + N <= w.length; i++) if (has(fnv(w.slice(i, i + N).join(" ")))) hits.push(i);
  const runs = [];
  for (const i of hits) { const last = runs.at(-1); if (last && i <= last.end) last.end = i + N; else runs.push({ start: i, end: i + N }); }
  // Map normalised word positions back to the original text closely enough to show the passage.
  const shown = runs.map(r => raw.slice(r.start, Math.min(raw.length, r.end + 1)).join(" ").slice(0, 200));
  return { copied: shown, long_quotes: long, ok: !runs.length && !long.length };
}

export const fromStore = state => { const s = new Set((state.fp || []).map(x => parseInt(x, 36))); return h => s.has(h); };
export const fromTexts = texts => { const s = new Set(); for (const t of texts) for (const h of fingerprints(t)) s.add(h); return h => s.has(h); };
export const either = (...fs) => h => fs.some(f => f(h));

// Every string inside a JSON reply, with a path to put it back.
export function strings(obj, p = []) {
  if (typeof obj === "string") return [{ p, v: obj }];
  if (Array.isArray(obj)) return obj.flatMap((x, i) => strings(x, [...p, i]));
  if (obj && typeof obj === "object") return Object.entries(obj).flatMap(([k, v]) => /^(sources|url|source|passage_id|mark|part|verdict|check)$/.test(k) ? [] : strings(v, [...p, k]));
  return [];
}
export function setAt(obj, p, v) { let o = obj; for (const k of p.slice(0, -1)) o = o[k]; o[p.at(-1)] = v; }

// Withdraw any sentence still too close to a source after the rewrite.
export function withdraw(text, has) {
  return String(text).split(/(?<=[.!?])\s+/).map(s => check(s, has).ok ? s : "[Withdrawn by the registrar: too close to its source.]").join(" ");
}

export function report(results) {
  const bad = results.filter(r => !r.ok);
  return bad.map(r => `- ${r.where}: ${r.copied.map(c => `"${c}"`).join("; ")}${r.long_quotes.length ? ` | quotation over ${QUOTE_MAX} words: "${r.long_quotes.join('"; "')}"` : ""}`).join("\n");
}
