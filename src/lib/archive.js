// The registrar's filing cabinet: append-only JSON per season, plus mutable working state.
import fs from "node:fs";
import path from "node:path";

export class Archive {
  constructor(root, season) {
    this.root = root;
    this.season = season;
    this.dir = path.join(root, "archive", `S${String(season).padStart(2, "0")}`);
    fs.mkdirSync(this.dir, { recursive: true });
  }
  file(name) { return path.join(this.dir, name); }
  has(name) { return fs.existsSync(this.file(name)); }
  read(name, fallback = null) {
    try { return JSON.parse(fs.readFileSync(this.file(name), "utf8")); } catch { return fallback; }
  }
  // Filed documents are never overwritten: the registrar refuses.
  file_once(name, data) {
    if (this.has(name)) throw new Error(`Registrar refuses to overwrite ${name} in S${this.season}`);
    fs.writeFileSync(this.file(name), JSON.stringify(data, null, 1));
  }
  // Working state is the one thing that changes during a season.
  state() { return this.read("state.json", null); }
  saveState(s) { fs.writeFileSync(this.file("state.json"), JSON.stringify(s, null, 1)); }
  // Every other season's archive, for bridges and the gallerist's story.
  static seasons(root) {
    const d = path.join(root, "archive");
    if (!fs.existsSync(d)) return [];
    return fs.readdirSync(d).filter(n => /^S\d\d$/.test(n)).map(n => Number(n.slice(1))).sort((a, b) => a - b);
  }
  static load(root, season, name) {
    try { return JSON.parse(fs.readFileSync(path.join(root, "archive", `S${String(season).padStart(2, "0")}`, name), "utf8")); } catch { return null; }
  }
}

export function freshState(season, cfg) {
  return {
    season,
    susceptibility: cfg.susceptibility_start,
    roll: null,
    first_notice: null,
    question: null,
    rejected_roll: false,
    cards: [],        // {id, fact, source, mark, day}
    strings: [],      // {from, to, verb, type, reason, day}
    trail: [],        // {day, kind, text, url?}
    hypotheses: [],   // {id, text, day, status, breaker?}
    leads: [],        // {text, day, status}
    opened: [],       // urls opened or returned by search this season
    usage: { searches: 0, fetches: 0, input_tokens: 0, output_tokens: 0 },
    chance_used: false,
    stopped: null,
    days_done: []
  };
}
