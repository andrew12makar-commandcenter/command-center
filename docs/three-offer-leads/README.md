# Three-offer lead system · status and next steps

## CURRENT STATUS · 2026-11-30 ~02:00 ET (read this first; older sections below are history)

Lane handed from Claude (President account) to **ChatGPT** for the final round. The "Bob" handoff (CHAT-607) was actually run on the President account in this worktree and stopped at the Claude 5-hour usage limit. Peyton: CHAT-605 → 606 → 607 → this round's rows (see CHAT log for `commercial-command-center`, Nov 30).

**Current prompts: `prompts-v3/` (v3.1).** Assembled by `tools/build_prompts.py` (header + `00-shared-verification-rules.md` + offer part, with the exact output header read from the candidate CSV). Do not use prompts-v1/v2.

**Since CHAT-607 (commits 62759a4, dfadea0, 80cf2b1, a8d7e4a):**
- v3 prompts: a row is kept only with an online identity confirmation found in the run (`identity_check` + `identity_url`), using a fixed lookup order and budget; `data:` needs must be replaced by observed evidence; honest openers.
- Andrew's lists in `inputs/`: `suppress-demo-clients.csv` (15 businesses already demoed or followed up, matched by phone, name, or street + name) and `priority-andrew-lead-generator.csv`. 15 of 27 picks are in the open data and go to the top of their offer. The other 12 have no phone in the data and stay in the Command Center as they are. Generator flags: `--suppress`, `--priority`.
- Generator: a website check before export (dead domains, booking/directory/search URLs, parked sites), Boston neighborhoods as the town, named Facebook pages only, a franchise blocklist, events filters (.edu, operators, social clubs).
- Command Center: Tier B needs at least one need confirmed in verification (`data:` alone no longer counts); `directory_match` and `phone_search_match` cap at Tier B; a kept open-data row without `identity_check` + `identity_url` stays uncallable.
- `tools/verify_leads.py`: no longer overwrites `verify_status`; fails free-host (Google Sites) and Fresha `/lvp/` identities; flags swapped phones; reads pages up to 12 MB.
- Tests: 377 pass, tsc clean (at commit a8d7e4a).

**Back-test v3 run 1 (40 rows per offer, `backtests/v3-run1/`):**
- Phone: 10 kept (A2/B8), 30 rejected (25 `not_confirmed_online`).
- Retention: 16 kept (all B), 24 `not_confirmed_online`. 3 wrong keeps: two Fresha `/lvp/` listings and one unrendered page.
- Events: 2 kept, both unsafe (an SEO spam page swapped the phone; a free listing counted as a gap).

Top causes, all addressed in v3.1:
- The quoted-phone search never returns the business.
- Directory-only businesses had no path to confirmation.
- The same-name rule only worked one way.
- Spam and free-host pages were taken as own websites.
- Fresha `/lvp/` lead listings were taken as booking profiles.
- JavaScript pages were read as "no booking".
- The Eventbrite URL wasn't venue-specific.
- Free walk-in events were counted as gaps.

**Back-test v3.1 run 2 (`backtests/v3-run2/`) was interrupted by the usage limit:**
- Retention: 40 processed, 32 kept (directory_match 20, website_match 9, booking_profile_match 3).
- Phone: 29 processed, 10 kept (directory_match 5, website_match 5).
- Events: not started.

No `issues.md` was written. The retention keep rate jumped (16 → 32), mostly through `directory_match`, so check those keeps for wrong-business matches before trusting them.

**Remaining work (the ChatGPT round):**
1. Review run-2 keeps (especially `directory_match`).
2. Run one more full back-test per offer on regenerated lists.
3. Fix the rules.
4. Freeze 3 final bot prompts.
5. Produce the verified CSVs in call order for Tuesday 8 a.m. ET.

Never merge or deploy MR !41 without Andrew's explicit instruction.


