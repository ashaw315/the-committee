# The Committee

An AI artist researches a random starting point each week for 12 weeks. A critic, a gallerist and an institution respond. The record of what the artist noticed, and what the art world made of it, is the work.

The plan lives in the project doc. This repo is the machine that runs it.

## A season, one step a day

| Step | Day | What runs |
| --- | --- | --- |
| 0 | Day 0 + 1 | The roll (door, item, constraint card, three presentation strategies), then the first dig session: first notice and question, or one rejected roll |
| 1–4 | Days 2–5 | One dig session a day. The institution's curator visits before Day 3 |
| 5 | Day 6 | The artist's statement (found / means / against / follows), then the artist builds the work as web pages under the standing rules |
| 6 | Day 7 | Gallerist (context, the artist's story), critic (review; essay every fourth season), institution (acquired or not). The registrar files everything and sets next season's susceptibility |

The GitHub Action runs one step a day from `start_date` in `config/run.json`, commits `archive/` and `site/`, and Vercel serves `site/`.

## See a whole run now, without waiting

The schedule runs one step a day. To see the result straight away, run every step back to back:

```
export ANTHROPIC_API_KEY=...        # never commit it
npm ci
node src/run.js --season 1 --all    # one season: roll, five dig sessions, statement, build, committee
node src/run.js --seasons 1-12      # the whole piece, every season in a row
npx serve site                      # space, the gallery: open / ; the work is at /work/S01/
```

Or in GitHub: Actions → Season step → Run workflow, and type `1-1` or `1-12` in "Fast run". Each dig day is still its own session that starts from the wall the day before left, so the dig behaves as it would over a week. Set a spend limit on the API key first.

## How big the hole must be

- The roll reads the first part of the primary material itself (the data file, the full museum record, the full article), and Day 1 starts there.
- Every card names its thread; a season needs four threads.
- At least three jumps into another field a season.
- The registrar's pull: when the artist lists its next options, every few moves (more often as the chaos dial rises) it must take the strangest.
- The floor: no stopping before 150 cards, four threads and three jumps; Day 5 gets extra turns to reach it.
- Prompt caching on the system prompt, tools and conversation, so long sessions cost less.

## What a season publishes

- **The work**, at `site/work/SXX/`: one piece of net art. The artist picks its spine from ten strategies (`config/strategies.json`), each usable as a spine twice a run, and argues from one of four positions (`prompts/artist.md`).
- **space**, a fictional gallery, at `site/`: home, exhibitions, and per season under `site/shows/SXX/` the exhibition page with a live window and "Enter the work", the press release, checklist, installation views (screenshots by the registrar), press, variant history, and credits and method. The fiction is disclosed in every footer and in the page metadata. No prices, no counts.
- **Second Reading**, the critic's fictional magazine, at `site/second-reading/`: one review a season, testing space's press release against the work's marks.
- **The plain list**, at `site/work/SXX/roll.html`: every claim with its mark and source.

## Baseline and the run

- Seasons from December 2026 were development runs; they are in `archive/dev/` and are not part of the piece. The real run starts at Season 1 on 4 January 2027.
- Before then the code is frozen at a baseline: no new features, bug fixes only, proven by a proof run (Actions → Season step, Fast run `1-1`, Proof `yes`, which writes to `proof/`) and its scorecard (`archive/SXX/scorecard.md`).
- Every layer has a switch in `config/run.json` under `features`. During the run, a misbehaving layer is switched off, not patched live. The plagiarism checks have no switch.
- During the run, code changes are bug fixes only, each logged in the work's variant history. The piece's complexity grows from its own design: the chaos dial, the artist's susceptibility, the cross-season web, and the critic's essays at Seasons 4, 8 and 12.

## Storage

- **git**: the archive (`archive/SXX/`) and the generated site, small text files whose history is the record.
- **Cloudflare R2, `committee-media` (public)**: images, video, stills and data the artist kept. Uploaded after each build; the work's pages point at `R2_PUBLIC_URL`. Without R2 they stay in `site/work/SXX/media/` (gitignored).
- **Cloudflare R2, `committee-private`**: the critic's and artist's reading (PDFs, text, search index). Fetched at run time, never committed. Upload with `node src/lib/r2.js put-private critic/index.json critic/index.json`.
- Secrets: `ANTHROPIC_API_KEY`, `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_PUBLIC_URL`. Each run first checks it can read and write both buckets.

## Layout

- `src/run.js`: entry point. `src/roll.js` the dice, `src/dig.js` research sessions and the wall's tools, `src/committee.js` curator, statement and Day 7, `src/make.js` the artist's page builder and the ceiling checks, `src/registrar.js` data files, the plain list, measures and the index.
- `prompts/`: one file per agent, plus `shared.md` (marks, sources, people, guards).
- `config/`: run settings, the 12 constraint cards, the 16 presentation strategies.
- `archive/SNN/`: filed JSON, append-only (the registrar refuses to overwrite). `archive/formation/`: position papers, fixed for the run.
- `site/`: `kit/kit.js` (legend, gates, narrator, hidden layer), `seasons/SNN/` each week's work, `seasons/S00-dry-run/` the hand-made Season 1 benchmark.
- `critic/`: `build-index.js` turns your reading (plain text, in the gitignored `critic/corpus/`) into `index.json`.

## Guards the code enforces (not just the prompts)

- A documented or coincidence card is refused unless its source was opened or returned in search this season.
- Strings need real verbs ("linked to" is refused); chance once a season; one rejected roll, on Day 1 only.
- Pages are refused unless they load the kit and show the legend; no external scripts or fetches; nothing outside the season folder. The plain list (`roll.html`) and `data.js` are written by code, never by the artist.
- Constraint cards don't repeat; Bridge can't come up in Season 1; presentation draws reroll (and log) strategies that can't be built yet.

## Setup

1. `npm install`
2. Add `ANTHROPIC_API_KEY` as a repository secret (Settings → Secrets and variables → Actions).
3. Check `config/run.json`: model IDs, the web search and web fetch tool type strings (verify against the current Claude API docs), budgets, `start_date`.
4. Formation (once, before Season 1):
   - Critic: put your reading as `Author - Title.txt` in `critic/corpus/` (`pdftotext -layout file.pdf`), run `npm run critic:index`, then `node src/formation.js critic`.
   - Gallerist and institution: `node src/formation.js museum` (downloads MoMA's CC0 exhibition and collection CSVs).
   Without formation the agents run on their mandates alone and say so.
5. Dry run: Actions → Season step → Run workflow with season `1`, step `all`. Or locally: `ANTHROPIC_API_KEY=... node src/run.js --season 1 --all --out /tmp/dry`.

## Tests

`npm test` runs two full mock seasons offline and checks the archive, the guards and the page checks. `npm run mock` runs one and leaves it in `.mock/` to look at.

## Not built yet

Page captures during the dig (needed for the Riot collage and source-interface strategies), screenshots and the Paged.js book, the public visitor-trail log, and the panorama.
