# Phone bot prompt: pilot back-test issues

Pilot: Wave 1 (Greater Boston) only, suppression list "none", run 2026-11-30 by Claude acting as the bot.
Output: 8 lead rows (3 Tier A, 5 Tier B) in `phone_leads.csv`, 4 rows in `phone_rejects.csv`.
Every phone and quote was checked by script against the saved page text: all phones and all 14 quotes matched exactly. The hours column matched only where the site's own wording was copied (see issue 6).

## Issues, most important first

### 1. Lead-generation "exact-match domain" sites pass every rule (PHN-008)
What happened: woburngaragedoorrepair.com has a call button, says "Family-owned and managed", and shows a local number. It has no address, owner, license or hours, and the copyright is 2015. It looks like a rank-and-rent site that forwards calls to whoever buys them. Under the prompt's rules it scores 7 and is Tier B. Tier A only fails because no hours are given.
Fix: add to Reject: "Site shows no street address, no owner or staff name and no license number, and its name is just '<Town> <Trade> Repair'. Likely a lead-generation site. Reject with reason `lead_gen_site`."

### 2. "Family owned" is treated as proof the business is small (PHN-007, PHN-002)
What happened: Landry Mechanical has 4+ offices, is a Nexstar member, and books through ServiceTitan. Because the page says "our family-owned company", it passes Need B. AE Carter is a 70-year, three-generation firm with an unknown number of staff. Need B is meant to mean "the owner probably answers the phone", and these phrases don't show that.
Fix: "Need B fails if the site lists more than one office or location, mentions a franchise or network membership (Nexstar, etc.), or says it has more than 10 technicians, even if it says 'family owned'."

### 3. Tier and score disagree (PHN-004, -005, -006, -007)
What happened: four rows score 7 or 8 but are Tier B, because Tier A also requires Tuesday hours (and Need B). A reader sorting by score will think they are Tier A.
Fix: "Tier is decided by the gates first, then the score. A row that misses any Tier A gate is Tier B whatever its score. Sort by tier, then score." Or remove the hours point from the score, since it's already a gate.

### 4. Template or placeholder hours count as "confirmed" (PHN-003)
What happened: S.D.H. is a Hibu template site showing "Mon - Sun 12:00 am - 11:59 pm" next to unfilled "Keyword in City, ST" text. Read literally, that confirms Tuesday hours and the row reaches Tier A (score 8).
Fix: "Hours of 12:00 am–11:59 pm, 00:00–23:59, or hours shown on a page with obvious template placeholder text, do not count as confirmed unless the site also says 24/7."

### 5. Need A is too loose: a slogan or a bare tap-to-call number (PHN-004, PHN-006)
What happened: Homestead's only "call" wording is the slogan "One Call Does It All." next to a phone number. E/R's is "CALL TODAY 617-201-1622". The prompt counts a "Call now button in the header", so nearly every trade site passes Need A, and the gate filters almost nothing.
Fix: "Need A needs either (a) a sentence telling customers to call to book, schedule, get an estimate or get emergency service, or (b) a call button that is the main way to book. Record which one in `need_1`. A phone number on its own, or a slogan, is not enough."

### 6. Hours format conflicts with "copy exactly" (PHN-001, -002, -006)
What happened: the example row normalizes hours ("Tue 7:00-17:00"), but rule 2 says every value must come from the page. The site said "Mon–Sat: 7:00 AM – 7:00 PM". Normalizing breaks digit-for-digit checking. A weaker model may also copy the example's "Tue 7:00-17:00" as a default.
Fix: add a `tue_hours_quote` column with the page's exact text, and keep `tue_hours_local` as the normalized `HH:MM-HH:MM`. Say: "If the page gives a range like Mon–Fri, write the normalized Tuesday hours and quote the range."

### 7. City, street and wave are unclear when the site gives only a service area (PHN-001, PHN-003)
What happened: MazElectric gives no town ("Greater Boston, MA"). S.D.H. says "Newton, MA Area" and mentions Waltham, with no address. The prompt doesn't say whether "city" means where the business is based or a town it serves, or whether a Wave 1 business must be located in one of the 15 towns or just serve them. Landry is based in Framingham (a Wave 1 town), but the page found was its Dedham service page.
Fix: "`city` = the town where the site says the business is based. If no base town is shown, write UNKNOWN and put the served towns in `service_area`. A Wave 1 lead must be based in, or list in its service area, at least one Wave 1 town."

### 8. One business, many first-party numbers (PHN-007)
What happened: one Landry page shows four office numbers plus a different number in the body copy (508-812-9458), which is probably call tracking. Rule 3 only covers first-party vs. Google/Yelp conflicts.
Fix: "If the business's own site shows several numbers, use the number for the office nearest the target town. List the others in `notes` and set `phone_conflict` to `yes`. If the business has more than two offices, it fails Need B."

### 9. The prompt's example search queries mostly return directories
What happened: the three prompt-style queries (`"plumber" Watertown MA "call us"`, `"family owned" electrician Quincy MA`, `"licensed master plumber" Framingham`) returned almost only Angi, HomeAdvisor, Thumbtack, Yelp, YellowPages, BuildZoom, Expertise and BBB pages, plus national chains (Roto-Rooter, Bluefrog). None produced a usable first-party lead directly. The same intent with directories excluded produced all 8 leads in 4 searches. A weaker model fed directory pages will be tempted to copy directory phones and "family owned" blurbs as if they were first-party.
Fix: "Add `-site:angi.com -site:homeadvisor.com -site:yelp.com -site:thumbtack.com -site:yellowpages.com -site:bbb.org -site:expertise.com -site:buildzoom.com` (or the tool's blocked-domains option) to every search. Directory pages are only for finding names; never take phone, hours or quotes from them."

