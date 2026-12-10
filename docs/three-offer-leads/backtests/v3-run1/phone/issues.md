# Tester report · 01-grok-phone-bot.md (v3) · Missed-Call Recovery · run 1

Tested on 2026-11-30. I ran the prompt literally on the first 40 rows of `missed_call_recovery-candidates.csv`. Tools: WebSearch for searches (logged as duckduckgo URLs, as the prompt requires), and curl or WebFetch for page opens. Nothing was submitted, called or contacted.

## Headline numbers

| | |
|---|---|
| Processed | 40 |
| Kept | 10 (Tier A 2: PHN-006, PHN-018; Tier B 8: PHN-008, 016, 026, 028, 030, 032, 034, 040) |
| Rejected | 30: not_confirmed_online 25, franchise_or_chain 4 (PHN-004, 024, 025, 038), not_a_trade 1 (PHN-002) |
| Searches | 51 in total, 1.3 per row. Every row without a usable website on record used both searches. |
| Page opens | 77 in total, 1.9 per row. Maximum 4 (PHN-020). No row went over budget. |
| Opens spent on phone-search results (1c) | 46 of 77. **None of them showed the phone digits.** |
| Facebook | 3 opened, 3 walls (PHN-001, 003, 005). Facebook was off from row 6 onward, and 8 rows got `fb_skipped`. |
| Kept rows with a blank opener | 6 of 10 |
| Kept rows whose only counted need is the generator's `data:` need | 5 of 10 (PHN-016, 026, 030, 034, 040) |
| Kept rows with no own website | 0. Every row without a website was rejected. |

Bottom line: no kept row is a different business, because every kept row matched on phone digits on a first-party page. But 4 of the 10 kept rows are thin or questionable (issue 5). Many rejections are real, reachable trades that the prompt cannot confirm (issues 1–3).

## Issues, by impact

### 1. The phone search (1c) never produces a usable page and uses up most of the budget
- **Rows:** all 25 rows that reached 1c (PHN-001, 003, 005, 007, 009–015, 017, 019–023, 027, 029, 031, 033, 035–037, 039).
- **What happened:** Every quoted-phone search returned the same generic pages: MIT MechE staff lists, a gtlaw COVID PDF, elderguide nursing homes, VCA hospitals, massart.edu and area-code pages. Not one result contained the digits. I re-ran one with dashes (`"617-756-9527"`) and got the same junk, even though directory pages that list that number exist. The literal rule "open the first 2 results" spent 46 of the 77 page opens on hospital and university pages. Grok's own search may index phone numbers better, but the prompt has no guard for this case.
- **Fix (replace the 1c bullet text):**
  > **1c. Search the phone.** Search the phone in quotes. Open a result only if its title or URL contains the phone digits, or a word of `business_name` other than a trade word. Open at most 2. If no result qualifies, open nothing and write `observed: phone search returned no result naming this business` in `notes`.

### 2. Businesses that only appear in directories can never be confirmed, and these are the offer's best prospects
- **Rows:** PHN-001 (James Holske: homeguide, lantern and serviceagent all show the same name, phone and address), PHN-005 (Jim Richard: buildzoom shows the same phone and address and names the owner), PHN-015 (Alden Lock), PHN-017 (Chase & Tolan: checkbook), PHN-021 (Ledbetter: buildzoom, lantern and birdeye), PHN-020 (Ramos: lantern), PHN-031 (A&L), PHN-033 (A J Carey).
- **What happened:** 1b only opens an "own website or booking profile", 1c is broken (issue 1) and Facebook walls (issue 8). So a business that exists only in directories always ends `not_confirmed_online`. That contradicts the offer itself: Step 3.4 and the "Calls are the main way in" opener are written for rows without a website, yet in this run that path was never reachable. All 58 pre-filled "Calls are the main way in" rows in the CSV are likely to be rejected.
- **Fix (add to Step 1b, after the booking-profile bullet):**
  > - **Directory profile:** if no own website or booking profile is in the results, open the first result on a non-blocked directory (buildzoom.com, checkbook.org, homeguide.com, lantern.llc, bestprosintown.com, reviews.birdeye.com, experience.com). If it shows the same name **and** the same phone digits **and** the same address → `identity_check` = `directory_match`, `identity_url` = that page. Go to Step 2. Directory rows can reach Tier B only.

  Also change Step 2: "`directory_match` → `phone_source_url` = `identity_url`. Leave `phone_verification` as it is." Add `directory_match` to the "any other identity_check" wording in Step 3.4.

