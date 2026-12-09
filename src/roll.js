// Day 0: the dice. A door, an item through that door's public API, a constraint card, three presentation strategies.
import fs from "node:fs";
import path from "node:path";
import { rng, newSeed } from "./lib/rng.js";
import { richness } from "./richness.js";

const DOORS = ["wikipedia_random", "museum_object", "gov_dataset", "todays_news"];

async function getJSON(url, ua) {
  // The Art Institute asks callers to identify themselves in AIC-User-Agent; without it, requests from shared hosts can be refused.
  const r = await fetch(url, { headers: { "User-Agent": ua, "AIC-User-Agent": ua, "Accept": "application/json" }, signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error(`${r.status} from ${url}`);
  return r.json();
}

// Each door returns {title, url, summary, raw}. raw keeps the source's own fields, for raw-label captions.
export const doors = {
  async wikipedia_random(R, ua) {
    const j = await getJSON("https://en.wikipedia.org/api/rest_v1/page/random/summary", ua);
    return { title: j.title, url: j.content_urls?.desktop?.page, summary: j.extract, raw: { pageid: j.pageid, description: j.description, timestamp: j.timestamp } };
  },
  async museum_object(R, ua) {
    try { return await doors.aic_object(R, ua); }
    catch (e) { const m = await doors.met_object(R, ua); m.raw.aic_fault = e.message; return m; }
  },
  async met_object(R, ua) {
    // The Met's open-access API: public-domain objects with images.
    const ids = (await getJSON("https://collectionapi.metmuseum.org/public/collection/v1/search?isPublicDomain=true&hasImages=true&q=*", ua)).objectIDs || [];
    if (!ids.length) throw new Error("The Met returned no objects");
    const a = await getJSON(`https://collectionapi.metmuseum.org/public/collection/v1/objects/${R.pick(ids)}`, ua);
    return { title: a.title, url: a.objectURL, summary: [a.artistDisplayName, a.objectDate, a.medium, a.culture].filter(Boolean).join(". "), raw: { source: "met", objectID: a.objectID, department: a.department, creditLine: a.creditLine, accessionNumber: a.accessionNumber, classification: a.classification } };
  },
  async aic_object(R, ua) {
    // Art Institute of Chicago: public, no key. Pick a random page of public-domain works with images.
    const first = await getJSON("https://api.artic.edu/api/v1/artworks/search?query[term][is_public_domain]=true&limit=1&fields=id", ua);
    const total = Math.min(first.pagination.total, 10000); // the search API caps deep paging
    const n = R.int(total);
    const j = await getJSON(`https://api.artic.edu/api/v1/artworks/search?query[term][is_public_domain]=true&limit=1&from=${n}&fields=id,title,artist_display,date_display,medium_display,credit_line,place_of_origin,department_title,main_reference_number`, ua);
    const a = j.data[0];
    return { title: a.title, url: `https://www.artic.edu/artworks/${a.id}`, summary: [a.artist_display, a.date_display, a.medium_display].filter(Boolean).join(". "), raw: a };
  },
  async gov_dataset(R, ua) {
    // data.gov's catalogue API. The dry run's fault: the website ignored the page offset; the API does not.
    const first = await getJSON("https://catalog.data.gov/api/3/action/package_search?rows=0", ua);
    const n = R.int(first.result.count);
    const j = await getJSON(`https://catalog.data.gov/api/3/action/package_search?rows=1&start=${n}`, ua);
    const d = j.result.results[0];
    return { title: d.title, url: `https://catalog.data.gov/dataset/${d.name}`, summary: (d.notes || "").slice(0, 800), raw: { organization: d.organization?.title, maintainer: d.maintainer || "n/a", metadata_created: d.metadata_created, metadata_modified: d.metadata_modified, resources: (d.resources || []).slice(0, 8).map(x => ({ name: x.name, url: x.url, format: x.format })), offset: n, of: first.result.count } };
  },
  async todays_news(R, ua) {
    // Wikipedia's "In the news" for today: no key, no paywall.
    const d = new Date(), p = n => String(n).padStart(2, "0");
    const j = await getJSON(`https://en.wikipedia.org/api/rest_v1/feed/featured/${d.getUTCFullYear()}/${p(d.getUTCMonth() + 1)}/${p(d.getUTCDate())}`, ua);
    const items = j.news || [];
    if (!items.length) throw new Error("No news items today");
    const it = R.pick(items);
    const text = it.story.replace(/<[^>]+>/g, "");
    const link = it.links?.[0];
    return { title: text.slice(0, 120), url: link?.content_urls?.desktop?.page, summary: text, raw: { linked_articles: (it.links || []).map(l => l.title) } };
  }
};

// The first part of the primary material itself, so the dig starts inside it rather than with writing about it.
const strip = h => h.replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
async function readSome(url, ua, chars) {
  const r = await fetch(url, { headers: { "User-Agent": ua, "Range": `bytes=0-${chars * 2}` }, redirect: "follow", signal: AbortSignal.timeout(25000) });
  if (!r.ok && r.status !== 206) throw new Error(`${r.status} from ${url}`);
  const reader = r.body.getReader(), dec = new TextDecoder(); let out = "";
  while (out.length < chars * 2) { const { done, value } = await reader.read(); if (done) break; out += dec.decode(value, { stream: true }); }
  reader.cancel().catch(() => {});
  return { text: out, type: r.headers.get("content-type") || "" };
}
export async function primarySample(door, item, ua, chars = 12000) {
  if (door === "gov_dataset") {
    const res = (item.raw?.resources || []).find(x => /csv|json|xml|txt|tsv/i.test(x.format || x.url || "")) || (item.raw?.resources || [])[0];
    if (!res?.url) return null;
    const { text, type } = await readSome(res.url, ua, chars);
    return { what: `data file "${res.name || res.url}" (${res.format || type})`, url: res.url, text: (/html/.test(type) ? strip(text) : text).slice(0, chars) };
  }
  if (door === "museum_object" && item.raw?.source === "met") {
    const j = await getJSON(`https://collectionapi.metmuseum.org/public/collection/v1/objects/${item.raw.objectID}`, ua);
    const { primaryImage, primaryImageSmall, additionalImages, constituents, ...rest } = j;
    return { what: "full museum record (The Met)", url: item.url, text: JSON.stringify({ ...rest, constituents }, null, 1).slice(0, chars) };
  }
  if (door === "museum_object") {
    const id = item.raw?.id; if (!id) return null;
    const j = await getJSON(`https://api.artic.edu/api/v1/artworks/${id}?fields=title,artist_display,date_display,medium_display,dimensions,inscriptions,provenance_text,exhibition_history,publication_history,credit_line,description,subject_titles,material_titles,technique_titles,place_of_origin`, ua);
    return { what: "full museum record", url: item.url, text: strip(JSON.stringify(j.data, null, 1)).slice(0, chars) };
  }
  const title = door === "todays_news" ? item.raw?.linked_articles?.[0] : item.title;
  if (!title) return null;
  const { text } = await readSome(`https://en.wikipedia.org/api/rest_v1/page/html/${encodeURIComponent(title.replace(/ /g, "_"))}`, ua, chars * 3);
  return { what: "full article text", url: `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, "_"))}`, text: strip(text).slice(0, chars) };
}

// The doors rotate rather than being rolled fresh: across a run each door comes up about equally, never twice in a row.
// (All six seasons before this change rolled or fell back to Wikipedia, and the work kept finding the same kind of gap.)
// The least-used doors are eligible; the dice choose among them.
export function doorOrder(previous, R) {
  const used = Object.fromEntries(DOORS.map(d => [d, 0]));
  for (const p of previous) if (p?.door in used) used[p.door]++;
  const last = previous.at(-1)?.door;
  const min = Math.min(...DOORS.map(d => used[d]));
  let pool = DOORS.filter(d => used[d] === min && d !== last);
  if (!pool.length) pool = DOORS.filter(d => d !== last);
  const first = R.pick(pool);
  // If a door fails, try the other doors (least-used first) before anything else.
  const rest = DOORS.filter(d => d !== first).sort((a, b) => used[a] - used[b] || (a === last) - (b === last));
  return [first, ...rest];
}

export async function roll({ root, season, cfg, archive, mock, previous }) {
  const seed = newSeed();
  const R = rng(seed);
  const constraints = JSON.parse(fs.readFileSync(path.join(root, "config/constraints.json"), "utf8"));
  const strategies = JSON.parse(fs.readFileSync(path.join(root, "config/strategies.json"), "utf8"));
  const usedCards = previous.map(p => p.constraint?.n).filter(Boolean);
  const cardPool = constraints.filter(c => !usedCards.includes(c.n) && !(season === 1 && c.not_season_1));
  const card = R.pick(cardPool.length ? cardPool : constraints);
  // Presentation is no longer dealt: on Day 6 the artist picks its spine from the ten strategies, each usable twice a run.
  void strategies;
  const order = doorOrder(previous || [], R);
  let item, fault = null, finalDoor = order[0];
  if (mock) item = { title: "College Scorecard", url: "https://catalog.data.gov/dataset/college-scorecard", summary: "Mock item for offline tests.", raw: { maintainer: "n/a" } };
  else {
    const faults = [];
    for (const d of order) {
      try { item = await doors[d](R, cfg.user_agent); finalDoor = d; break; }
      catch (e) { faults.push(`${d} failed (${e.message})`); }
    }
    if (!item) throw new Error(`every door failed: ${faults.join("; ")}`);
    if (faults.length) fault = `${faults.join("; ")}; used ${finalDoor}`;
  }
  let primary = null;
  if (!mock && cfg.features?.primary_material !== false) { try { primary = await primarySample(finalDoor, item, cfg.user_agent, cfg.dig?.primary_sample_chars || 12000); } catch (e) { primary = { what: "unavailable", url: item.url, text: `Could not read the primary material automatically (${e.message}). Fetch it yourself first.` }; } }
  const out = {
    season, seed, door: finalDoor, item, fault, primary,
    constraint: card,
    presentation: { chaos_dial: cfg.chaos_dial[season - 1] ?? 3 },
    rolled_at: new Date().toISOString()
  };
  out.richness = richness(out);
  archive.file_once("roll.json", out);
  return out;
}
