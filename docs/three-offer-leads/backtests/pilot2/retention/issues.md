# Retention bot back-test · issues (2026-11-30)

The prompt (02-grok-retention-bot.md) was run literally on customer_retention-candidates-part-1.csv. Suppression list = none. Stop condition = 50 kept or 120 processed.

## Headline numbers

- Processed 50, kept 50 (A 14 / B 36), rejected 0. 100% kept.
- Lookups: 50 searches + 47 FB opens = 97, which is 1.94 per row. 0 lookups produced usable evidence: no first-party phone, no booking tool, no hours, no contact.
- Page types that failed:
  - Facebook: 30 of 30 early opens returned the page title only (no phone, no login form). After that, 20 of 20 hit a full login wall (RET-031 to 050).
  - Booking sites (Booksy, Fresha, heygoldie): never opened, because the rules class them as directories.
  - Yelp, BBB, YellowPages, MapQuest: not opened (banned list) but they dominated the search results.
- Website rows exercised: 0. The first row with a website in the candidate files is RET-225. All 224 no-website rows come first, so with "in order" plus "stop at 50 kept", the website and booking-tool path (the whole Step 3) never runs.

## Issues (ordered by impact)

### 1. Prefilled evidence makes every no-website row auto-keep (all rows; for example RET-001 to RET-050)
**What happened:** The candidate builder already fills need_1, need_2 (with an `observed:` quote plus the Overture URL) and phone_verification. Step 4 then gives Tier A to any two_sources row and Tier B to anything else with a phone, so no row can fail. A bot that does nothing at all gets the same output.
**Fix:** "A no-website row is kept only if this run adds one fact from a page you opened (phone on FB or own site, booking link, hours). If nothing new is found, reject `not_enough_evidence`." Or have the builder leave need_2 blank, so the bot must earn it.

### 2. Row order guarantees the website path is never tested (input file structure)
**What happened:** Part-1 is sorted with no-website rows first (RET-001 to 224). Because of the 50-kept stop, the run never reaches a website row.
**Fix:** Shuffle or interleave the input in the builder. Alternatively, add "process website rows first" to the prompt, but that conflicts with "in the order given".

### 3. Need_1/need_2 URLs point to an Overture S3 path the bot never opened (every row)
**What happened:** The self-check asks "Did I open every URL I cite, in this run?" Every kept row cites `overturemaps-us-west-2.s3...#id=...`, which is not an openable page. A literal bot either fails its own self-check or "opens" it and fabricates success.
**Fix:** "Prefilled need_1/need_2 from the dataset are exempt from the opened-URL check. Mark them `source=dataset`." Or put `dataset:overture` in need_*_url instead of a URL.

### 4. The opener asserts facts nobody saw (every no-website row)
**What happened:** The template says "I saw people book with X by phone, and clients come back typically every 4-8 weeks." Nobody saw phone booking; the absence of a website is not that. The interval is a category default, and it renders awkwardly ("come back typically every..."). Step 5 says "Use only facts from this row", but the template itself states something unobserved.
**Fix:** Add a separate template for no-website rows: "Hi, this is Andrew. I couldn't find online booking for [business_name]. When a regular is overdue for a visit, how do you get them back on the calendar?" Only use repeat_interval when it came from the business's own page.

### 5. Booking-marketplace evidence is discarded, and need_2 is then false (RET-005, 017, 020, 034, 048, 049)
**What happened:** Search results showed real booking pages: booksy.com/en-us/dl/show-business/1236715 (Los Maestros), Booksy pages for Lachapelle, Tony Boy, Classic, and Albano, and book.heygoldie.com/Greco-Hair-Studio. Step 1 says directories are "not its own website", and no rule says what to do with a booking page. The row stays "No online booking" with price_path 750_from_scratch, which is wrong for Andrew's pitch. A weaker model will either ignore these pages or set booking_tool from a snippet.
**Fix:** "If the search shows a booking page for this exact business (Booksy, Vagaro, Square, GlossGenius, Fresha `/a/` or `/lvp/` page, StyleSeat, heygoldie, Schedulicity), open it once. If it shows the same name and address, set booking_tool and booking_url, set price_path=500_existing_tool, and clear the prefilled need_2." Also say that Fresha `/lp/` category pages are directories, not bookings.

### 6. Output columns don't exist in the input (all rows)
**What happened:** The prompt says to output "the same columns as the input plus the four columns below". It also says you may fill phone_conflict, contact_name, contact_role, contact_source_url, tue_hours_local, existing_tools_seen, and (Step 3) booking_url. None of these are input columns. A literal bot can't write them; a looser one adds columns ad hoc and breaks the importer.
**Fix:** Add these to the candidate CSV as empty columns, or list the exact output header in the prompt.

### 7. Facebook behaviour is undefined for "title only, no login form" and for repeated walls (RET-001 to 030; RET-031 to 050)
**What happened:** RET-001 to 030 returned only the page title. That is neither "shows the phone" nor "login wall", so `login_wall` vs. nothing in notes is a guess. From RET-031 onward, every FB open was a login wall. The prompt still demands one FB open per row, which wasted 20 lookups.
**Fix:** "If FB shows no phone for any reason, write `observed: facebook no phone visible` in notes. After 3 login walls in a row, stop opening Facebook for the rest of the run and write `fb_skipped` in notes."

