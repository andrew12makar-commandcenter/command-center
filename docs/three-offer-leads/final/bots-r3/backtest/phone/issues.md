# Backtest: missed_call_recovery slice 01, rows 1-10 (PHN-591 to PHN-602)

Run as a literal bot following `missed_call_recovery-slice-01-prompt.md`, first message `Start`, stopped after 10 rows.
Tools: WebSearch (one per row where Step 1b applied) and plain HTTP page fetches (curl, HTML stripped to text, `tel:` and `"telephone"` read from source). No JavaScript rendering. Nobody was contacted.

## Timing

- Start (before row 1): Mon Nov 30 22:13:55 EST 2026
- End (after row 10): Mon Nov 30 22:18:29 EST 2026
- Total 4 min 34 s for 10 rows = **0.46 min per row** (about 27 s).

| Row | Min | Outcome |
|---|---|---|
| PHN-591 | 0.6 | kept B |
| PHN-592 | 0.4 | rejected not_confirmed_online |
| PHN-594 | 0.6 | kept A |
| PHN-595 | 0.45 | kept B |
| PHN-596 | 0.3 | kept B |
| PHN-597 | 0.4 | kept B |
| PHN-598 | 0.8 | kept B |
| PHN-600 | 0.3 | rejected lead_gen_site |
| PHN-601 | 0.25 | rejected not_confirmed_online |
| PHN-602 | 0.4 | rejected not_confirmed_online |

Timestamps are from `date`. Per-row times are the gaps between `date` calls and do not include the model's thinking time between tool calls.

## Counts

- Kept: 6 (A = 1, B = 5)
- Rejected: 4 (not_confirmed_online 3, lead_gen_site 1)
- Pages that would not open or render: aqroofgreatboston.com (301 to dynamicrooftech.com), brightappliancerepair.com (404 "Site not found"), joeperryplumbing.com (NXDOMAIN), concordheatingandac.com (hijacked: Indonesian slot-gambling page), raprec.com Boston page (404), newageelectrical.com (JS-only shell, under 50 words), lantern.llc listing (404), naicslist.com (Cloudflare 403).

## Kept rows: right business, callable number?

- **PHN-591 The Lynch Company, Inc. (B).** Low risk. Its own site (thelynchcompany.com) shows the name and 781-237-2665, and its contact page shows 360 Washington St, Wellesley. That is the row's number and street. It reaches Tier B only through the "one address" observed need. There is no sentence asking people to call.
- **PHN-594 Christie Cooling and Heating (A).** Low risk. Its own site shows (978) 881-4242 in the header, a `tel:` link and the JSON. The founder, Taylor Christie, is named on /about-us. The row's street has no number ("Concord Rd"); the site says 56 Concord Road. The site also lists "Text:(978) 881-2424", so the row is marked answering_already_covered.
- **PHN-595 Bright Appliance (B).** Medium risk. The only identity source is a Checkbook listing with the same name, phone and address. The website on record returns 404 "Site not found", and nothing I opened shows recent activity, so the business may be closed. The opener says "with just a phone number", but the business had a website that is now down.
- **PHN-596 Patriot Lock (B).** Low to medium risk. Its own site shows Tel 978.263.0660 and 60 Great Road, Acton. The name in the header is "Patriot Locksmith", and the body text says "Patriot Lock". The site footer reads ©2012–2021, so it may not be kept up. It also lists a toll-free 800.955.5625 number.
- **PHN-597 Joseph G Perry Plumbing & Heating (B).** HIGH risk. The only identity source is a Checkbook listing with the same name, 978-263-5595 and 29 Homestead St. The website on record no longer exists (NXDOMAIN). The search summary said MapQuest shows it "Closed" and BuildZoom shows "No active license on file". Rule 3 bars using search-summary facts and MapQuest is a blocked site, so the rules forced a keep. This is a likely wrong keep.
- **PHN-598 Patriot Electrical Contracting & Service Corporation (B).** HIGH risk, and the opener is false. The website on record now says "Patriot Electric is now JP Electric and Son". It still shows 978-369-1324, so the number should reach the renamed company. The row was kept through a LeadStal directory listing, a lead-selling directory. Need 1 automatically claims "no own website", and the opener says "with just a phone number". Both are false, because the company has a live website under its new name. Andrew would also open with the old name.

## Rules that were ambiguous, contradictory, wasteful or forced a guess (with replacement wording)