Owner of this lane now: **Bob (Claude, `bob-claude` macOS user)**, handed over by President Claude on 2026-11-30.
Branch: `president/three-offer-lead-sections` · MR !41 (draft, target `integration/release-candidate-oct14`). Not merged, not deployed. Peyton: CHAT-605, CHAT-606, plus the handoff row that follows them (`commercial-command-center`, PRJ-10).

Goal (Andrew's words): build out all three offers in the Command Center, get **up to 50 verified leads per offer**, and turn the Grok bot prompts into **strict step-by-step directions with no room for judgment or hallucination**, so no Grok credits or calling time are wasted. Keep back-testing: run the prompt as the bot would, find what fails, fix it, repeat.

The three offers:
1. **Missed-Call Recovery** (trades): $750 new line / $500 configure existing system.
2. **Customer Retention** (repeat-visit businesses): $500 from existing tool / $750 from scratch.
3. **Event Promotion** (venues): $1,000 one event page.

## What exists (all on the branch)

| Piece | Path | State |
| --- | --- | --- |
| Offer call lists page | `app/app/leads/offers/page.tsx`, `app/app/leads/offers/call-sheet/route.ts` | Built. Reads CSV-imported rows by their `offer` column; recomputes tier from evidence; Do not contact; call-sheet download |
| Evaluation rules | `lib/offer-leads.ts` (+ `tests/offer-leads.test.ts`) | Needs require a quote/`observed:` + URL; phone levels `first_party_page` / `two_sources` / `dataset_only`; open-data rows are never callable until `verify_status=kept`; `data:` evidence can't make Tier A; past events and wrong-year weekdays are blocked |
| Candidate generator | `scripts/offer-candidates.mjs`, `lib/offer-candidates.ts` (+ tests) | Builds each offer's list from **Overture Maps** (detailed categories, phone, website, datasets behind each record), **OpenStreetMap** phones and the **City of Boston Licensing Board** file. Excludes brands, closed places, chains (same name with 2+ phones), out-of-area/non-MA area codes, category noise and fake-looking phone blocks. Interleaves no-website and website rows |
| Bot prompts v2 | `docs/three-offer-leads/prompts-v2/` | List-based: the bot verifies given rows and never searches for new businesses. **Needs the v3 fixes below** |
| Morning verifier | `docs/three-offer-leads/tools/verify_leads.py` | Re-opens every cited page; PASS/CHECK/FAIL per row; free, stdlib only |
| Back-test findings | `docs/three-offer-leads/backtests/` | pilot1 = first prompts (open search); pilot2 = list-based v2 prompts |

Tests: `npm test` passes all; `tsc --noEmit` clean; `next build --webpack` compiles. (Turbopack fails only when `node_modules` is a symlink.)

## How to regenerate the candidate lists

```bash
npm run discover:overture -- --ring 2 --limit 5000   # caches Overture places in .local-discovery/cache (free, no key)
node --experimental-strip-types scripts/offer-candidates.mjs --out .local-discovery/offers/latest
```

Last run (Overture release 2026-11-18.0): 329 trades, 1,109 repeat-visit businesses, 491 venues. Roughly 18% have no website on record. Andrew assumed most wouldn't; the data says most do, so the prompts must handle both.

## What the back-tests proved (read before editing prompts)

- **Open web search is the wrong source of truth.** Pilot 1: about 1 in 3 searches produced a lead. Yelp, Angi, YellowPages, BBB and Google Maps block bots. Meet Boston and ArtsBoston show nothing without scripts.
- **Open data fixes "invented businesses"**, but v2 had a fatal flaw: no-website rows **auto-passed** on the generator's own pre-filled evidence. Pilot 2 kept 50/50 retention and 50/50 phone rows while confirming nothing on a page. **Data evidence must never make a row `kept`.**
- Facebook pages return a title only, HTTP 400 or a login wall. Booking marketplaces (Booksy, Fresha, Vagaro, heygoldie) do work as the business's own profile, but v2 wrongly treated them as directories.
- Search queries need "MA": "Brighton" and "Cambridge" returned UK results, and "Medford" returned Oregon.
- Data problems now fixed in the generator: directory URLs in the website field, (617) 206-26xx look-alike trade listings, missing ZIP leading zeros, "JAM"/"DOR" as town names, an out-of-state convenience store, non-trades (manufacturer, fuel dealer, painter), same-name rows with different phones.
- Events v2 back-test was still running at handoff. Re-run it (see below).

## v3 prompt changes to make next (not yet applied)

Apply to `prompts-v2/00-shared-verification-rules.md` and the offer parts, then rebuild the three prompt files the same way (header + shared rules + offer part):

1. **Kept requires an online confirmation from this run.** Add an `identity_check` value (the column already exists in the candidate CSV). Allowed values:
   - `website_match`: the business's own site names it and shows the same phone or address.
   - `booking_profile_match`: its own Booksy/Fresha/Vagaro/StyleSeat/GlossGenius/Square/Schedulicity/Acuity/heygoldie profile shows the name plus the same phone or address.
   - `phone_search_match`: search the phone in quotes (`"(617) 332-3235"`), open up to 2 results not on the blocked list, and one shows the same business name and number.
   - `facebook_phone_match`: the Facebook page opens and shows the name and phone.

   None of these → reject `not_confirmed_online`.
2. **Fixed lookup order and budget for no-website rows:** (1) search `"<name>" <city> MA`; (2) if no own site or booking profile, search the phone in quotes; (3) Facebook last, and stop trying Facebook after 3 walls in a row. At most 2 searches and 3 page opens per row.
3. **Convert `data:` needs to bot-observed evidence.** No website found after step 2-(1) → `need_1_quote` = `observed: searched "<query>", no own website in results`, `need_1_url` = `https://duckduckgo.com/?q=<query with +>`. Retention, no booking profile found → `need_2` = `No online booking found`, `price_path` = `750_from_scratch`. Independent/single location stays `data:` unless a page shows it (that row can only be Tier B; the code already enforces this).
4. **Self-check exemption:** pre-filled URLs containing `overturemaps` don't have to be opened.
5. **Exact output header:** the candidate CSV now already contains every fillable column, plus `verify_status`, `reject_reason`, `pages_opened`, `verified_at`. Say "keep exactly the input columns, in order; never add or remove a column."
6. **Rule fixes:**
   - The 1-800 rule rejects only when a brand or network name is also shown.
   - Call instructions count only from visible body sentences, not menu buttons or meta text.
   - A trade association ("member of the … Association") is not a franchise network.
   - Apply the name, closed and chain checks to Facebook and booking pages too. A page for a different business → reject `identity_mismatch`.
7. **Honest no-website openers:** retention: "I didn't find online booking for [business] …"; trades: keep the "listed with just a phone number" template. Never claim "I saw people book by phone" without a page.
8. **Events:** the v2 events part is untested. Re-run its back-test and apply the pilot-1 events fixes already listed in `backtests/pilot1/events/issues.md` that v2 doesn't cover.

Then **back-test v3** with three agents (one per offer), each on the regenerated candidate CSV, stopping at 50 kept or 120 processed. Check that the keep rate drops from the false 100% to an honest number. Run `tools/verify_leads.py` on their output and spot-check 3 rows per offer by opening the pages yourself. Repeat until a run produces no new issue. Then deliver up to 50 verified rows per offer and import them (Leads → Import, campaign target "General research"), so they appear in `/app/leads/offers`.

## Rules that still apply

- Research only: bots never contact businesses.
- Never merge or deploy MR !41 without Andrew's explicit instruction. Merging to `integration/release-candidate-oct14` deploys production.
- No database migration: the offer is read from the CSV `offer` column; `target_service` stays `general_research`. The 0007 CHECK constraint blocks new lanes without an approved migration.
- Pre-push backup gate: checkpoints go in `~/Desktop/Commercial-Code-Safety-Net/command-center/sets/` (on the President account).
- The three new Grok bots need Peyton bot codes from the Peyton System bot (decision candidate CC-DEC-C01) before they write to Peyton.
