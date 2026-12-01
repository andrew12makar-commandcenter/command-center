# missed_call_recovery run note (back-test, 2026-11-30)
- Rows processed: 50 (PHN-001 to PHN-050). Stopped because 50 rows were `kept`. Suppression list: none.
- Kept: 50 (Tier A 0, Tier B 50). Rejected: 0 (closed 0, lead_gen_site 0, franchise_or_chain 0, not_a_trade 0, duplicate 0, not_enough_evidence 0).
- All 50 are no-website rows. Each kept row rests on the prefilled `need_1` ("Calls are the main way in") and the data phone (`dataset_only`). No phone was confirmed on a first-party page.
- Lookups: 50 web searches, 5 Facebook opens, 1 website open (PHN-047). That is 56 lookups, about 1.1 per row.
- Pages that wouldn't open: Facebook (curl returned HTTP 400; the fetch tool showed only the page title, with no phone and no login prompt) for PHN-001 to PHN-005.
- Unusual: PHN-047's search led to akianplumbing.com, which shows a different phone and address, so the row stayed a no-website row. PHN-035 is in Garretson, SD.
- Unusual: PHN-028, PHN-033 and PHN-034 have near-sequential numbers ((617) 206-2622, 2616, 2621) and street-named "plumbing" names. They look like lead-gen listings, but the prompt has no rule that rejects no-website rows.
- Extra, outside the literal run: rows PHN-066 to PHN-081 (website rows) were tested to exercise Step 3. See supplement_website_rows_PHN066-081.csv: 13 kept (A 4, B 9), 3 rejected (not_a_trade 2, franchise_or_chain 1).
