# Back-test issues: 01-grok-phone-bot.md (Missed-Call Recovery), run 2026-11-30

Run: followed literally. Slots: suppression = none, save = pilot2/phone/, stop = 50 kept or 120 processed.
Result: 50 processed, 50 kept (all Tier B), 0 rejected. The run stopped at PHN-050 before it reached any website row, so I also ran the website path on PHN-066 to PHN-081 as a supplement (separate CSV, not part of the literal output).

## Metrics
- Lookups per row: main run 56 / 50 = 1.12 (50 searches, 5 Facebook opens, 1 site). Supplement: 21 page fetches / 16 rows = 1.3 (home page plus some contact or about pages, no searches).
- Kept rate: main run 100% (50/50). Supplement 81% (13/16).
- Page types that failed:
  - Facebook pages: curl returned HTTP 400 every time. WebFetch returned only the `<title>`, with no phone and no login prompt. 5 of 5 failed (PHN-001 to PHN-005, and PHN-073).
  - Dead domain: PHN-073 nickfranceselectric.com, connection failed.
  - Parked domain: PHN-079 (Hostinger parked page).
  - Sites with no phone in the served HTML (JavaScript or image phone): PHN-077 therealhandymanal.com, PHN-081 clarkplumbingsolutions.com, PHN-076 (WordPress placeholder).
  - Search results (not opened) were dominated by blocked directories (BBB, Angi, HomeAdvisor, Houzz, YellowPages, Thumbtack). The search tool returns a synthesized summary that includes phone numbers.

## Issues (ordered by impact)

1. **Prefilled data makes no-website rows auto-keep. The run verified nothing.**
   - What happened: `need_1` ("Calls are the main way in", Overture URL) is prefilled on all 65 no-website rows, and Tier B needs only one need plus "a phone is present". Step 1 and Step 2 can't produce a reject for a no-website row: `closed` and `lead_gen_site` require a website, and `duplicate` requires the same phone. So every no-website row is kept.
   - The CSV lists all 65 no-website rows first, so the 50-kept stop was hit at PHN-050 with zero first-party phone checks. Rows the search could not even find were kept: PHN-004, 005, 006, 010, 014, 018, 019, 020, 021, 022, 025, 028, 030, 031, 032, 033, 034, 038, 040, 041, 044, 046, 048 and 049.
   - Fix: "Evidence written by the data builder (any `need_*_url` pointing at overturemaps…) does not count toward a tier. To keep a row you must have opened, in this run, at least one page that names the business with the same phone or street address. Otherwise reject `not_enough_evidence`." Also either shuffle the input so website rows are interleaved, or add "Keep at most 15 no-website rows; after that, reject further no-website rows as `not_enough_evidence`".

2. **The self-check contradicts the prefilled URLs.**
   - What happened: "Did I open every URL I cite, in this run?" fails for every kept row, because `need_1_url` and `need_2_url` are Overture S3 URLs the bot never opens. A literal bot either blanks them, which drops the row to `not_enough_evidence`, or ignores the check.
   - Fix: "Prefilled `observed:` needs with an overturemaps URL are allowed to stay. The self-check applies only to values you wrote."

3. **Tier A is reachable with one website finding plus a data-only need.**
   - What happened: PHN-068, PHN-072, PHN-075 and PHN-080 became Tier A from one site quote plus the prefilled "Independent, single location" Overture need.
   - Fix: "Tier A: both needs come from pages you opened in this run."

4. **The output columns are undefined.**
   - What happened: Rule 10 says "same columns as input plus the four columns". But "Columns you may fill" lists `phone_conflict`, `contact_name`, `contact_role`, `contact_source_url`, `tue_hours_local` and `existing_tools_seen`, and none of them is in the input. "Your offer's own columns" is never defined. I appended the 6 columns after `verified_at`. Another bot will drop them or put them elsewhere.
   - Fix: paste the exact output header line.

5. **The search query has no state, so results come from the wrong place.**
   - What happened: `"<business_name>" <city>` returned UK results for Brighton and Cambridge (PHN-029 to 034, 048, 049), Oregon for Medford (PHN-004, 041), and Texas for Arlington (PHN-003).
   - Fix: `"<business_name>" <city> MA`. Better still, `"<phone digits>"`, because a match on the phone is exactly the own-site test Step 1 needs.

