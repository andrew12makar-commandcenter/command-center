# Retention bot v3 back-test · tester report (2026-11-30)

Prompt: `docs/three-offer-leads/prompts-v3/02-grok-retention-bot.md`. Input: `customer_retention-candidates-part-1.csv`, rows RET-001 to RET-040 (stop count 40). Suppression list and stop time: none.
Tools: WebSearch for searches (exact prompt queries), curl/WebFetch for page opens. No contact with any business, no forms, no logins.

## Headline numbers

| | |
|---|---|
| Processed | 40 |
| Kept | 16 (Tier A 0, Tier B 16) |
| Rejected | 24, all `not_confirmed_online` |
| Rows with a `website` on record | 20 (every even row); 14 kept |
| Rows without a website | 20 (every odd row); 2 kept (RET-033 Booksy, RET-037 Fresha `/lvp/`) |
| Searches | 52 total, 1.3 per row (0 on 12 of the 14 website keeps, 2 on every no-website reject) |
| Page opens | 84 total, 2.1 per row (incl. 6 opened only to satisfy the self-check) |
| Facebook | 3 walls in 3 tries (RET-001, 003, 005); skipped for the other 37 rows |
| Phone-search (1c) yield | 0 matches in 20 searches and 40 opens |

Honest verdict on the 16 keeps: **11 are sound** (real identity match, real phone, real booking finding: RET-008, 010, 012, 014, 016, 018, 020, 022, 033, 034, 040). **3 are wrong or carry a false claim** (RET-002, RET-037: false "you take bookings through Fresha"; RET-036: "No online booking" asserted from a blank JS page). **2 are kept but incomplete or shaky** (RET-004: no booking tool, no opener; RET-032: identity from an AI-built lovable.app site of unclear ownership). At least **1 wrong reject** (RET-039, Booksy profile same address, rejected on the name rule) and probably more among the 20 no-website rows, because the phone search never works.

## Issues (ordered by impact)

### 1. Fresha `/lvp/` pages are unclaimed lead listings, not booking profiles (RET-002, RET-037) — wrong keep, false opener
What happened: 1b opened `fresha.com/lvp/nail-maxx-co-...` and `fresha.com/lvp/brothers-barber-shop-...`. Both show the name, address and phone, so the bot set `booking_profile_match`, `booking_tool` = fresha.com, `price_path` = `500_existing_tool`, and the opener "I saw you take bookings through Fresha". But these pages have **no Book now button**, a **"Call to book"** button (tel: link), 0 reviews and Fresha's placeholder images (`lead-images/placeholders`). They are pages Fresha generates for businesses that don't use it. Compare RET-010 (`/a/` URL): Book now button, 2,136 reviews. Nail Maxx's own site (Squarespace, `/appointments` stub) shows no Fresha use either. Andrew would open the call with a false statement and quote the wrong price.
Fix (prompt, Definitions → Booking profile): replace `fresha.com (only URLs with /a/ or /lvp/)` with:
> fresha.com (only URLs with `/a/`). A fresha.com `/lvp/` page is a **directory listing, not a booking profile**: Fresha makes these for businesses that don't use it. It counts only for identity (same name + same phone or address → `identity_check` = `directory_match`, keep looking for a booking tool), and if it shows "Call to book" write `observed: Fresha listing says Call to book` in `notes`. Any booking profile must show a Book / Book now / Select button on the page; a page whose only booking action is "Call to book" is not a booking profile.

Also add `directory_match` to the identity rules or, if you don't want directory identity, say "treat as Nothing suitable" so it falls to 1c.

### 2. The phone search (1c) is pure waste and drives most rejects (all 20 no-website rows)
What happened: every `"(617) xxx-xxxx"` search returned the same unrelated institutional pages (MIT directory, elderguide, MassArt, gtlaw PDF, area-code sites). The rule "Open the first 2 results that aren't blocked and aren't Facebook" forced 40 page opens on pages that obviously don't contain the number. 0 identity matches came from 1c. Combined with Facebook being dead (issue 6), no-website rows are kept only if 1b happens to surface a booking profile (2 of 20). Grok's search engine may match phone strings better; this back-test can't prove it, but the rule should not depend on it.
Fix (1c):
> Search the phone ... Open a result only if its title, URL or snippet shows the business name, the street, or the phone digits. Open at most 2 such results. If no result qualifies, write `observed: phone search found no page naming this business` in `notes` and go to 1d. Don't open results that are only area-code, staff-directory, hospital, university or government pages.