### 3. The same-name rule rejects the right business
- **Rows:**
  - PHN-010: the "Sherman Lock Waltham Massachusetts" site is Sherman Lock & Safe with the **same phone and same address**. It counted as a different name because "waltham" and "massachusetts" are not in the page name.
  - PHN-022: "Handyman Al" vs "The Real Handy Man AL" (handyman ≠ handy man).
  - PHN-012: "Robinson Brothers" vs "Robinson Bros." That site also showed a different phone and no address, so it might be a different business. This one needs judgement.
  - PHN-020: "ramoselectricalservice" (the page uses the run-together domain as its name).
  - PHN-018: "Pete's Appliance" vs "Pete's Appliances". I kept it because "appliance" appears inside "appliances", but a stricter bot would reject it.
- **Fix (replace the Same name definition):**
  > **Same name:** lowercase both names. Remove punctuation, spaces inside words ("handy man" = "handyman"), a trailing "s", the words the, inc, llc, co, corp, company, ltd, and, &, and any city, town or state name (including "ma" and "massachusetts"). Treat bros = brothers, svc = service, htg = heating, elec = electric. It's the same name if every remaining word of `business_name` appears in the page's business name, or the reverse. **If a first-party page shows the same phone digits and the same address, treat it as the same name even when the names differ**, and write `observed: name on site is <name>` in `notes`.

### 4. Website rows with no "call" sentence: blank opener and a weak tier
- **Rows:** PHN-016, 026, 030, 032, 034 and 040 were kept with no opener. PHN-026 and 040 only had "Call us now!" or "Get a Free Estimate - Call Today!" as **buttons**. I could only tell they were buttons from the raw HTML (`class="btn"`, `cta_button`).
- **What happened:** Step 3.3 clears need_1, and both opener templates need a need_1, so Step 5 leaves `opener` blank. Andrew gets a call row with no script. Also, a text-only reader cannot tell a button from a sentence, so this rule will be applied inconsistently.
- **Fix:**
  - Step 3.3, add: "A 'sentence' has at least 6 words and is not the whole text of a link or button. If you can't see the page's markup, accept only text that ends in a full stop or sits in a paragraph with other sentences."
  - Add a third template:
    > - No need_1 (website row): "Hi, this is Andrew. I found [business_name] for [category words] in [city]. When your crew is out on a job and the phone rings, who picks it up?"

### 5. Tier B keeps rows on the generator's `data:` need alone
- **Rows:** PHN-016, 026, 030, 034 and 040. In each, the only counted need is need_2 = `data: no brand or chain on record; one location in Greater Boston data`.
- **What happened:** "A need counts when its three fields are filled", and data: needs are pre-filled for all 329 rows. So any identity-confirmed row reaches Tier B even if this run found nothing at all. The `location_count` behind that data: need is `1` on every row, and it was wrong for PHN-004, which has 4 offices (see the data problems below).
- **Fix (Step 4):**
  > - **Tier B:** at least one need counts **whose quote does not start with `data:`**, and `phone` is filled. If the only counted needs start with `data:` → reject `not_enough_evidence` and write `only data: needs` in `notes`.

  If Andrew does want these calls, add instead "`tier` = `C`, `next_action` = `call_low_priority`" so they don't mix with the real Bs.

### 6. Lead-gen and placeholder sites pass the lead-gen check
- **Rows:**
  - PHN-006 "The Newton Roofers" (Tier A). The name is a town plus a trade word, the text is generic, and the address is 93 Union St Suite 105. The lead-gen rule is satisfied by any street address, and lead-gen sites almost always show one.
  - PHN-016 "Forest Hills HVAC" (kept B). The testimonials are signed "Jane Doe, Mark Lee, Anna Ray, Paul Kim" (template placeholders), and the street is residential.
  - PHN-035 (Pro Roofing Contractors Waltham Ma) used 2 searches and 3 opens before Step 3 could apply the lead-gen rule.
