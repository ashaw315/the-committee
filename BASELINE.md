# Baseline v1.1: relocked 25 December 2026

The Committee's runner is locked at commit `8553302` (tag `baseline-v1.1`; v1 was `5cd12a1`). From here until the run ends, only bug fixes go in. A layer that misbehaves during the run is switched off in `config/run.json` (`features`), not patched live. The plagiarism checks have no switch.

## The run

- Twelve seasons, starting Monday 4 January 2027. The daily schedule (14:17 UTC) does nothing before then.
- Models: Haiku digs; Opus writes the statement, builds the work and critiques; Sonnet plays the gallerist, curator and institution.
- About $2.50–4.50 a season.

## What the baseline holds

- Four doors that rotate: Wikipedia, a museum object (the Met, Cleveland, the Art Institute), a public dataset (Socrata), today's news. Each comes up about three times; never twice running.
- Six positions in three opposed pairs. No position two seasons running, and no earlier claim restated.
- The dig floor: 150 cards, 4 threads, 3 jumps, 20 cards from inside the material, and the web shape.
- Documented means opened. The claim grows from a kept hypothesis. The curator's question is carried until acted on. The last look comes on Day 5.
- Claim check, two studio visits, the no-plagiarism checks, and a scorecard every season.

## Why it was locked

Proof Season 5 (`proof/archive/S05`) ran clean, from roll to Day 7, with no help: 18 of 18 on the scorecard. It answered the 17 lock questions with no "no" and one weak answer (the critic argued from one text). Proof Seasons 1–4 and the dev runs found the bugs and gaps fixed before the lock; their scorecards are in `proof/archive` and `archive/dev`.

## Reopened, 19 December 2026

The gallery-visit tool showed that the critic never looked at the work: it reviewed the research record and the artist's own description of the piece. It also drifted to "mixed" (four of five proof seasons). One change, made with Adam's go-ahead:

- The critic now sees the live work: screenshots (wide, further down, phone) and the page's text. The artist's description becomes a claim to test.
- It decides a gut verdict first, from six fixed phrases ("This fucking blows." to "Drop everything and go."), and the review must argue it. The coarse verdict the run uses follows from it.
- Switch: `features.critic_sees_work`. Scorecard rows: the gut verdict, and how many screenshots it saw.

Proof Season 6 ran clean with this change (critic saw 4 screenshots; gut verdict "Pretty good, actually.").

Also before the relock, from the same review of what each member is given:

- The gallerist and the institution see the work too (the same screenshots and page text), so the press release and the acquisition aren't written sight unseen.
- The next season's artist hears the whole reception: the full review, the gut verdict, best and weakest, the institution's reasons. (Bug: it had been sent the review's "title", which the critic never writes, and only its first paragraph.)
- The critic remembers what it argued: each earlier review's verdict, best and weakest.
- The screenshots include a short walk: up to three of the work's own controls, used one after another, plus a third screen further down.

Proof Season 7 ran clean with all of this (a public dataset, the first through the dataset door; critic saw 6 screenshots, including one after it pressed the work's "Read as a machine" switch; gallerist's release describes the plate "in the rendering I viewed"; critic leaned on two texts and followed up Season 6). It also found one bug, fixed before the relock: screenshots opened works as local files, which can't fetch their own data, and data files had been moved to R2, which refuses such fetches. Works are now screenshotted through a local web server and data files stay beside the page; pictures and video still go to R2.

Relocked at `8553302`, 25 December 2026. Bug fixes only from here.

## Reopened, 25 December 2026: the institution is cut

Its yes or no duplicated the critic's judgment, with nothing riding on it. The Committee is now an artist, a gallerist (with its curator, who makes the Day 3 studio visit) and a critic. The critic's gut verdict now sets how far the next season's artist bends (susceptibility). Old seasons keep their institution records in the archive; the site no longer shows them.

## Wrenches, 25 December 2026

Fully automatic, no human hand. Decided at the roll (seeded, sealed), struck on the morning of Day 2, 3 or 4: about one season in three, never the same kind twice running, never three seasons in a row without one.

- Intruder: a second starting point from another door lands on the wall.
- Lost source: the site the wall leans on most goes dark; its cards are struck and it can't be used again.
- Broken hypothesis: the leading hypothesis is declared broken; a new one must be logged that doesn't depend on it.
- Swapped constraint: the constraint card changes for the rest of the dig.

The day can't end until the artist has pinned three cards answering it and said what it changed and what it gave up. The statement says what the wrench did; the gallerist and critic are told; the critic judges the pivot. Switch: features.wrenches. Proof runs can force one (workflow input "wrench"); the real run never does.

## From the-product's loop, 26 December 2026

- Catch-up: each morning runs every step still owed (an unfinished previous season first, then this season up to today), in order, at most five; a failed morning is made up the next day instead of skipped.
- Status: one line a day in STATUS.md and archive/status.log.
- Alerts: an email (Resend: RESEND_API_KEY, ALERT_EMAIL) when a step fails, the run pauses at the spend ceiling, or it falls behind. Failures are explained in plain words (a spending limit says to raise it).
- Spend ceiling: budget.run_usd ($70); a step that would pass it waits, and says so.
- Opening check: before a show opens, the registrar opens the work wide and on a phone and lists what is plainly broken (script errors, files that don't load, broken pictures, sideways scrolling, an empty first screen, text covered by an overlay). It goes back to the maker once. Switch: features.opening_check.

To be relocked after one clean proof season that finishes Season 8's Day 7 and then runs a season with a forced wrench.
