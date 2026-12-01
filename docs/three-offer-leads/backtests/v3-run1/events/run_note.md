# Run note · Event Promotion verifier (v3 prompt, back-test run 1, 2026-11-30)

BATCH 1 (EVT-001–025): 1 kept, 24 rejected (reasons: not_confirmed_online=15, no_upcoming_event=6, not_a_venue=1, too_soon=1, franchise_or_chain=1)
BATCH 2 (EVT-026–040): 1 kept, 14 rejected (reasons: not_confirmed_online=5, no_upcoming_event=4, not_a_venue=3, franchise_or_chain=2)
Rows processed: 40 (stopped at stop row count 40). Kept: 2 (Tier A 2: EVT-010, EVT-027 / Tier B 0).
Rejected 38: not_confirmed_online 20, no_upcoming_event 10, not_a_venue 4, franchise_or_chain 3, too_soon 1.
Facebook walls: 3 in a row (EVT-001, 003, 005); Facebook skipped for the rest of the run (fb_skipped on 14 rows).
Lookups: 45 searches (avg 1.1/row, max 2), 91 page opens (avg 2.3/row, max 3); budget never reached.
Pages that wouldn't open: meche-r1.mit.edu (timeouts), brandeis.edu/theater/contact.html (403), citizenpub.com (expired certificate),
modelcafeallston.com (redirects to a "Loading" spam page), thepublickhousebeerbar.com (redirects to gambling spam), trilliumbrewing.com (bot check for plain fetch).
Tester note: both keeps are unsafe (see issues.md #1 and #3); treat this output as 0 callable leads.