### 10. No place to log businesses that were skipped but not rejected (Caswell)
What happened: Caswell Plumbing's site timed out. Rule 8 says "write UNKNOWN and move on", but there's no row to write UNKNOWN in, and "site won't load" isn't a reject reason. I logged it in rejects as "Not evaluated", which mixes skipped and rejected businesses.
Fix: add the reject reason `not_evaluated_blocked` (with the URL) so Andrew or a second pass can retry.

### 11. A business with no website can never be verified (Conklin Electric)
What happened: search snippets show Conklin Electric is real and family-owned. But it has no website found, Yelp, Angi and BBB returned 403, and Google Maps returned an empty shell, so the phone can't be verified. "No phone anywhere" isn't true either.
Fix: add the reject reason `phone_unverifiable` and say: "Never use a phone number that appears only in a search-engine snippet or summary."

### 12. Search and fetch summaries are not page text
What happened: WebSearch returned summaries with quote-like sentences, and WebFetch runs a small model over the page and returns paraphrases or summaries. Twice the fetch summary said it "can't confirm the full URL" or merged facts across businesses (for example the Winters/Winter Co search summary). A bot that copies from these summaries will produce quotes that aren't on the page. I only passed rows after checking raw HTML with curl and grep.
Fix: "A quote counts only if you copied it from the page's own text, not from a search result snippet or a tool's summary of the page. If your fetch tool summarizes, ask it to return the exact sentence, and re-fetch if it paraphrases."

### 13. `lead_id` order and sort order conflict
What happened: IDs go "in order" (the order found), but the deliverable is sorted Tier A first, then by score. Either the IDs end up out of sequence or they get reassigned after sorting, which breaks references made during the run.
Fix: "Assign `lead_id` after the final sort" or "Keep IDs in the order found; sorting may put them out of sequence."

### 14. Smaller ambiguities
- Contact names known only from reviews ("Eddie" at E/R Electric): say these must not be used as `contact_name`.
- "Emergency service advertised": does "Whether you have a serious plumbing emergency…" (Fremault) count? I said no. Define it as "the site offers emergency or same-day service".
- Outbound job texts ("A text when we're on the way", MazElectric) aren't a "Text us" button. Say whether they count as a lowering signal (I said no).
- "Online self-booking for all services": "Request Service Online" forms (AE Carter) aren't self-booking, but ServiceTitan "Book Online in Minutes" (Landry) is. Name the difference.
- `hours_source_url` when hours are UNKNOWN: blank or the page checked? Say which.
- `contact_role` when the site names leaders without a title (AE Carter "led by Gary and Andrew Carter"): allow "Leader (no title given)".
- The opener needs `[town]`, but a business with no base town (MazElectric) has none. Allow "Greater Boston" or the first served town.

## Blocked or unhelpful sources (this run)
| Source | Result |
|---|---|
| Yelp (search and biz pages) | HTTP 403 (both curl and WebFetch) |
| Google Maps search | 200, but a JS shell with no business data |
| Angi / angi.com | 403 |
| BBB category page | 403 to curl; WebFetch loaded but the business wasn't listed |
| YellowPages | 403 |
| mass.gov license "how-to" page | 403; the eLicensing lookup page itself loads (200) but needs form interaction, not used |
| caswellhomeservices.com | timed out (60 s) |
| bluefrogplumbing.com Watertown page | 404 |

The prompt's second-choice phone sources (Google Business listing, Yelp) and its suggested license lookup are effectively unavailable to a fetch-based bot. First-party sites are the only workable source.

## Throughput and yield
- Wall clock for the whole pilot was about 6 minutes for 12 businesses examined (8 leads, 4 rejects), roughly 30 s per business. I fetched raw HTML and grepped it, which a browse-and-read bot won't do; expect 3–6 minutes per row for Grok.
- Searches: 11 in total. 4 of 11 (36%) produced at least one usable first-party lead. The 3 prompt-style queries produced 0 usable leads directly (directories and chains only). The 4 queries with directories excluded produced all 8 leads.
- Of 12 businesses examined, 8 became lead rows (67%). Of those, I'd call 4 genuinely good for Andrew (MazElectric, AE Carter, Fremault, Homestead). Woburn GDR (lead-gen), Landry (multi-office) and S.D.H. (template site) pass only because of the loopholes above, and E/R has no Need B.
- Extrapolation: 60 Wave 1 rows at this yield needs about 90 businesses and 40–80 searches. That fits overnight, but the "25 searches in a row with nothing new" stop rule will rarely trigger, because directories always return "new" names.

## Is the Tier A bar reachable from public pages?
Yes, but only just. 3 of 8 rows reached Tier A. The binding constraint is Tuesday hours: 4 of 8 sites list no usable hours ("By Appointment Only", none, or "Open every day" without times). One of the three Tier A rows (S.D.H.) relies on template hours and should probably be Tier B (issue 4). With fixes 2 and 4, expect roughly 20–30% Tier A. If Andrew wants more Tier A, accept "Mon–Fri" ranges (already allowed) and consider dropping the hours gate for businesses that advertise emergency service.
