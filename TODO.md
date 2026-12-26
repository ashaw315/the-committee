# The Committee: to do

Before the real run starts on Monday 4 January 2027.

## Adam

- [ ] Raise the Anthropic workspace's monthly spending limit (Console → Settings → Limits) to at least $60 for January, plus about $20 now to finish testing.
- [ ] Alert email: add `RESEND_API_KEY` and `ALERT_EMAIL` to this repo's secrets (Settings → Secrets and variables → Actions). The same values as the-product's work. Optional; without them, alerts only print to the log and `STATUS.md`.
- [ ] Tag the relocked baseline under Releases once Claude relocks it (the tag name and commit go in `BASELINE.md`).
- [ ] Decide on going live: a Vercel project linked to this repo, serving `site/`, so the gallery and Second Reading update with each daily commit.
- [ ] Optional: let pages read the public media bucket (Cloudflare → R2 → committee-media → Settings → CORS policy: GET and HEAD from any origin). Only Proof Season 7 still needs it.
- [ ] Optional: free texts for the artist's positions 5 and 6 (Bennett's *Vibrant Matter*, Ingold's *Making*, Fontcuberta), uploaded to R2 `artist/`.

## Claude (once the spending limit is raised)

- [ ] Finish Proof Season 8's Day 7 (gallerist and critic, no institution).
- [ ] Run Proof Season 9 with a forced wrench. Watch the wrench, the opening check inside a real build, and the institution cut.
- [ ] If both are clean, relock the baseline in `BASELINE.md`.
