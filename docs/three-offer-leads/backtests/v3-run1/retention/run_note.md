# Run note · Customer Retention verifier (v3) · 2026-11-30

- Rows processed: 40 (RET-001 to RET-040), stopped at the stop row count. Suppression list: none.
- Kept: 16 (Tier A 0 / Tier B 16): RET-002, 004, 008, 010, 012, 014, 016, 018, 020, 022, 032, 033, 034, 036, 037, 040.
- Rejected: 24, all `not_confirmed_online`.
- Price path on kept rows: 500_existing_tool 11, 750_from_scratch 4, blank 1 (RET-004, Book now popup with no link).
- RET-022 is closed Tuesday: next_action `call_wed`, best_call_window_et `skip_tue`.
- Facebook: 3 walls in a row (RET-001, 003, 005); Facebook skipped from RET-006 on (fb_skipped).
- Pages that would not open: queennailwaltham.com and wishsalonandspa.com (domain does not resolve), dreamsbeauty.com (parked), mariashairfashion.com (frame, 403), locality.com x2 (403).
- Self-check after 25 rows: 6 booking_url values were not in pages_opened; fixed by opening them. Rows 26-40 had no self-check (run stopped before 50).
- Budget: 52 searches and 84 page opens over 40 rows; no row went over 2 searches / 4 opens.
