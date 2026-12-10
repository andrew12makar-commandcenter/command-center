# Retention bot prompt: pilot back-test issues

Pilot: Wave 1 only, 11 rows (5 leads, 6 rejects), groomers + detailers + lash/nail + one barber. Suppression: none. Run 2026-11-30 with web search, page fetch (summarizing fetcher) and raw HTML (curl) for cross-checks.

## Results summary

- Tier A: 2 (RET-001 Peaceful Pooch, RET-002 Massachusetts Mobile Detailing)
- Tier B: 3 (RET-003 ST Dog Pet Salon, RET-004 Glamour Lash Brookline, RET-005 Miss Rainbow Nails Lounge)
- Rejects: 6 (no Need A x4, no phone x1 overlapping, out of area x1)
- Hit rate: 5 of 11 researched businesses kept (45%); 2 of 11 reached Tier A (18%). About 1 in 4 search results was a first-party site; most results were directories (Lantern, Checkbook, BBB, Care.com, MapQuest).
- Time per row: about 5 tool calls per row overall, 6 to 9 for a kept row (search, find site, fetch home, fetch services/FAQ, fetch contact/about, check booking link, re-check quotes). The machine clock did not advance plausibly during the run, so wall time is not reliable; estimate 3 to 6 minutes per kept row for a fast agent. At that rate 60 Wave 1 rows is 4 to 6 hours, not counting misses.
- Tier A from public pages: reachable but narrow. It needs the business's own site to show hours, which many groomers and salons do not. Both Tier A rows had hours on their own sites. ST Dog scored 9 but stayed Tier B for lack of hours.

## Blocked or degraded sources

| Source | What happened |
|---|---|
| Yelp | HTTP 403 on direct fetch. Not usable. |
| Google Maps listing | Returns a JS shell. Hours and phone not readable. Google Business "website" pages (business.google.com/v/...) did load and were useful. |
| Vagaro | City/category URL returned 404; `site:vagaro.com` search returned zero Vagaro pages. |
| Booksy | Page loads. Phone not shown at all. Full weekly hours sit behind "Show full week"; they are only in the JSON-LD, which a summarizing fetcher skips. |
| Fresha | Page loads with hours and services, but the phone number exists only in structured data (`telephone`), not visible text. The summarizing fetcher reported "phone not present" for both Fresha rows; raw HTML had it. It also missed the "50% Off Lash Refill (Within 14 Days)" text. |
| Yext / location.com | Directory page 301-redirected to a 404. |
| Lantern | Search snippets present, fetch 404. |
| massachusettsmobiledetail.com | Cloudflare challenge to curl, but the fetch tool got through. |
| woofies.com | Mostly script-rendered; little readable text. |

## Issues, ranked (what happened, row, fix)

1. **Booking tool list is too short, and the rule says "write none_found" when the tool isn't on it.**
   What happened: 2 of 5 kept rows used tools not in the list: Appointy (RET-003) and Groomer.io (RET-001). Also off-list: Petgroomerfinder (Groom Lagoon), a Book page on the business's own Squarespace domain with no visible tool (Boston Detail Co.), and PocketSuite and HeyGoldie (seen in search). A literal reading would set `none_found` and pitch the $750 path to a business that already has a tool.
   Fix: "Record the booking link's domain as `booking_tool` even if it is not in the list (e.g., appointy, groomer.io, pocketsuite, heygoldie, petgroomerfinder). Use `none_found` only when there is no online booking link at all. If the Book button stays on the business's own domain, open it and record the domain of the embedded form; if you can't see one, write `own_site_unknown_tool` and set price_path to `UNKNOWN`."

2. **Tier rules and score contradict.**
   What happened: RET-003 scored 9 (the highest) but is Tier B because Tuesday hours were not on any opened page. Tier A rows scored 8. Sorting "Tier A first, then by score" hides this.
   Fix: State "Tier is decided by the gates, not the score. A row that misses any Tier A gate is Tier B whatever its score." Or make Tuesday hours a separate column and drop it from the Tier A gate, since Andrew can learn it on the call.

3. **Phones live in structured data, and summarizing fetchers miss them.**
   What happened: RET-004 and RET-005 phones appear only in Fresha's JSON-LD `telephone` field. A summary fetch said "phone not present." A bot will either reject good rows or, worse, fill the number from a search snippet it never opened (Wizard of Pawz, Family Barber Shop: phones were in snippets only).
   Fix: "Search-result snippets are not pages you opened. Never copy a phone, hours or quote from a snippet. If a booking page hides the phone, check the page source for `telephone`; if still missing, phone is UNKNOWN." Add `phone_in_structured_data_only` to notes when that's the case.

4. **"Phone on the business's own site or its booking page: 2 points" treats a marketplace page as first party.**
   What happened: Fresha venue pages count as "booking page," so RET-004 got 2 points for a 781 number that may be shared across three Glamour Lash locations.
   Fix: "Booking page = a page the business's own Book button links to. A marketplace listing you found by search (Fresha, Booksy, Vagaro, StyleSeat) scores 1 point, like Google/Yelp."

5. **Chain vs. small multi-location is undefined.**
   What happened: Peaceful Pooch (2 locations, RET-001) and Glamour Lash (3 locations, RET-004) are local owner-run brands; Woofie's is part of a national franchise family; Splash & Dash Groomerie (Somerville/Watertown) is a national franchise but that was only visible from search snippets (Charlotte, Scottsdale pages). Mobile Detailing (RET-002) has "Rockland Location" and "Bridgewater Location" pages that are probably service-area SEO pages.
   Fix: "Reject only national or regional franchises (look for 'independently owned and operated', 'franchise', or the same brand in another state). Keep local brands with 2 to 3 locations; set the independent point to 0 and write the location count in notes. Service-area pages are not locations."

