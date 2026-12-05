// Day 0: the dice. A door, an item through that door's public API, a constraint card, three presentation strategies.
import fs from "node:fs";
import path from "node:path";
import { rng, newSeed } from "./lib/rng.js";

const DOORS = ["wikipedia_random", "museum_object", "gov_dataset", "todays_news"];

async function getJSON(url, ua) {
  const r = await fetch(url, { headers: { "User-Agent": ua, "Accept": "application/json" } });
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

export async function roll({ root, season, cfg, archive, mock, previous }) {
  const seed = newSeed();
  const R = rng(seed);
  const constraints = JSON.parse(fs.readFileSync(path.join(root, "config/constraints.json"), "utf8"));
  const strategies = JSON.parse(fs.readFileSync(path.join(root, "config/strategies.json"), "utf8"));
  const usedCards = previous.map(p => p.constraint?.n).filter(Boolean);
  const cardPool = constraints.filter(c => !usedCards.includes(c.n) && !(season === 1 && c.not_season_1));
  const card = R.pick(cardPool.length ? cardPool : constraints);
  // Presentation: draw three; the primary can't repeat last season's; rerolls logged when a strategy can't be built.
  const lastPrimary = previous.at(-1)?.presentation?.primary?.n;
  const rerolls = [];
  let picks = R.sample(strategies, 3);
  for (let i = 0; i < 3; i++) {
    while (picks[i].needs === "captures" || picks[i].build === "hard" || (i === 0 && picks[i].n === lastPrimary)) {
      const why = picks[i].needs ? "needs page captures, not yet built" : picks[i].build === "hard" ? "hard build" : "repeats last season's primary";
      const nu = R.pick(strategies.filter(s => !picks.includes(s)));
      rerolls.push(`${picks[i].name}: ${why} -> ${nu.name}`);
      picks[i] = nu;
    }
  }
  const door = R.pick(DOORS);
  let item, fault = null;
  if (mock) item = { title: "College Scorecard", url: "https://catalog.data.gov/dataset/college-scorecard", summary: "Mock item for offline tests.", raw: { maintainer: "n/a" } };
  else {
    try { item = await doors[door](R, cfg.user_agent); }
    catch (e) { fault = `${door} failed (${e.message}); fell back to wikipedia_random`; item = await doors.wikipedia_random(R, cfg.user_agent); }
  }
  const finalDoor = fault ? "wikipedia_random" : door;
  let primary = null;
  if (!mock) { try { primary = await primarySample(finalDoor, item, cfg.user_agent, cfg.dig?.primary_sample_chars || 12000); } catch (e) { primary = { what: "unavailable", url: item.url, text: `Could not read the primary material automatically (${e.message}). Fetch it yourself first.` }; } }
  const out = {
    season, seed, door: finalDoor, item, fault, primary,
    constraint: card,
    presentation: { primary: picks[0], interrupts: picks.slice(1), rerolls, chaos_dial: cfg.chaos_dial[season - 1] ?? 3 },
    rolled_at: new Date().toISOString()
  };
  archive.file_once("roll.json", out);
  return out;
}