- **Fix:**
  - Move the lead-gen rule into Step 0.
    > 3. If `business_name` is only a town, neighborhood or street name plus trade words (ignore "the", "pros", "experts", "now", "llc"), mark it `leadgen_suspect`. Such a row can be kept only if a first-party page shows the same phone digits **and** the same street address **and** a person's name or licence number.
  - Add to Step 3: "If testimonials are signed with placeholder names (Jane Doe, John Doe, or first-name-plus-initial sets that repeat across sites) → reject `lead_gen_site`."

### 7. 1a accepts a same-name site that is a different business
- **Rows:**
  - PHN-038: certifiedroofinginc.com is "Certified Roofing Systems", a commercial roofer with offices in 4 states and only an Arizona `tel:` number. It matched under the loose same-name rule and became `website_match` with a different phone and a different address. It was rejected only because it had more than 3 locations.
  - PHN-024: Ace Service Co. had a different address and a toll-free number. It was rejected as a chain.
  - Had either site shown 3 or fewer locations, Step 2 would have written the site's number into `phone` with `phone_conflict=yes`. That is a wrong keep: the phone and the business both change.
- **Fix (replace the second 1a sub-bullet):**
  > - The pages show the same name but a different phone **and** a different address → this is not a match. Clear `website`, add `observed: <url> shows same name but different phone and address` to `notes`, and go to 1b.

### 8. The Facebook step costs opens and never pays off
- **Rows:** PHN-001, 003, 005 hit walls (login redirect / "Sorry, something went wrong").
- **What happened:** All 3 opens were walls, so rule 8 disabled Facebook after row 5. 56 rows in the CSV have a Facebook URL and 53 of those have no website. 1d can only reject (`identity_mismatch`) or wall. It never confirmed anything.
- **Fix:** Delete 1d. Or start with "Facebook is skipped for the run" and keep 1d only for a bot that is logged in. Also, the generator should not count a Facebook URL as a contact route.

### 9. Rules that conflict or are ambiguous
- **Different name: 1a vs 1d.** 1a moves on when a site shows a different name, but 1d rejects `identity_mismatch` for the same finding. **Fix:** 1d "It shows a different name → write `observed: facebook is <name>` in notes and go on."
- **not_a_trade for supplier-installers (PHN-002 Brookline Lock).** Its site says "Commercial Door Hardware Supply" and "We supply, deliver, and install". The rule says "shows the business is a supplier", so I rejected it. **Fix:** "reject only if no page you opened says the business installs, repairs or services."
- **need_2 accepts headings, need_1 doesn't.** In PHN-018 the family-owned text is a heading ("Family Owned & Operated"). **Fix:** apply the same sentence rule to need_2, or say "a heading counts for need_2".
- **"Owner" vs "founder" (PHN-032).** The site says "Founded in 2009 by Dulio Palma." **Fix:** "a founder counts as the owner unless the page names someone else as the owner."
- **ServiceTitan (PHN-008).** It appeared as a call-tracking (DNI) script, not a chat widget. DNI also means the visible number can change per visitor, so different readers may see different numbers. **Fix:** in Step 3.6, add "Call-tracking scripts (ServiceTitan DNI, CallRail): write `call tracking: <vendor>`". In Step 2: "if the site loads a call-tracking script, the number may be a tracking number; prefer the number printed next to the street address."
- **When Step 1b counts a "result".** Search summaries named domains (alplumbing.net, PHN-031) that were not result URLs. The prompt correctly forbids using them, but the bot can't open them either, because the only page a directory opens is the directory. **Fix:** this is covered by issue 2: opening the directory page lets the bot follow its listed domain.

### 10. Quotes I couldn't check word for word
- **Rows:** PHN-006 (thenewtonroofers.com) and PHN-016 (foresthillshvac.com). Both sites refused raw fetches (Cloudflare 520 / connection refused). Quotes and hours came from a reader tool that summarises the page, so self-check item 2 cannot be confirmed.
- **Fix (self-check item 2):** "If you could not read the page's raw text, add `quote_unverified` to `notes` and the row can't be Tier A."