6. **There is no rule for a site that uses the business's name but shows a different phone and address.**
   - What happened: for PHN-047, the snippet pointed to akianplumbing.com. The site shows (617) 458-8189 and 586 Pleasant St, while the data lists (857) 250-0876 and 181 School St. Step 1 says it's not "own website", so the row stays a no-website row and is kept. The prefilled need_1 ("no website on record") and the opener ("with just a phone number") are then false.
   - Fix: "If a site carrying the business name shows neither the data phone nor the data address, reject `not_enough_evidence` with note `data phone/address not on business site` (possible hijacked or stale listing)."

7. **Facebook outcomes are undefined and waste lookups.**
   - What happened: Facebook was neither a login wall nor showed a phone (HTTP 400, or title only). That was 5 lookups with no possible change.
   - Fix: "If Facebook shows no phone for any reason, write `observed: facebook page showed no phone` and move on. Skip Facebook entirely if the business site was found."

8. **The toll-free rule misfires.**
   - What happened: Step 2 replaces the phone with the site's number. On PHN-078 (Ace Service Co, an independent repair company) and PHN-071 (Bosch, a manufacturer) the site's only number is 1-800, so `franchise_or_chain` fires on what may be an independent business. PHN-067 shows +1-877; is that a "1-800 call-center number"?
   - Fix: "Toll-free means 800/833/844/855/866/877/888. Reject `franchise_or_chain` only if a brand, franchise or network name also appears. Otherwise keep the local number from the data in `phone` and note the toll-free number."

9. **"A member of the … network" is ambiguous.**
   - What happened: PHN-070 says "member of the Associated Locksmiths of America", which is a trade association. A weak model would clear need_2.
   - Fix: "Trade associations (ALA, NATE, PHCC, BBB, chamber) do not count. Only franchise or dealer networks (e.g. 'a Neighborly company', 'Carrier Factory Authorized Dealer') do."

10. **The clear-need_2 and owner-quote rules conflict.**
    - What happened: PHN-067 has multiple offices (MA, NH and VT numbers, plus a Locations page) and also says "Family-Owned Since 1986". Step 3.2 says to clear need_2 and also to replace need_2_quote with the owner quote.
    - Fix: "If any clearing sign is present, clearing wins. Don't add the owner quote."

11. **The call-instruction test is too loose.**
    - What happened: menu buttons ("Call Now" on PHN-067, "CALL US" on PHN-066), meta-description-only text (PHN-074) and a tagline ("call for a great service" on PHN-076) all match "call now" or "call us".
    - Fix: "The instruction must be a sentence in visible page body text, not a button, menu label or meta tag."

12. **Reject reasons are missing.**
    - Out of area: PHN-035 is in Garretson, SD.
    - Wrong trade: PHN-013 looks like a painter (per search only).
    - Can't confirm the business exists: many rows; see issue 1.
    - Same-name listing networks with different phones: "L O C K Smith" (PHN-020, PHN-059), "Locks 24 by 7" (PHN-032, PHN-060), "24 by 7 Locks" (PHN-030).
    - Fix: add `out_of_area` (state not MA or ZIP outside the target list), `unverifiable`, and "duplicate = same phone OR same normalized name". Let `lead_gen_site` apply to no-website rows whose name is a town or street plus a trade.

13. **Closed businesses can't be caught on no-website rows.**
    - What happened: search summaries said "Closed" for PHN-016, 017 and 023 (MapQuest/YP). The prompt forbids snippets and the directories are blocked, so all three were kept.
    - Fix: "If a search result says the business closed, open that result if its site isn't on the block list. If it confirms, reject `closed`. If you can't open it, write `observed: search result says closed, unconfirmed` in notes and set tier B at most."

14. **The temptation to fabricate is high.**
    - What happened: the search tool's summaries hand out alternate phones: B&G (857) 228-0361 (PHN-007), Ledbetter (617) 327-1550 (PHN-011), A J Carey (781) 819-2399 (PHN-017), Chase & Tolan (617) 926-2522 (PHN-009). They also give owner names: James Richard (PHN-003), Charles Alden (PHN-008), Elliot Daniels (PHN-039). A weaker model will copy these into `phone` or `contact_name`.
    - Fix: restate in Step 1: "Nothing from the search summary goes into any column, including contact_name. Only use the result list to pick a URL to open."

