# Run note · Missed-Call Recovery verifier (v3 back-test, run 1)

- Rows processed: 40 (PHN-001 to PHN-040). Stopped at the stop row count. No suppression list or stop time.
- Kept: 10 (Tier A 2: PHN-006, PHN-018 · Tier B 8: PHN-008, 016, 026, 028, 030, 032, 034, 040).
- Rejected: 30 (not_confirmed_online=25, franchise_or_chain=4, not_a_trade=1).
- Facebook walls: 3 of 3 opened (PHN-001, 003, 005). Facebook skipped from PHN-006 on (fb_skipped on 8 rows).
- Lookups: 51 searches, 77 page opens (avg 1.3 searches and 1.9 opens per row). No row went over budget.
- Pages that would not open: nickfranceselectric.com and najera-construction-inc.com (DNS), proroofingcontractor.netlify.app (503), meche-r1.mit.edu (all), lawyers.justia.com and investor.tjx.com (403), childrenshospital.org/node/158470 and voolt.pro (404). thenewtonroofers.com and foresthillshvac.com refused raw fetch but loaded in the reader.
- Self-check (after rows 25 and 40): all cited URLs are in pages_opened, protected columns are unchanged, and every kept row has identity_check and identity_url.
- 6 of 10 kept rows have a blank opener because no template fits a website row without a call sentence.