Recommend also adding a second 1b-style search when the first finds nothing: `"<business_name>" "<street>"` (uses the second search slot, which 1c currently wastes).

### 3. A JavaScript-rendered site produces a false "No online booking" (RET-036)
What happened: salonmilage.com is a React/famous.ai app. The fetched HTML has only the `<title>` and a JSON-LD `"telephone"`. The bot matched name (title) and phone (JSON), found no Book link (the links don't exist in fetched HTML), and wrote `need_2` = No online booking, `observed: no Book, Schedule or Appointments link`, price $750 and the "I didn't find online booking" opener. The meta description says "Book today!", so a booking tool very likely exists. Same risk for the lovable.app site (RET-032) if it had used client-side links.
Fix (Step 3.2 and 3.3, add):
> If the home page shows fewer than about 50 words of visible text (only a title, or "enable JavaScript"), the page did not render: don't fill `need_2`, `booking_tool` or `price_path` from it. Write `observed: <url> did not render (title only)` in `notes`, leave `opener` blank and keep the row only if another need counts.

### 4. "Book now" that is a popup or a phone link has no rule (RET-004, RET-008, RET-022)
What happened: RET-004 (walthamsfinest.com, Wix) has a "book now" button with no href (opens an on-page popup; Wix Bookings scripts present). Neither branch of 3.2 fits; the bot kept the row with blank booking_tool/price_path/need_2/opener. RET-022 has a link "Schedule an Appointment by Calling (617) 547-8098" (tel:); RET-008 has "CALL TO BOOK AN APPOINTMENT". The bot wrote `observed: no Book, Schedule or Appointments link`, which is literally false for RET-022, and the opener can't use the strongest fact on the page ("call to book").
Fix (3.2/3.3):
> A Book/Schedule/Appointments link that opens a popup or has no address → `booking_tool` = `unknown`, `price_path` blank, `need_2` blank, note `observed: Book button with no link on <page>`. A link whose address starts with `tel:` or a page that says "call to book"/"book by phone" → `booking_tool` = `phone_only`, `price_path` = `750_from_scratch`, `need_2` = `Books by phone`, `need_2_quote` = the sentence copied from the page.
Add an opener: "Hi, this is Andrew. I saw [business_name] takes bookings by phone. When a regular is overdue for a visit, how do you get them back on the calendar?" (allowed only with `phone_only`).
Change the none_found quote to `observed: no link to an online booking or scheduling site on <page>`.

### 5. The same-name rule rejects real matches (RET-039 wrong reject; RET-002, RET-021 too)
What happened: "every remaining word of business_name appears in the page's business name" is word-exact. RET-039 Tony Boy Barber Shop vs Booksy "Tony Boy Barbershop" at the same address 891 Main St (69 reviews) → "barber"/"shop" not in "barbershop" → different name → rejected. RET-002 "Nail Maxx Co" vs site "Nails Max Co" (same phone, same address on its contact page) → website cleared. RET-021 "Wismic's Barber Shop & Salon" vs Fresha "Wismic Unisex Salon" at 270 Broadway. RET-031 "Tina Nail" vs "Tina Nails" (that one was a different city, so the rule helped there).
Fix (Definitions → Same name, append):
> Before comparing, also remove 's and a trailing s from every word, and join "barber shop" → "barbershop", "hair style" → "hairstyle". It is also the same name if the first distinctive word (not a category word like salon, nails, barber, spa, hair) matches **and** the page shows the same street number and street name.

### 6. Facebook step costs opens and never yields (RET-001, 003, 005)
All three Facebook URLs (numeric page IDs) returned the login wall; after that FB was skipped for the run. In this run Facebook contributed 3 wasted opens and zero matches. Either drop 1d or keep it only when `facebook` is a vanity URL (`facebook.com/<name>`), which renders a title more often.
Fix: "1d. Facebook, last: only if `facebook` is a `facebook.com/<name>` address (not a number)."

### 7. Booking-platform chrome triggers the follow-up word check (RET-002, RET-010, RET-037)
Every Fresha page contains "Log in or sign up" in its navigation. 3.3 says "One found → leave need_2 blank and write the word in notes", so every Fresha row loses need_2. That "sign up" is Fresha's account login, not the business's list.
Fix (3.3, booking-tool branch): "look on the business's **own website** home page (not the booking platform's page) ... ignore words in the site's menu, login or footer. No own website → `need_2` = `No visible follow-up`, `need_2_quote` = `observed: no own website; booking only through <tool name>`, `need_2_url` = `booking_url`." This also fills the gap at RET-033, where "the home page" is undefined for booking-profile rows.

### 8. Self-check rule 1 contradicts Step 3.2 (RET-010 to RET-020; RET-033, 034, 040 unchecked)
3.2 says "You don't need to open the link" for `booking_url`; self-check rule 1 requires `booking_url` to be in `pages_opened`, else "fix ... or reject not_enough_evidence". The literal bot had to open 6 booking links after the fact (most render blank: Vagaro, Fresha checkout, SalonRunner), which proves nothing. Also the self-check runs only "after every 25 processed rows", so with stop count 40 rows 26-40 were never checked.
Fix: in self-check 1 add "`booking_url` is exempt when it was copied from a link on a page in `pages_opened`"; change "after every 25 processed rows" to "after every 25 processed rows and before the final output".

### 9. Website-on-record that isn't an own website (RET-010, RET-026, RET-038, RET-028)
1a opens `website` without checking the own-website definition. RET-010's website is a Fresha profile (bot took `website_match`, the booking-link branch then worked by accident). RET-026 and RET-038 are locality.com directory pages (403 here; if they loaded, a directory page with name + phone would have produced a false `website_match`). RET-028 leonandco.com redirects to Kent Newton Salon (2 locations, same phone and address: the business was rebranded/absorbed); correctly cleared.
Fix (1a, first line): "If `website` is a booking profile, treat it as the 1b booking-profile case (`booking_profile_match`). If it's a directory, map, review or social site, clear it, note `observed: website <url> is a directory`, and go to 1b without opening it."

### 10. Tier A is unreachable; tiers don't discriminate (all 16 keeps are Tier B)
Tier A needs both need quotes without `data:`, but need_1 stays `data:` unless "a page you opened states how often to come back". No step opens a services/FAQ page, and none of the 14 opened home pages had an interval sentence. So every keep is Tier B, including RET-002/037 (false claims) and RET-014/034 (strong, owner named, booking tool, Tue hours). Andrew can't sort.
Fix: either let Step 3.4 spend one remaining page open on a Services/FAQ/Policies page linked from the home page, or redefine Tier A as "identity on a first-party page, phone_source_url filled, need_2 counts with an `observed:` or page quote, and booking_tool is not `unknown`".

### 11. Opener tool names for unmapped domains read badly (RET-016, RET-034)
"Any other domain: the domain without www. and without the ending" gave "app.salonrunner" and "stxcloud". Fix: "drop every subdomain too" and add to the map: salonrunner.com → SalonRunner, stxcloud.com → Salon Transcripts, getsquire.com → Squire, wellnessliving.com → WellnessLiving, massagebook.com → MassageBook, saloninteractive.com → (not a booking tool, ignore).

### 12. Smaller rule gaps met in this run
- **Booking profile with no visible phone** (RET-033 Booksy): Step 2 has no branch for `booking_profile_match` when `identity_url` shows no phone. Bot left `phone_source_url` blank. Add: "booking_profile_match without the phone on the page → leave `phone_source_url` blank and write `phone not shown on booking page` in `notes`."
- **Hours only in page source** (RET-033: Booksy `openingHoursSpecification`, not in visible text) and **day ranges** (RET-032 "Mon–Sat 9:00 AM – 6:00 PM", RET-014 "TUE – SAT"): say whether page-source hours and ranges that include Tuesday count. Suggested: "A range that includes Tuesday counts; copy it as written. Page-source `openingHoursSpecification` counts, written as `Tue HH:MM-HH:MM (page data)`."
- **Owner vs founder** (RET-004 "Founded ... by Gus", RET-014 "founder Kayoko", RET-034 "founder and master colorist"): 3.5 says owner or manager. Add "founder, co-owner, proprietor count; copy the role as written." RET-022 named no one: "As Owner and Head Stylist, I ..." under "Erinn's Latest Tutorials". The bot filled "Erinn", which is an inference. Add "the name and the role must be in the same sentence."
- **Same address abbreviations**: N/North, S/South, Mt/Mount are not listed (RET-010 31 N Beacon St vs 31 North Beacon Street; RET-026 68 Mt Auburn). Add them.
- **Rejected rows' leftover values**: rejected rows keep `next_action` = `verify` and the generator's pre-filled `repeat_interval` (only kept rows get it cleared). Add "Rejected rows: `next_action` = `none`, clear `repeat_interval`."
- **1b opens only one result**: RET-011's only plausible result (`booksy.com/en-us/dl/show-business/1236715`) redirected to "Los primos barbershop #4", ending 1b. Allow "open the next candidate if the first one is a different business (max 2)".
- **Rule 3 held**: search summaries made confident false statements (RET-011 "Booksy lists Los Maestros"; RET-001 "according to Fresha's listing" with a phone; RET-039 three different phones). None reached a column. Keep rule 3 exactly as is.

### 13. Identity of AI-built "own websites" (RET-032)
The record's website (dreamsbeauty.com) is parked; 1b found `misrakbeautybarbershop.lovable.app` with matching name, phone and address. The page says "Summarized from verified public reviews on Google and Yelp", shows an "Edit with Lovable" footer and © 2026. It may be built by a third party (another agency's demo), not the owner. The keep is probably right on identity but "own website" evidence is weaker than it looks. Suggest: "A site on a builder subdomain (lovable.app, wixsite.com, square.site, godaddysites.com, carrd.co) counts as own website but write `builder subdomain` in `notes`."

