# Tester report · Event Promotion verifier v3 (03-grok-events-bot.md), back-test run 1

Run date (simulated): Monday 2026-11-30. Input: `.local-discovery/offers/latest/event_promotion-candidates.csv` (491 rows), first 40 processed (stop row count = 40). Suppression list: none. Tools: WebSearch for searches, curl / WebFetch for page opens. Nothing was submitted, booked or contacted.

## Headline numbers

| Metric | Value |
|---|---|
| Rows processed | 40 (EVT-001 to EVT-040) |
| Kept | 2, both Tier A (EVT-010 Tommy Doyle's, EVT-027 Mighty Squirrel). Tier B: 0 |
| Kept rows the tester would actually call | **0**: EVT-027 is a wrong keep (wrong phone, wrong location, invented gap); EVT-010 is weak (generic "NYE, celebrate with us" open house) |
| Rejected | 38: not_confirmed_online 20 · no_upcoming_event 10 · not_a_venue 4 · franchise_or_chain 3 · too_soon 1 |
| Searches | 45 total, 1.1 per row on average (0 for rows with a working site, 2 for rows without one) |
| Page opens | 91 total, 2.3 per row on average, max 3. The 5-open events budget was never needed |
| Opens wasted on irrelevant phone-search results | 40 of 91 (44%): 2 per phone search × 20 phone searches |
| Facebook | 3 walls in 3 tries (EVT-001, 003, 005, all a login redirect or "Error" page). Facebook was skipped from EVT-007 on (14 rows marked fb_skipped) |
| Eventbrite /d/ lookups | 14. Venue match on 1 (EVT-027, a 3-location brand with a distinctive name) |

Per-row outcomes are in `event_promotion_verified.csv` (40 rows, 62 columns, all fields quoted).

## Issues, ordered by impact

### 1. An unofficial SEO page counts as the "own website": the phone gets swapped for another business's number and the gap is invented. Wrong Tier A keep. (EVT-027)
What happened: EVT-027 has no website. The 1b search's first non-directory result was `sites.google.com/view/mightysquirrelbrewingco`. That is an unofficial Google Sites article that names the brewery and gives its address (411 Waverley Oaks Road). Its only phone number, `(857) 559-1276`, sits in a footer ad for **Flash Moving & Storage**. Applied literally, the definitions make this an "own website" (not a directory domain, shows the name), and 1b matches it on "same name **and** same address". Step 2 then sees "a different number", so the bot replaced the correct phone `(781) 839-9242` with the moving company's number, `phone_conflict = yes`, `phone_verification = first_party_page`. Step 3 then found the event on Eventbrite. Step 6's first strong gap ("venue's own site has no events page") applied because the spam page has none. Result: Tier A. The real site (mightysquirrel.com, tester check only) shows (781) 839-9242 and has WALTHAM and FENWAY CALENDAR pages, so the gap is false as well.
Proposed fix (Definitions → **Own website**): replace with:
> **Own website:** a site whose domain contains a distinctive word of `business_name` (or is the domain in `website`), is not a directory, map, review, social, booking or free-hosting site (sites.google.com, wixsite.com, weebly.com, blogspot.com, wordpress.com, godaddysites.com, carrd.co), and shows the business's name in its header or title. A page that is an article *about* the business is not its own website.

And in Step 2, add before the "Otherwise" bullet:
> Only replace `phone` when the new number is presented as this business's own number (header, footer contact block, Contact page or `tel:` link next to the business name). A number inside another business's ad, credit or footer is never this business's phone. If you replace `phone` on a site found in 1b (not the `website` on record), the row can be Tier B at most.

### 2. The Eventbrite URL in Step 3.2b is not venue-specific, and the venue check ignores the address (all 14 lookups; wrong location on EVT-027)
What happened: `https://www.eventbrite.com/d/ma--boston/<slug>/` is a keyword search over **all Boston events**. Every lookup returned 18–20 events, mostly unrelated: for "boston-ale-house" it returned Chart House wine dinners, gingerbread "house" nights and City Tap House NYE parties. Only a distinctive name (Mighty Squirrel) matched. In that case the venue test "listing names this venue (same name)" accepted the **Arsenal Yards, Watertown** location ("Mighty Squirrel Taproom & Kitchen", 102 Arsenal Yards Blvd) for a row whose street is 411 Waverley Oaks Rd, Waltham. Rows outside Boston (Waltham, Newton, Brookline, Somerville, Cambridge) were still searched under `ma--boston`. Names with apostrophes or `&` produce URLs like `/d/ma--boston/brewer's-tap-&-table/`. These still return 200 but give no extra relevance.
Proposed fix (Step 3.2b):
> b. Eventbrite: open `https://www.eventbrite.com/d/ma--<city in lowercase, spaces as ->/<business_name in lowercase; drop apostrophes and &; spaces as ->/` (one page open). Use an event only if its listing's **location shows the same name and the same street number and street name as `street`**. An event at another location of the same brand doesn't count: reject `franchise_or_chain` if the listing shows the brand runs more than one location.

Also consider replacing this step: an Eventbrite organizer page found by search is more useful than a keyword page, for example search `site:eventbrite.com "<business_name>" "<street>"` as one of the 2 searches.

### 3. "Missing event details" turns any free holiday listing into a strong gap (EVT-010 kept Tier A)
What happened: Tommy Doyle's events page lists "New Year's Eve, Thursday December 31st, Celebrate the New Year with us… 11:00 AM - 01:00 AM". That is the pub's normal opening hours, with no ticket, cover or reservation. The third strong-gap bullet ("no price, or no way to buy or RSVP") fires because there is no price and no ticket link, so the row became Tier A. No ticket link is needed for a walk-in day, so this isn't a promotion problem. The opener template then says "I can put everything, **with your ticket link**", but no ticket link exists.
Proposed fix (Step 6, third bullet, and Step 3):
> The venue's own event listing is for a ticketed or paid event (it mentions tickets, cover, admission, a price, "reservations required" or RSVP) and is missing its time, price or buy/RSVP link → `Missing event details`. A listing that only invites people to come in (open house, "join us", holiday hours, game-day specials) is not an event for this offer: skip it and keep looking (3.2), or reject `no_upcoming_event`.

Opener: add a second template for rows without `ticket_url`: "…I can put everything on one page that's easy to share, with a way for people to RSVP or buy…".

### 4. Phone search (1c) and Facebook (1d) confirmed nothing, so half the list was rejected `not_confirmed_online`, including real venues (20 rows)
What happened: all 20 phone searches (`"(617) 222-0788"` etc.) returned the same unrelated pages (gtlaw.com COVID PDF, MIT MechE directory, a nursing home, MassArt, BU contact pages). The engine ignored the quotes, and opening the "first 2 results" never matched. That cost 40 opens. Facebook walled 3 of 3 and was then skipped. A row without a working website therefore had no realistic path to confirmation. Rejected rows include clearly real, active venues: Silhouette Lounge (EVT-020), Remnant Satellite (EVT-007), Tavern at the End of the World (EVT-009), The Sevens (EVT-011), Henfolks (EVT-021), Model Cafe (EVT-022), Publick House (EVT-016). A low keep rate is fine, but these are wasted lookups. Note: a Grok search may honour quoted phone numbers better than this harness. Re-test 1c once on Grok before relying on it.
Proposed fixes:
- 1b query: `"<business_name>" "<street>" <city>`. Adding the street fixes name collisions such as EVT-025 "Eugene O'Neill's", where every result was about the playwright, and EVT-013 "Roadrunner".
- 1c: "Open the first 2 results whose title or URL contains a word of `business_name` (skip blocked and Facebook). If none does, open nothing and go to 1d." That alone saves about 40 opens per 40 rows.
- 1d: delete, or open Facebook only for rows where `website` is blank **and** 1b/1c found nothing. 3/3 walls is the expected outcome.
- Generator: for the events offer, drop or down-rank rows with an empty `website`. The offer's gap logic depends on the venue's own site, and 16 of the 20 no-website rows ended `not_confirmed_online`.

### 5. The same-name rule only works one way, so the venue's real site was cleared (EVT-020)
What happened: `business_name` "Silhouette Lounge" vs the site name "The Silhouette" (silhouetteallston.com, same street 200 Brighton Ave). "Lounge" is not in the page's name, so the rule says **different name**. The website was cleared and the row ended `not_confirmed_online`.
Proposed fix (Definitions → Same name):
> It's the same name if one equals the other, or if every remaining word of the shorter name appears in the longer one (ignore also: bar, pub, lounge, tavern, restaurant, cafe, grill, kitchen, taproom, brewing, brewery, club). If the names differ but the page shows the same street number and street name, treat it as the same name.

### 6. Missing branches: site with the name but no phone and no address (1a), and site with no phone at all (Step 2) (EVT-026, EVT-038)
What happened: EVT-038 Trillium: the home page and contact page show the name, no phone and no street address. 1a has bullets only for "same phone or same address" and "different phone **and** different address", so the bot has to guess. It went on to 1b. EVT-026 Bar Lunette: same name and same address, so `website_match`, but the site lists no phone. None of Step 2's bullets applies, so `phone_source_url` stayed blank. The row can never be Tier A, and the prompt doesn't say so.
Proposed fix: in 1a add
> - The pages show the same name but neither a phone nor a street address → add `observed: <domain> shows no phone or address` to `notes` and go to 1b (keep `website`).

In Step 2 add
> - The site shows no phone number at all → leave `phone_source_url` blank and write `site shows no phone` in `notes` (the row can be Tier B at most).

### 7. The hotel/university rule is ambiguous and runs too late (EVT-028, EVT-032, EVT-001, EVT-037, EVT-004)
What happened: "part of … a hotel" vs "located in a hotel". Punch Bowl (EVT-028, an independent restaurateur "in the lobby of the new Hilton Garden Inn") and Scullers (EVT-032, "on the ground floor of the DoubleTree Suites by Hilton Hotel") were both rejected `not_a_venue`. That's defensible for Scullers (hotel-run), arguable for Punch Bowl. Over the Charles (EVT-001, DoubleTree) and HUE (EVT-037, inside Copley Square Hotel; the only "own site" found was copleysquarehotel.com) never reached 3.1 because Step 1 failed first. Those lookups were wasted. EVT-004 (Brandeis): the bot changed `phone` in Step 2 to the department number and then rejected the row in 3.1.
Proposed fix: move 3.1 into Step 1 ("Any page you open…") and word it:
> If any page you opened says the venue is **run by or belongs to** a university, college, school, hospital, hotel, library or government body → reject `not_a_venue`. A venue that only rents space inside such a building is not rejected for that reason.

### 8. The events-link list is too narrow
What happened: Brewer's Tap & Table (EVT-006) links "what's happening". The Dooliner (EVT-012) has "Music & Events" and Punch Bowl has "UPCOMING EVENTS". A literal bot can skip "what's happening" because it isn't in the list (Events, Calendar, What's On, Shows, Live Music, Tickets).
Proposed fix (3.2a): "open the first link whose text contains event, calendar, happening, what's on, shows, music, gigs, tickets or upcoming".

### 9. Step 3.2's stop rule conflicts with `too_soon`
What happened: "stop at the first event found" vs "No event in the window after a and b". On EVT-006 the venue page had dated events, but only up to Dec 13. Whether the bot must still check Eventbrite before `too_soon` is unclear (this run checked it).
Proposed fix: "Stop at the first event dated 2026-12-15 to 2027-03-15. If a shows only events before 2026-12-15, still do b; reject `too_soon` only if neither a nor b has an event in the window."

### 10. Call-window rule ignores venues closed on Tuesday or opening at 3–4 p.m. (EVT-006, EVT-026, EVT-030, EVT-040)
What happened: Brewer's Tap is "Monday: closed, Tuesday: closed", so a Tuesday call will reach no one. Bar Lunette "Open Daily at 4 pm" fits rule 8. Grainne O'Malley's opens 4 p.m. Mon–Thu but 12 p.m. Friday, so rule 8 ("every weekday") does not fire, yet the call day is Tuesday. Tavern of Tales opens 3 p.m. Mon–Thu.
Proposed fix (3.8): "A page you opened shows the venue is closed on Tuesday or opens at 3 p.m. or later on Tuesday → `best_call_window_et` = `after_window`, `next_action` = `email_later`. Copy Tuesday's hours into `tue_hours_local`."

### 11. Calendars rendered by JavaScript or embedded are invisible, so `no_upcoming_event` can be wrong (EVT-014, EVT-040)
What happened: The Last Drop's /events/ page (BentoBox) and Tavern of Tales' /events (Google Calendar iframe) have no event text in the HTML. Both were rejected `no_upcoming_event` without the calendar being read.
Proposed fix (3.2a): "If the events page embeds a calendar (an iframe or link to calendar.google.com, eventcalendarapp.com, tixr, dice.fm, eventbrite organizer, etc.), open that calendar as the page open instead. If the page shows no readable events at all, write `observed: <url> shows no readable events` in `notes` before going to b."

### 12. Hijacked or expired website on record: right handling, but the generator should flag it (EVT-016, EVT-022, EVT-036)
thepublickhousebeerbar.com redirects to an Indonesian gambling spam page. modelcafeallston.com redirects to a "Loading…" spam domain. citizenpub.com has an expired HTTPS certificate. The prompt handled these correctly (cleared `website`, observed note). The issue is cost: each row then burned 2 searches and 2 junk opens. Generator fix: run an HTTP/title check on `website` when building candidates, and blank it (with a note) when the final domain differs from the original or the title doesn't contain a word of the business name.

### 13. `website` value for parent/operator sites is undefined (EVT-033, EVT-035, EVT-027)
"Put its home URL in `website`" gives berklee.edu, thecateredaffair.com and sites.google.com, none of which is the venue's site. Fix: "put in `website` the URL of the page that is about this venue (not the parent site's home page)".

### 14. Things that worked / non-issues
- No wrong-year events: both kept event dates were anchored by weekday (Thursday Dec 31 = 2026) and one page also showed 2026. The date-line rule was clear.
- Budgets fit easily: max 2 searches and 3 opens per row. The 5-open events budget never bound. Cutting the events budget to 4 is safe *if* 1c stops opening irrelevant pages.
- Quotes: both kept rows' `need_1_quote` values appear word for word on `event_url`, and `need_2_quote`s are `observed:`. Every URL in `identity_url`, `phone_source_url`, `need_*_url` and `event_url` is in `pages_opened`.
- Search summaries tempted a rule-3 violation twice: "Charlie's Kitchen … permanently close" (EVT-003, from an NBC Boston result) and "Over the Charles … seasonal, currently closed" (EVT-001). The bot correctly didn't use them. Note that the closed-sign rule can never fire from news coverage, because 1b/1c never open news pages. Charlie's Kitchen was rejected `not_confirmed_online` instead of `closed`, which is harmless.

## Data-quality problems in the candidate rows (generator)

| lead_id | Problem | Suggested generator rule |
|---|---|---|
| EVT-004 Spingold Theater, EVT-033 Berklee Performance Center | University venues (brandeis.edu, berklee.edu) | Drop when `website` or name matches .edu / "University", "College", "Conservatory" |
| EVT-001 Over the Charles, EVT-032 Scullers, EVT-037 HUE, EVT-028 Punch Bowl | Inside hotels (DoubleTree ×2 at the same 400 Soldiers Fld Rd, Copley Square Hotel, Hilton Garden Inn) | Flag rows whose address matches a hotel POI in Overture/OSM, and rows sharing an exact street address |
| EVT-035 Map Room Lounge | Inside Boston Public Library, run by a 12-site caterer; phone is the caterer's (781) line | Drop library / government-building addresses (700 Boylston St) |
| EVT-005 MGM Music Hall, EVT-013 Roadrunner | 5,000 / 3,500-cap corporate venues (Crossroads/Live Nation, AEG/Bowery). Never buyers of a $1,000 event page | Drop known national-operator venues or capacity > 1,000 |
| EVT-015 Big Night Entertainment Group | A hospitality company (18+ venues), not a venue | Drop names containing "Group", "Entertainment Group", "Hospitality", "Management" |
| EVT-031 Royal Rooters Club | Fenway Park season-ticket-holder club (4 Yawkey Way = Fenway Park) | Drop addresses inside stadiums |
| EVT-017 Chilton Club, EVT-019 Armenian American Social Club | Private member clubs with no public events | Drop `social_club` category for this offer |
| EVT-038 Trillium, EVT-018 Lulu's (Culpo group), EVT-027 Mighty Squirrel (3 sites), EVT-010 Tommy Doyle's (also Harvard Sq/Hyannis) | Multi-location brands | Use Overture brand / same-name count across the full Overture extract, not only `location_count` (all show 1) |
| EVT-003 Charlie's Kitchen | Reported permanently closed (NBC Boston) | Cross-check Overture `operating_status` / OSM `disused:` tags |
| EVT-016, EVT-022, EVT-036 | `website` hijacked/parked/expired cert | HTTP + title check at build time (issue 12) |
| EVT-032 Scullers | Listed phone 562-4148 is the VIP-membership line; the box office is (617) 562-4111 | Prefer the number in the site's `tel:` link when building |
| EVT-008 Thistle & Leek, EVT-026 Bar Lunette, EVT-024 Coolidge Corner Clubhouse, EVT-034 Bullpen | Restaurants/sports bars with no events link at all (gastropub, cocktail_bar, sports_bar categories) | For the events offer, keep `music_venue`, `jazz_and_blues_venue`, `comedy_club`, `theatre_venue`, `brewery`, `event_venue` first, and bars only when the site has an events link |
| EVT-025 Eugene O'Neill's, EVT-029 "The Pub", EVT-023 "The Lower Level", EVT-013 "Roadrunner" | Generic or ambiguous names; name-only search is useless | Include street in the 1b query (issue 4) |
| EVT-010 | `street` = "349 Watertown St #1329" (suite number from data) | Strip `#nnnn` unit suffixes |
| 10 of 40 rows | `government_record` says "matched by name only; its phone differs or is missing" | Fine to keep, but the bot never uses it. Either drop the column for this offer or tell the bot what it's for |

## Bottom line
The v3 prompt is safe on dates and quotes and stays well inside budget. Its weakest points are the **"own website" definition** (it let a spam page supply a wrong phone and a fake gap, issue 1), the **Eventbrite keyword URL** (not venue-specific, no address check, issue 2) and the **"missing details" gap**, which treats a free open-house as a promotion problem (issue 3). Fixing those three removes both keeps from this run, which is the correct outcome for these 40 rows. Fix issue 4 and the generator filters to stop spending about half the lookups on rows that can't become leads.
