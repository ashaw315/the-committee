// Day 0: the dice. A door, an item through that door's public API, a constraint card, three presentation strategies.
import fs from "node:fs";
import path from "node:path";
import { rng, newSeed } from "./lib/rng.js";
import { richness } from "./richness.js";
import { pickWrench } from "./wrench.js";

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
    // Bug fix: from GitHub's runners the Art Institute refused deep random paging and the Met's search is gone,
    // so every museum roll had silently fallen back to Wikipedia. Three open collections now, tried in random order.
    const order = ["met_object", "cleveland_object", "aic_object"];
    for (let i = order.length - 1; i > 0; i--) { const j = R.int(i + 1); [order[i], order[j]] = [order[j], order[i]]; }
    const faults = [];
    for (const d of order) { try { const it = await doors[d](R, ua); if (faults.length) it.raw.museum_faults = faults; return it; } catch (e) { faults.push(`${d}: ${e.message}`); } }
    throw new Error(faults.join("; "));
  },
  async met_object(R, ua) {
    // The Met: the full object list (about 500,000 ids) works; many ids are empty, so try a few.
    const ids = (await getJSON("https://collectionapi.metmuseum.org/public/collection/v1/objects", ua)).objectIDs || [];
    for (let k = 0; k < 6; k++) {
      try {
        const a = await getJSON(`https://collectionapi.metmuseum.org/public/collection/v1/objects/${R.pick(ids)}`, ua);
        if (!a.title) continue;
        return { title: a.title, url: a.objectURL, summary: [a.artistDisplayName, a.objectDate, a.medium, a.culture].filter(Boolean).join(". "), raw: { source: "met", objectID: a.objectID, department: a.department, creditLine: a.creditLine, accessionNumber: a.accessionNumber, classification: a.classification } };
      } catch { /* an empty id; try another */ }
    }
    throw new Error("no Met object found in six tries");
  },
  async cleveland_object(R, ua) {
    const total = (await getJSON("https://openaccess-api.clevelandart.org/api/artworks/?limit=1&fields=id", ua)).info?.total || 60000;
    const j = await getJSON(`https://openaccess-api.clevelandart.org/api/artworks/?limit=1&skip=${R.int(total)}`, ua);
    const a = j.data?.[0]; if (!a) throw new Error("Cleveland returned no object");
    return { title: a.title, url: a.url, summary: [a.creators?.[0]?.description, a.creation_date, a.technique, a.culture?.[0]].filter(Boolean).join(". "), raw: { source: "cleveland", id: a.id, accession_number: a.accession_number, department: a.department, type: a.type, credit_line: a.creditline } };
  },
  async aic_object(R, ua) {
    // Art Institute of Chicago: plain listing, within the first 10,000 records the API will page to.
    const j = await getJSON(`https://api.artic.edu/api/v1/artworks?limit=1&page=${1 + R.int(10000)}&fields=id,title,artist_display,date_display,medium_display,credit_line,place_of_origin,department_title,main_reference_number`, ua);
    const a = j.data?.[0]; if (!a) throw new Error("AIC returned no object");
    return { title: a.title, url: `https://www.artic.edu/artworks/${a.id}`, summary: [a.artist_display, a.date_display, a.medium_display].filter(Boolean).join(". "), raw: { source: "aic", ...a } };
  },
  async gov_dataset(R, ua) {
    // Bug fix: data.gov's catalogue API is gone (404). The Socrata discovery API indexes the open-data portals of
    // many governments and cities, with no key; each dataset's rows can be read directly.
    const first = await getJSON("https://api.us.socrata.com/api/catalog/v1?only=dataset&limit=1", ua);
    const n = R.int(Math.min(first.resultSetSize || 10000, 10000));
    const j = await getJSON(`https://api.us.socrata.com/api/catalog/v1?only=dataset&limit=1&offset=${n}`, ua);
    const d = j.results?.[0]; if (!d) throw new Error("Socrata returned no dataset");
    const r = d.resource || {}, dom = d.metadata?.domain;
    return { title: r.name, url: d.permalink || d.link, summary: (r.description || "").slice(0, 800), raw: { domain: dom, attribution: r.attribution || "n/a", updatedAt: r.updatedAt, createdAt: r.createdAt, columns: (r.columns_name || []).slice(0, 40), category: d.classification?.domain_category, resources: dom && r.id ? [{ name: `${r.name} (first rows)`, url: `https://${dom}/resource/${r.id}.json?$limit=40`, format: "JSON" }, { name: `${r.name} (CSV)`, url: `https://${dom}/api/views/${r.id}/rows.csv?accessType=DOWNLOAD`, format: "CSV" }] : [], offset: n, of: first.resultSetSize } };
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
  if (door === "museum_object" && item.raw?.source === "cleveland") {
    const j = await getJSON(`https://openaccess-api.clevelandart.org/api/artworks/${item.raw.id}`, ua);
    const { images, alternate_images, ...rest } = j.data || {};
    return { what: "full museum record (Cleveland Museum of Art)", url: item.url, text: JSON.stringify(rest, null, 1).slice(0, chars) };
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
    wrench: pickWrench(previous || [], R, cfg),
    presentation: { chaos_dial: cfg.chaos_dial[season - 1] ?? 3 },
    rolled_at: new Date().toISOString()
  };
  out.richness = richness(out);
  archive.file_once("roll.json", out);
  return out;
}