## Data-quality problems in the candidate rows (RET-001 to RET-040)

1. **Alternating structure**: every even row has a website and every odd row has none. Results are therefore driven by row parity; a stop-count sample is not representative of the file.
2. **Bad `website` values: 8 of 20 (40%)**: NXDOMAIN RET-006 (queennailwaltham.com), RET-030 (wishsalonandspa.com); parked RET-032 (dreamsbeauty.com, also a different name); empty frameset → 403 RET-024 (mariashairfashion.com); directory pages RET-026, RET-038 (locality.com, 403); booking profile in the website column RET-010 (fresha.com/a/...); redirect to another brand RET-028 (leonandco.com → Kent Newton Salon). Generator fix: resolve DNS and follow redirects before export; move booking-domain URLs to `booking_url`; drop directory domains (locality.com) from `website`.
3. **Facebook column**: 37 of 40 rows have numeric `facebook.com/<id>` URLs, which hit the login wall. They add nothing for an unauthenticated bot.
4. **`city` too broad for Boston neighborhoods**: RET-009 265 Main St "Boston" is Charlestown; RET-033 9B Poplar St and RET-035 4023 Washington St are Roslindale; RET-010 31 N Beacon St is Allston; RET-023/027 Hyde Park Ave labelled Jamaica Plain. The 1b query `"<name>" Boston MA` then competes with all of Boston. Generator fix: emit the neighborhood as `city` (or add a `search_city` column).
5. **Name mismatches between data and the web**: RET-002 "Nail Maxx Co" vs site "Nails Max Co"; RET-021 "Wismic's Barber Shop & Salon" vs "Wismic Unisex Salon"; RET-039 "Tony Boy Barber Shop" vs "Tony Boy Barbershop"; RET-028 "Leon and Co." now operating as Kent Newton Salon Belmont; RET-001 Petalouda Salon may also appear as "Do Plus Hair Salon" (search summary only, unverified).
6. **Suspect phones**: RET-019 Jacques Amar Coiffure at 150 Huntington Ave with (617) 267-6000 (round number, likely a building or hotel line; nothing found for the name). RET-015 search snippets show three different phones for Cambridge Nail & Skin Spa.
7. **`phone_corroboration` = `two_sources`** for Overture(meta) + OSM pairs: OSM entries are often imported from the same source, so this overstates confidence (the generator sets `phone_verification` from it).
8. **Pre-filled need_1 and repeat_interval**: every row carries `data: category ... (typically every N weeks)` and an Overture S3 URL nobody opens, plus a pre-filled `repeat_interval` that the bot must remember to clear. With need_1 always "counting", any row that passes identity is automatically Tier B even with no real need found (RET-004).
9. **Possible non-target categories**: RET-025 Vitality Massage Therapy ("Asian massage technique", 2nd-floor address variants in snippets) is the kind of listing a cold caller may want screened out; the prompt has no rule for it.

## Files
- `customer_retention_verified.csv` (40 rows, input columns and order, all fields quoted)
- `run_note.md`