6. **Need B 'booking tool used, but the site never mentions reminders' cannot be proven, and 'no signup form' has no page scope for multi-page sites.**
   What happened: "Never mentions" requires reading the whole site. I checked 2 to 4 pages per row and wrote the pages in the quote. For rows with no own website (RET-004, RET-005) Need B is impossible, so the best-fit marketplace businesses are capped at Tier B. MMD's contact form carries an SMS/email consent line, which a model might read as a "signup form" (or not).
   Fix: "Need B: check exactly the home page, the booking/services page and the contact page. Write which pages you checked. A contact form or booking form with a consent line is not a signup form. If the business has no website of its own, Need B is `UNVERIFIED` and the row can be at most Tier B."

7. **Need A is easily satisfied by the word 'package' and by non-core services.**
   What happened: Boston Detail Co.'s nav says "Packages" (one-time detail tiers, rejected). Booksy shows a generic "Buy services in bulk and use them anytime" widget on every profile (Family Barber Shop, rejected). Peaceful Pooch's Need A is a daycare package, not a grooming interval (kept, flagged).
   Fix: "A package counts for Need A only if it is prepaid multiple visits or recurring service (e.g., '5-visit pack', 'monthly plan'). Tiered one-time packages and the platform's default text ('Buy services in bulk') do not count. Note in notes if Need A comes from a secondary service."

8. **Tuesday hours: source and conflicts are not specified.**
   What happened: Hours were missing from most groomer sites; Yelp and Google Maps can't be read. MMD's site has two different hour lines (7AM vs 8AM). The Groom Lagoon shows "Closed Tuesday and Wednesday." Miss Rainbow's Fresha badge said "Open until 6:00 PM" vs listed 7:00 PM. Booksy's weekly hours are only in JSON-LD.
   Fix: "Allowed hour sources: own site, booking page, Google Business site page. If two values conflict on the same page, use the later opening time and note both. If the business is closed Tuesday, keep the row (Tier B), set tue_hours_local `closed`, and write next_action `call_wednesday`."

## Other issues worth fixing

9. **`site:` operator queries returned nothing** (`site:vagaro.com Watertown MA groomer` gave zero Vagaro pages). Fix: replace with marketplace city pages the bot can open, e.g. `https://www.fresha.com/lp/en/tt/eyelash-extensions/in/us-boston/brighton` (worked well and showed interval text in service names), and say "if a `site:` search returns no pages on that domain, drop it and move on."
10. **Search results are mostly directories.** Most Wave 1 searches returned Lantern/Checkbook/BBB/Care.com, not first-party sites. A bot will be tempted to cite them. Fix: add "Directories (Lantern, Checkbook, BBB, Care.com, MapQuest, Yext, Thumbtack, Poyst, recommended.app) can lead you to a business name, but are never a `source_url`, `phone_source_url` or quote source. Find the business's own site by searching its exact name + town."
11. **Guessing a domain is a fabrication risk.** I found three first-party sites (peacefulpoochgrooming.com, bostondetailco.com, thegroomlagoon.com) by probing likely domains. That works but a weaker model may cite the guessed domain without opening it, or land on a namesake in another state. Fix: "You may try a likely domain, but only if the page you open shows the same street address or phone."
12. **Reject reasons are missing 'out of area'.** Jay's Mobile Auto Detail (Rhode Island) surfaced in Wave 1 searches. Fix: add `out_of_area` and `no_own_info` (only directories) to the reject reasons list.
13. **Phone conflict rule works but needs a home for the second number.** RET-002: site (617) 758-8148 vs Google Business (617) 272-7964. Fix: add a `phone_alt` column instead of free text in notes.
14. **City for mobile businesses.** RET-002 serves "all of Massachusetts"; the `city` column can't hold a service area. Fix: "For mobile businesses put the nearest Wave town named on their own pages in `city`, and the service area text in notes."
15. **Owner named only in a review.** Peaceful Pooch's owner is named only inside a customer review; rule 5 forbids customer names but doesn't say whether owner names in reviews count. Fix: "Owner name counts only from the business's own About/Team text, never from a review." Also "founder" vs "owner" (RET-003): say "owner, founder or co-owner all count."
16. **Individual chair renters on Booksy/StyleSeat.** "Jose @ Family Barber Shop" is one barber's profile inside a shop; the decision maker is unclear and there is no phone. Fix: "Skip individual-chair profiles unless they show their own phone; prefer the shop."
17. **Opener template assumes one interval.** Fresha lash menus list 1, 2, 3 and 4 week fills; MMD has monthly plans with no interval text. Fix: allow "[interval or plan type]" in the opener, e.g. "...and you sell monthly maintenance plans."
18. **Unfilled slots.** The prompt still has `[[...]]` for suppression list, save location and stop time. Fix before pasting; the bot may otherwise treat the bracket text literally.
19. **Ordering rule "then by wave" is redundant for a single-wave run** and "lead_id in order" conflicts with re-sorting by tier. Fix: "Assign lead_id after sorting."
20. **Targets are high relative to yield.** At about 45% keep rate and 3 to 6 min per kept row, 140 rows overnight is unlikely. Fix: lower to 25/15/15 or tell the bot to stop each wave at a time budget.
