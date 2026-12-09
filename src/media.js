// Pictures, moving images and data kept during the dig.
// The artist can only keep what an open-licence source vouches for in its own data: Wikimedia Commons, the Art Institute
// of Chicago and the Cleveland Museum of Art (public domain). The registrar checks the licence, downloads the file, and files its credit.
// Anything else is linked and described, never copied.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const OPEN = /^(public domain|pd|cc0|cc[- ]?by(?:[- ]sa)?(?:[- ][\d.]+)?)\b/i;
const NOT_OPEN = /\b(nc|nd|non-?commercial|no ?deriv|fair use|all rights)\b/i;
const strip = s => String(s || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const LIMITS = { image_bytes: 12e6, video_bytes: 40e6, data_bytes: 5e6, per_season_bytes: 120e6, per_season_items: 40 };

async function getJSON(url, ua) {
  const r = await fetch(url, { headers: { "User-Agent": ua, Accept: "application/json" }, signal: AbortSignal.timeout(25000) });
  if (!r.ok) throw new Error(`${r.status} from ${new URL(url).host}`);
  return r.json();
}

export const MEDIA_TOOLS = [
  { name: "find_media", description: "Search openly licensed pictures and moving images (Wikimedia Commons, the Art Institute of Chicago, the Cleveland Museum of Art) for something on your wall: a place, an object, a document, a map, a person who chose public life, footage. Returns candidates with their licence and credit. Only these can be kept.", input_schema: { type: "object", properties: { query: { type: "string" }, kind: { type: "string", enum: ["image", "video", "any"] } }, required: ["query"] } },
  { name: "keep_media", description: "Keep one candidate from find_media. The registrar checks its licence, downloads it into the work's media folder and files its credit. Say which card it is evidence for and why the work might show it.", input_schema: { type: "object", properties: { id: { type: "string" }, card: { type: "string" }, why: { type: "string" } }, required: ["id", "why"] } },
  { name: "keep_data", description: "Keep a data file you have opened or that the roll lists (CSV, JSON, TSV, XML or text, up to 5 MB) so the work can read the real numbers.", input_schema: { type: "object", properties: { url: { type: "string" }, why: { type: "string" } }, required: ["url", "why"] } }
];

async function commons(q, kind, ua) {
  const u = `https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrnamespace=6&gsrlimit=10&gsrsearch=${encodeURIComponent(q + (kind === "video" ? " filetype:video" : kind === "image" ? " filetype:bitmap" : ""))}&prop=imageinfo&iiprop=url|size|mime|extmetadata&iiurlwidth=1600`;
  const j = await getJSON(u, ua);
  return Object.values(j.query?.pages || {}).map(p => {
    const ii = p.imageinfo?.[0] || {}, m = ii.extmetadata || {};
    const lic = strip(m.LicenseShortName?.value);
    const video = /^video\//.test(ii.mime);
    return { source: "Wikimedia Commons", title: p.title.replace(/^File:/, ""), kind: video ? "video" : "image", mime: ii.mime, bytes: ii.size,
      file: video ? ii.url : (ii.thumburl || ii.url), page: ii.descriptionurl, licence: lic || "unknown",
      credit: strip(m.Artist?.value) || strip(m.Credit?.value) || "unknown", description: strip(m.ImageDescription?.value).slice(0, 240),
      open: !!lic && OPEN.test(lic) && !NOT_OPEN.test(lic) };
  }).filter(c => /^(image|video)\//.test(c.mime || ""));
}
async function artic(q, ua) {
  // Bug fix: the public-domain query term is refused from GitHub's runners (403), so filter on the field instead.
  const j = await getJSON(`https://api.artic.edu/api/v1/artworks/search?q=${encodeURIComponent(q)}&limit=12&fields=id,title,artist_display,date_display,image_id,credit_line,is_public_domain`, ua);
  return (j.data || []).filter(a => a.image_id && a.is_public_domain).slice(0, 6).map(a => ({ source: "Art Institute of Chicago", title: `${a.title}, ${a.date_display || ""}`, kind: "image", mime: "image/jpeg",
    file: `https://www.artic.edu/iiif/2/${a.image_id}/full/1686,/0/default.jpg`, page: `https://www.artic.edu/artworks/${a.id}`, licence: "Public domain (CC0)",
    credit: `${strip(a.artist_display)}. ${a.credit_line || "Art Institute of Chicago"}`, description: "", open: true }));
}
// Bug fix: the Met's search endpoint is gone (410); the Cleveland Museum of Art's open-access search replaces it.
async function cleveland(q, ua) {
  const j = await getJSON(`https://openaccess-api.clevelandart.org/api/artworks/?q=${encodeURIComponent(q)}&cc0=1&has_image=1&limit=6`, ua);
  return (j.data || []).filter(a => a.images?.web?.url).map(a => ({ source: "Cleveland Museum of Art", title: `${a.title}${a.creation_date ? ", " + a.creation_date : ""}`, kind: "image", mime: "image/jpeg",
    file: a.images.web.url, page: a.url, licence: "Public domain (CC0)", credit: `${a.creators?.[0]?.description || "Unknown"}. ${a.creditline || "Cleveland Museum of Art"}`, description: "", open: true }));
}

const ext = (mime, url) => ({ "image/jpeg": ".jpg", "image/png": ".png", "image/gif": ".gif", "image/webp": ".webp", "image/svg+xml": ".svg", "video/webm": ".webm", "video/ogg": ".ogv", "video/mp4": ".mp4" }[mime] || path.extname(new URL(url).pathname).slice(0, 6) || ".bin");
async function download(url, file, cap, ua) {
  const r = await fetch(url, { headers: { "User-Agent": ua }, redirect: "follow", signal: AbortSignal.timeout(60000) });
  if (!r.ok) throw new Error(`${r.status}`);
  const len = Number(r.headers.get("content-length") || 0);
  if (len && len > cap) throw new Error(`file is ${(len / 1e6).toFixed(1)} MB, over the ${(cap / 1e6).toFixed(0)} MB limit`);
  const buf = Buffer.from(await r.arrayBuffer());
  if (buf.length > cap) throw new Error(`file is over the ${(cap / 1e6).toFixed(0)} MB limit`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, buf);
  return buf.length;
}
// Stills from a kept video, if ffmpeg is installed: a poster and six frames, so the work and the book can show it.
function stills(file) {
  try {
    const base = file.replace(/\.[^.]+$/, "");
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", file, "-vf", "fps=1/5,scale=960:-2", "-frames:v", "6", `${base}-%02d.jpg`], { timeout: 120000 });
    return fs.readdirSync(path.dirname(file)).filter(f => f.startsWith(path.basename(base) + "-") && f.endsWith(".jpg")).map(f => "media/" + f);
  } catch { return []; }
}

export async function mediaTool(state, day, name, input, { mediaDir, ua }) {
  state.media ||= []; state.media_candidates ||= {};
  const used = state.media.reduce((a, m) => a + (m.bytes || 0), 0);
  try {
    if (name === "find_media") {
      const kind = input.kind || "any";
      const lists = await Promise.allSettled([commons(input.query, kind, ua), ...(kind === "video" ? [] : [artic(input.query, ua), cleveland(input.query, ua)])]);
      const found = lists.flatMap(l => l.status === "fulfilled" ? l.value : []).filter(c => kind === "any" || c.kind === kind).slice(0, 12);
      state.trail.push({ day, kind: "media_search", text: input.query });
      if (!found.length) return "Nothing openly licensed found. Try other words, or link the image and describe it on a card instead.";
      return found.map(c => {
        const id = "M" + (Object.keys(state.media_candidates).length + 1);
        state.media_candidates[id] = c;
        return `${id} [${c.kind}${c.open ? "" : ", NOT OPEN: cannot be kept"}] ${c.title} | ${c.licence} | ${c.credit.slice(0, 90)} | ${c.source}${c.bytes ? ` | ${(c.bytes / 1e6).toFixed(1)} MB` : ""}${c.description ? " | " + c.description.slice(0, 120) : ""}`;
      }).join("\n");
    }
    if (name === "keep_media") {
      const c = state.media_candidates[input.id];
      if (!c) return "No such candidate. Use an id from find_media.";
      if (!c.open) return `Refused: "${c.licence}" is not an open licence. Link it on a card and describe it instead.`;
      if (state.media.length >= LIMITS.per_season_items || used > LIMITS.per_season_bytes) return "Refused: the season's media allowance is used up. Keep only what the work needs.";
      if (state.media.some(m => m.file_url === c.file)) return "Already kept.";
      const id = "MD" + String(state.media.length + 1).padStart(2, "0"), rel = `media/${id}${ext(c.mime, c.file)}`;
      const bytes = await download(c.file, path.join(mediaDir, rel), c.kind === "video" ? LIMITS.video_bytes : LIMITS.image_bytes, ua);
      const frames = c.kind === "video" ? stills(path.join(mediaDir, rel)) : [];
      state.media.push({ id, kind: c.kind, path: rel, frames, title: c.title, credit: c.credit, licence: c.licence, source: c.source, page: c.page, file_url: c.file, card: input.card || null, why: input.why, bytes, day });
      state.opened.push(c.page);
      state.trail.push({ day, kind: "kept_media", text: `${id} ${c.title} (${c.licence})`, url: c.page });
      return `Kept as ${id} at ${rel}${frames.length ? ` with ${frames.length} stills` : ""}. Credit: ${c.credit.slice(0, 120)}. ${c.licence}. Pin a card for it if it is evidence, citing ${c.page}.`;
    }
    if (name === "keep_data") {
      const u = input.url || "";
      const known = state.opened.includes(u) || JSON.stringify(state.roll?.item?.raw || {}).includes(u);
      if (!known) return "Refused: keep only a data file you have opened or that the roll lists.";
      if (!/\.(csv|json|tsv|xml|txt)(\?|$)/i.test(u) && !/format=(csv|json)/i.test(u)) return "Refused: data must be CSV, JSON, TSV, XML or text.";
      const id = "DT" + String(state.media.filter(m => m.kind === "data").length + 1).padStart(2, "0"), rel = `media/${id}${path.extname(new URL(u).pathname) || ".txt"}`;
      const bytes = await download(u, path.join(mediaDir, rel), LIMITS.data_bytes, ua);
      state.media.push({ id, kind: "data", path: rel, title: path.basename(new URL(u).pathname), source: new URL(u).host, page: u, why: input.why, bytes, day });
      state.trail.push({ day, kind: "kept_data", text: `${id} ${u}`, url: u });
      return `Kept as ${id} at ${rel} (${(bytes / 1e3).toFixed(0)} KB). The work can fetch it at that path.`;
    }
  } catch (e) { return `Could not do that: ${e.message}.`; }
  return "Unknown media tool.";
}

export const mediaList = state => (state.media || []).map(m => `${m.id} [${m.kind}] ${m.path}${m.frames?.length ? ` (stills: ${m.frames.join(", ")})` : ""} | ${m.title} | credit: ${m.credit || m.source} | ${m.licence || "data"} | ${m.page}${m.card ? ` | evidence for ${m.card}` : ""} | ${m.why}`).join("\n");