### 8. Facebook page names a different business (RET-021, RET-022)
**What happened:** The OSHA Massage row's FB page is titled "AA Spa". The Randy's Car Wash row's FB page is "Waltham Car Wash Inc", and the search places Randy's in Watertown. Step 1 handles "different business" only for websites, so a literal bot keeps both as Tier B.
**Fix:** Add to Step 2: "If the Facebook page's name is clearly a different business, write `observed: facebook is <name>` in notes and do not use it. If the search also can't confirm the business at this town, reject `not_enough_evidence`."

### 9. Franchise/closed checks only run on website rows (RET-033)
**What happened:** A snippet quoted Lessard's owner saying they have "five locations". Because the row has no website, the franchise check never runs. The same applies to closure: snippet hints like "Closed" (RET-002, 030) can't be acted on.
**Fix:** "If the opened FB page or any opened page says closed or shows more than 3 locations, apply the same rejects." Also have the builder use location_count to pre-filter.

### 10. A search that finds nothing has no consequence (RET-004, 010, 012, 018, 040, 044, 046)
**What happened:** Seven businesses returned zero matching results (for example "Ojee's" returned only restaurants, and Salon JohnPeter and Waverley Hair Salon got nothing). Possibly closed or renamed. All are still kept.
**Fix:** "If the one search returns no page about this business at all, and FB is blank, a wall or title-only, downgrade to Tier B at most and add `observed: no web presence found`." Or reject them.

### 11. The no-website rule wording invites guessing a domain (RET-027)
**What happened:** A directory snippet named `stdogpetsalon.com`. The rule ("If the results include the business's own website") doesn't say whether a domain mentioned inside a snippet counts. A weaker model would type the domain and open it (arguably fine), or would copy the phone from the snippet (not allowed).
**Fix:** "Only a result whose own link is the business's domain counts. A domain mentioned inside a directory snippet may be opened once and then counts as that one lookup."

### 12. Snippet data that contradicts the row has nowhere to go (RET-007, 013, 045, and others)
**What happened:** Snippets showed different phones: RET-007 (617) 497-8880, RET-013 (617) 756-1439, RET-045 (617) 993-3577. Rule 3 correctly forbids using them, but there's no flag for it. A weaker model will "fix" the phone from the snippet.
**Fix:** Add "`phone_conflict=possible` plus `notes: snippet shows <number>, unverified`" as an allowed action. The phone is never changed.

### 13. Smaller wording problems
- "These rules are pasted at the top of all three bot prompts... written so the bot never has to decide" is meta text inside the prompt. Delete it.
- "Output only CSV" (rule 10) contradicts the self-check line `BATCH n: ...` and the run_note.md. Say: "Output CSV blocks plus one BATCH line per 25 rows."
- Stop time "6:30 a.m. ET" vs. "Andrew calls Tue 8 a.m." is fine, but the stop slot in this test said "120 processed", which the prompt has no wording for. Add "or after N processed rows".
- Tier A requires `phone_verification` two_sources, but two_sources came from the dataset, not from the bot. Say whether a dataset-only two_sources counts.
- best_call_window_et is prefilled at 09:30-12:00 everywhere, while RET-033 opens at 6 a.m. That's harmless but unverified.
- The opener drops `.com` from booking_tool, but domains like `square.site` and `book.heygoldie.com` don't end in .com. Use a lookup of tool display names instead.

## Data-quality problems in the candidate list (all 1,253 rows across parts 1–3)

- **Sorted by website presence.** RET-001 to 224 have no website, and the first website row is RET-225. 82% of rows have websites, but the pilot never sees one.
- **Bad city values:** RET-012 city "JAM" (should be Jamaica Plain) and RET-175 city "DOR".
- **Out of area or wrong category:**
  - RET-1074 "Loaf N Jug" is in Colorado Springs (a convenience store).
  - RET-995 is in Quincy.
  - Dog walkers, pet sitters and dog trainers (15+13+6 rows) and pet boarding (10) don't fit a "rebook when due" workflow.
  - car_wash (18) is borderline: mostly drive-through and membership-based.
- **City mismatch:** RET-028 LT Nails is listed as Newton, but FB and Fresha place it at 191 Watertown St, Watertown. RET-022 Randy's Car Wash is listed as Waltham, but search finds it in Watertown.
- **Duplicates by name:**
  - Randy's Car Wash: RET-022 and RET-206.
  - Exclusive Barber Shop: RET-037 and RET-617. RET-617 has its own site, exclusivebarbershop.us. Likely the same business with two phones.
  - HK Hair Studio: RET-043 and RET-216.
  - Richard's Barbershop: RET-077 and RET-572. RET-572's "website" is a Groupon URL, and its phone (617) 442-1650 also appears in a snippet for D'Friends (RET-041).
  - Plus ~16 more same-name pairs (Kathy's Nails, Razors Barbershop, Star Nails, Forever Tan...). Several are different branches, so dedupe needs a phone+address check.
- **Phone mismatches seen in snippets (unverified):** RET-005, 006, 007, 009, 013, 020 (four different numbers for 891 Main St), 035, 041, 045.
- **Possible chains or multi-location shops** flagged only by snippets: RET-023 Los Primos (3+ Waltham shops), RET-033 Lessard's ("five locations"), and tanning brands (Forever Tan x2, Darque Tan x2, Glow Tanning Centers).
- **Possible non-genuine or illicit massage listings:** RET-021 "OSHA Massage" has a 929 (NYC) number and its FB page is "AA Spa". RET-063 also has a 929 number. Worth a manual screen before Andrew calls.
- **Name variants:** RET-011 "Wismic's Barber Shop & Salon" is listed elsewhere as "Wismic Unisex Salon". RET-018 "Luis Hair Style" could not be found under that name.