15. **The opener has no category map.**
    - What happened: "[category in plain words]" isn't defined. hvac_service is tagged on "Market Street Plumbing" (PHN-028) and "Akian Plumbing & Drain" (PHN-047). key_and_locksmith comes out as "key and locksmith".
    - Fix: give the mapping table, and say "use the business name's trade if it conflicts with category".

16. **`pages_opened` can be blank on a kept row.**
    - What happened: 44 of 50 kept rows have no page opened.
    - Fix: "A kept row must have at least one URL in pages_opened."

17. **Small issues.**
    - "Stop time" plus "one search per row" gives no budget guidance when the search is useless. Facebook is opened even for rows that already have a website.
    - Hours: "Ignore template hours" is clear, but Sherman (PHN-070) lists "Monday - Friday" ranges, not "Tuesday". Should that range be copied?

## Data-quality problems in the candidate list
- **Ordering:** all 65 no-website rows come first (PHN-001 to 065). Website rows start at PHN-066.
- **Out of area:** PHN-035 (Garretson SD 57030, (605) phone). PHN-057 Lena Cleaning (Roxbury, but a (469) Dallas number). PHN-106 East Coast Chip Keys (Boxborough). PHN-110 has a (725) Nevada number and a domain unrelated to the name.
- **Wrong category or not a target:**
  - PHN-013 Smart Coats (painting, per search).
  - PHN-024 Fraser Engineering (70-employee commercial mechanical contractor).
  - PHN-012 Eagle Rivet (commercial roofer HQ'd in CT, acquired by Roofed Right America in 2025, yet tagged "Independent, single location").
  - PHN-066 Brookline Lock (commercial door hardware supply).
  - PHN-071 Bosch Home Comfort (manufacturer).
  - PHN-078 Ace Service Co (commercial kitchen equipment).
  - PHN-089 Bigelow Oil and Energy (fuel dealer).
  - PHN-111 bathtub refinishing tagged as plumbing.
  - PHN-038 "Commodore Cleaning" sits at 309 Waverley Oaks Rd, the address search shows for Thomas G. Gallagher, Inc.
- **Possibly closed (search summaries only, unconfirmed):** PHN-016, PHN-017, PHN-023.
- **Likely lead-gen or fake map listings:**
  - Sequential (617) 206-26xx numbers with street names: PHN-028, 033, 034.
  - Same pattern: PHN-040 (Leonard St Plumbing).
  - Sequential toll-free numbers: PHN-016 / PHN-026 ((833) 666-7487 / 7489).
  - Town-plus-trade names: PHN-029, 058 ((888) number), 042, 049, 055.
  - Repeated names with different phones: PHN-020/059, PHN-032/060, PHN-030. Beyond row 120 there are more: "prime locksmith", "garage door repair newton ma", "garage door waltham", "garage door boston".
- **Multi-location rows still present:** `location_count` = 2 on PHN-001, 020, 032, 058, 059, 060, 082 and 092, although summary.json says multi_location rows were excluded.
- **Phone mismatches:**
  - Data vs site: PHN-072 (data (617) 435-5823, site (617) 271-8064). PHN-047 (data (857) 250-0876, Akian site (617) 458-8189 / 894-7803). PHN-071 and PHN-078 sites show only 800 numbers. PHN-069's site lists 5 numbers.
  - Data vs search summaries (unconfirmed): PHN-007, 009, 011, 017.
- **Bad `website` values:** PHN-098 is a Yelp signup URL (a blocked domain). PHN-119 is trustthisbiz.com and PHN-112 is onbizmap.com (both directories). PHN-079 is parked. PHN-073 is dead.
- **The "no website" prefill is wrong on some rows:** PHN-047 (akianplumbing.com exists). PHN-015 (alplumbing.website, per search). PHN-036 has a picktime booking page.
- **Formatting:** postcodes are missing their leading zero on PHN-022 (2459), PHN-042 (2140), PHN-049 (2138) and PHN-055 (2139). City is "MED" on PHN-054 and "ARLINGTON" in caps on PHN-044.