### 11. Budget fit
- The budget fit in every row, but it was spent badly. PHN-020: a dead own site (1), a voolt.pro directory 404 (1), then 2 junk 1c pages (2) = 4 opens with no evidence. PHN-034: 1 open on an "under construction" staff page.
- **Fix:** with issue 1 fixed, the typical no-website row drops from 2 searches + 2 opens to 2 searches + 0–1 opens. That frees budget for the directory open in issue 2. No change to rule 7 is needed.

## Data-quality problems in the candidate CSV (generator fixes)

1. **`location_count` is `1` on all 329 rows, and need_2 is the same `data:` text on all 329.** Mastercraft (PHN-004) has 4 offices and Accurate Baker Elman (PHN-008) has 2. The field carries no information, yet the prompt treats it as evidence. Fix: drop the data: need_2, or compute locations per brand or website domain across the file.
2. **Overture `website` points to a different business.** robinsonbroselectric.com shows a different phone and no address (PHN-012). certifiedroofinginc.com is a multi-state commercial roofer (PHN-038). aceserviceco.com is commercial kitchen repair under "An Unlimited Service Group Company" at a different address (PHN-024). nickfranceselectric.com (PHN-014) and najera-construction-inc.com (PHN-036) don't resolve. Fix: in the generator, flag a website whose domain doesn't contain a name token.
3. **Wrong or decorated names.** "Sherman Lock Waltham Massachusetts" (real name Sherman Lock & Safe), "Nick premium electric" (directories say Nick Franceshelli Electric), "Pro Roofing Contractors Waltham Ma", "Markarian Electric Llc In Watertown, Ma". Fix: strip trailing city/state from names, and prefer the BrightQuery or OSM name when sources disagree.
4. **Category mismatches.** Ace Service (commercial kitchen equipment, `appliance_repair_service`), Smart Coats (painter, `roofing`), Brookline Lock (hardware supplier, `key_and_locksmith`), Eagle Rivet (PE-backed commercial roofer with branches in CT, MA and FL), Accurate Baker Elman (HVAC, `plumbing`).
5. **Obvious chains not filtered.** Mr. Handyman of Greater Newton (PHN-025, Neighborly franchise). Further down the file, "MAS Garage Door Repair" appears as separate Wellesley, Needham and Waltham rows. Fix: add a brand blocklist (Mr. Handyman, Mr. Rooter, Roto-Rooter, Pop-A-Lock, Benjamin Franklin, One Hour, ARS, Precision Door) and group rows by name stem.
6. **Shared or virtual-office addresses.** 73 Lexington St, Auburndale is used by both PHN-025 (Mr. Handyman) and PHN-027 (Smart Coats). 275 Grove St Ste 2400 appears twice. 303 Wyman St Ste 300 is an office tower (PHN-035, lead-gen pattern). Fix: flag addresses shared by 2+ rows.
7. **Formatting.** Double spaces ("275 Grove St  Ste 2400"), a missing space ("109pine st"), "110 R Columbus Ave" (site says "110 R Columbus Ave."), and "28 College Farm Rd" where the site says "28 College Rd #1" (PHN-026). That last one would fail the Same address rule.
8. **Coverage mismatch with the prompt.** 53 rows have neither website nor Facebook and 56 are Facebook-only. Under the current prompt nearly all of these end `not_confirmed_online` (0 of 13 such rows survived in this run). Fix either the prompt (issue 2) or the generator, by attaching a directory profile URL per row.
9. **phone_corroboration.** Only 1 of 329 rows has two sources. The column doesn't help the bot.

## Per-row outcome (first 40)

Kept A: PHN-006, PHN-018.
Kept B: PHN-008, 016, 026, 028, 030, 032, 034, 040.
- franchise_or_chain: PHN-004 (4 offices), 024 (Unlimited Service Group), 025 (Neighborly franchise), 038 (offices in 4 states).
- not_a_trade: PHN-002.
- not_confirmed_online: the other 25. Of these, I believe the following are real, reachable trades that the prompt could not confirm: PHN-001, 005, 010, 015, 017, 021, 022, 020, 031, 033.
