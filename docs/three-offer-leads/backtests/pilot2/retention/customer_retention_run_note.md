# Customer Retention run note · 2026-11-30 (back-test, literal run)

- Rows processed: 50 (RET-001 to RET-050, part-1). Stopped at 50 kept.
- Kept: 50 (Tier A 14, Tier B 36). Rejected: 0.
- Lookups: 50 web searches + 47 Facebook opens = 97 (1.94 per row). No row had a website, and no search found a business's own site, so every row stayed a no-website row.
- Facebook: RET-001 to RET-030 loaded the page title only (no phone, no login form). RET-031 to RET-050 showed a login wall each time (20 of 20).
- No phone was confirmed on a first-party page. phone_verification unchanged on every row (14 two_sources, 36 dataset_only).
- Unusual: FB titles differ from the business name on RET-021 ("AA Spa") and RET-022 ("Waltham Car Wash Inc"). Search results showed Booksy/heygoldie booking pages for RET-005, 017, 020, 048, 049. That contradicts the prefilled need_2 "no online booking", but the rules don't let me use it.
- Every kept row's need evidence is the prefilled Overture data, not anything opened in this run. Treat Tier A/B here as untested.