1. **Dead website plus directory listing becomes an automatic keep** (595, 597, 598). Step 3.4 gives every non-website identity a "confirmed" need, so any directory_match becomes Tier B, even when the business's own site is dead, hijacked or renamed. Replace Step 3.4's opening with: "**Need 1, no own website** — only if `website` was blank in the input file. If Step 1a cleared a website on record (dead, parked, redirected, renamed or hijacked), leave need_1 blank and write `website_on_record_dead` in `notes`."
2. **No rule for a rename** (598). Add to 1a: "The site says the business is 'now', 'now part of', 'acquired by', 'merged with' or 'rebranded as' another name → reject `closed` and write `observed: <url> says '<exact words>'` in `notes`."
3. **Opener template 1 can be false.** "with just a phone number" is a factual claim. Replace its condition with: "`need_1` = `Calls are the main way in` **and** the input `website` was blank." Use template 3 otherwise.
4. **Closed signals found only in search summaries are lost** (597). WebSearch returns a written summary that pulls in blocked sites (MapQuest "Closed", BBB). Add to rule 3: "If a search summary says this business is closed or unlicensed, you may not reject on that alone. Open one non-blocked page dated within the last 24 months that shows the business active (a review, post or license record). If none is found within budget, reject `not_enough_evidence` and write `summary_says_closed` in `notes`."
5. **No freshness test** (595, 596, 597). Add to Step 4: "Tier B also needs the identity page or another opened page to show a date in 2025 or 2026 (a review, copyright year, post or license expiry). Otherwise reject `not_enough_evidence` and write `no_recent_activity` in `notes`."
6. **The 20-word quote limit conflicts with "a sentence"** (594). The only call sentence was 22 words long. Replace rule 4's first clause with: "Quotes are copied word for word. If the sentence is longer than 20 words, copy its first 20 words exactly and end with `…`."
7. **The existing-tools list is too literal** (591, 594). "24/7 Emergency Service", "Call … x2" and "call for 24/7 emergency service and speak with a local team member" don't match the listed phrases, so I did not flag them. Replace the 3.6 trigger with: "… or any text saying calls are answered 24/7 or after hours (for example '24/7 emergency service', 'after hours calls', 'speak with a team member 24/7', an emergency extension such as 'x2')."
8. **"Same name" misses common forms.** Lock vs Locksmith (596), Electric vs Electrical (598), and "corporation"/"services" are not in the remove list ("corp" is). Add: "remove also corporation, incorporated, services, service; count two words as the same when one is the start of the other (lock/locksmith, electric/electrical)."
9. **The lead-gen name rule rejects real companies under the wrong label** (600). Concord Heating & Air Conditioning Inc is an established firm; the search summary showed BBB management and a 2004 start date. Its website domain has been hijacked, so a first-party page is impossible and the rule forces `lead_gen_site`. It is also unclear whether "a town" means the row's city ("Concord" is not the row's city, Acton). Replace with: "If `business_name` is only the name of any Massachusetts town or Boston neighborhood plus trade words … reject it `not_confirmed_online` and write `leadgen_suspect` in `notes`." Keep `lead_gen_site` for the Step 3.1 evidence only.
10. **Search URL encoding breaks on `&`** (597, 598). `+` for spaces leaves `&` raw, which ends the DDG query. Replace with: "spaces as `+`, `&` as `%26`, quote marks kept as `\"`." Also state "record it as a DuckDuckGo URL whichever search tool you used".
11. **A street with no number** (594 "Concord Rd") can never be the "same address". Add: "If `street` has no number, an address can't match; use phone digits only."
12. **The toll-free rule is unclear when the site shows both numbers** (596: local Tel plus "Toll-Free: 800…"). Add: "If the site shows the row's number and also a toll-free number, keep `phone` and write `site also shows toll-free <number>` in `notes`; this is not a chain sign by itself."
13. **`phone_verification` stays `dataset_only` after a directory match**, although the phone was seen on an opened page. Replace with: "`directory_match` → `phone_verification` = `directory_page`."
14. **A need confirmed by absence.** An `observed: … lists one address` need counts as "confirmed", so a site with no call sentence still reaches Tier B (591, 596). This may be intended, but say so: "An `observed:` need counts as confirmed."
15. **Wasted budget**: the order of preference made me open dead directory pages (lantern.llc 404, naicslist 403) and a Google Business page that belonged to a Nova Scotia company (602, (902) number). Add "skip naicslist.com, leadstal.com and business.google.com" or else list leadstal.com as an allowed directory explicitly. LeadStal sells leads; I treated it as a directory because it lists businesses.
16. **Without a browser, JS-only pages count as "did not render"** (602), so a live site could be missed. State whether the bot must use a rendering browser, or that a plain fetch is acceptable.

## Output format

Easy to follow. Kept CSV with the header, quoted fields, a `lead_id,reject_reason` block, the BATCH line and the closing line all mapped one to one. Two small gaps:
- The batch size is fixed at 25, with no instruction for a partial test stop. I used `BATCH 1` for 10 rows.
- The kept-rows block has 52 columns, so it is hard to review by eye in chat. A short readable list after the CSV (`lead_id · tier · identity_check · phone · one-line risk`) would help Andrew check the batch before calling.
