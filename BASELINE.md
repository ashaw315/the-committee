# Baseline v1: locked 10 December 2026; reopened 19 December for one change

The Committee's runner is locked at commit `5cd12a1` (tag `baseline-v1`). From here until the run ends, only bug fixes go in. A layer that misbehaves during the run is switched off in `config/run.json` (`features`), not patched live. The plagiarism checks have no switch.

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

To be relocked after one clean proof season (Season 7).
