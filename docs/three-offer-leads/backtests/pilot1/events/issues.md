# Events bot prompt (03-grok-events-bot.md): pilot back-test issues

Pilot run 2026-11-30, Wave 1 (Greater Boston) only. Suppression list: none. 10 real rows: 2 Tier A, 1 Tier B, 7 rejects.
Files: `event_leads.csv`, `event_rejects.csv` (this folder). No one was contacted.

## Issues, most important first

### 1. Need A ("first-party page") contradicts Need B gap "details exist only on a third-party calendar"
- What happened: Porter Belly's Pub (reject row 1). Its own site says only "Mondays | 8pm – 12am: Open Mic Night", no dates. The dated series (to 2027-02-15) exists only on Brighton Main Streets. That's exactly the "no dedicated event page" gap, but the same fact fails Need A, so the best-fit lead type can never pass. I rejected it `year_unconfirmed`; a weaker model would call it Tier A.
- Fix: "Need A may be met by a third-party calendar IF the organizer's own site or Google listing confirms the event exists (for recurring series, the weekday is enough). Record the third-party URL in need_1_url and say in notes which page confirmed the organizer."

### 2. Organizer vs. venue is undefined when a promoter sells the event
- What happened: EVT-002 (The Greatest Bar: Eventbrite organizer is promoter "Boston VIP List"), EVT-003 (Urban Wild: two different promoters, BostonNYE.com and Dope Entertainment, list NYE the same night). `business_name` "the venue or business that runs the event" doesn't say which to pick, or which phone counts.
- Fix: "If a promoter sells tickets at a venue, business_name = the party Andrew should call: the promoter if its own phone/site is shown, else the venue. Put the other party in notes. Treat multi-venue NYE promoters (BostonNYE.com, PubCrawls.com, Joonbug, etc.) as national promoters: reject chain_or_national."

### 3. Phone rule: organizer's own number printed on a ticketing page
- What happened: EVT-002. The Eventbrite page shows the promoter's "617-470-1100 (call or text)" and a gmail address. Rule 4 bans the platform's support number, but not an organizer number on the platform. It is also unclear whether a gmail/Venmo address counts as a "business email".
- Fix: "An organizer-supplied phone on a ticket page counts as phone_source_url with source_type ticket_page (1 point, not 2). Free-mail addresses (gmail, yahoo) count as business email only if the organizer's site or ticket page presents them as the booking contact; mark in notes."

### 4. best_call_window_et rule produces windows outside Andrew's 8:00-16:00 calling day
- What happened: EVT-002 posts 4pm opening on weekdays, so the rule yields "16:00": nothing to call. Carrie Nation (EVT-001) and Urban Wild (EVT-003) post no hours on their own sites; the rule gives no fallback, so I wrote UNKNOWN. Directory sites disagreed on Carrie Nation's hours (a weaker model would copy one).
- Fix: "Use only hours from the business's own site or Google listing. If it opens at or after 16:00 ET, write `after_window` and set next_action to `email_later`. If no first-party hours, write UNKNOWN. Never use Yelp/YellowPages/Superpages."

### 5. Year confirmation: stale titles both ways, and the weekday rule carries all the weight
- What happened: Boston Calendar still lists "NYE 2026: Dance, Bowl & Celebrate at Urban Wild" dated "Wednesday, Dec 31, 2025" (rejected `expired`). Eventbrite search shows dates WITHOUT years ("Thu, Dec 31"); PubCrawls title says "2026" but description says "December 31st 2027"; Will Pottorff's title says "Jan 14th 2026" but the date line says "Thursday, January 14, 2027". The Greatest Bar's pages never show a year at all; only the weekday rule (Thursday = 2026) confirms it. A careless model will reject the good ones on title text or accept the stale ones on the slug.
- Fix: add "The date line wins over the title or URL slug. A title year that conflicts with the date line is a Need B gap ('title says 2026, date says 2027'), not a reason to reject. Useful anchors: Dec 31 2026 = Thursday (Dec 31 2025 was Wednesday); Feb 14 2027 = Sunday; Jan 1 2027 = Friday."

### 6. Ticket price / "paid tickets" point can't be read from Eventbrite with a page fetch
- What happened: every Eventbrite event page fetched (6 of 6) returned no price; the price widget is rendered by JavaScript. The scoring point "Paid tickets or named sponsors" was therefore never awarded. A weaker model would guess "$40" or treat "no price shown" as a gap (it isn't: it's a fetch artifact).
- Fix: "If the ticket price isn't in the page text, write UNKNOWN and don't award the point. Never call a missing Eventbrite price a gap unless you saw the rendered page."

### 7. "Gap" judgement is too loose for venue homepages
- What happened: EVT-001. Carrie Nation's site has no mention of NYE; the party lives only on its own Eventbrite page. I scored that as "buried / no page on own site". That's defensible but thin, and nearly every bar in the run would qualify, so Need B stops separating leads.
- Fix: rank gap types and require the strongest one available: "Strong: broken/old ticket link, conflicting date/time/price, two competing listings, title year wrong. Weak: not on home page. Tier A needs a strong gap; weak gaps cap at Tier B."

### 8. Free / unpriced recurring events and individuals have no reject reason
- What happened: Porter Belly's open mic (probably free; no price anywhere), Will Pottorff (individual comedian, no contact; rule 6 bans performers' personal contacts), Snowport (free general admission, Visa-presented). Reject reasons list has no `free_event` or `individual_performer`, so I had to force-fit `year_unconfirmed`/`no_contact`/`chain_or_national`.
- Fix: add reasons `free_or_no_budget`, `individual_performer`, `promoter_not_venue`, and allow two reasons separated by `;`.

### Smaller issues
- Web search for "Porter Belly's Brighton" returned Brighton, England results. Add: "Always include 'MA' or the ZIP in searches."
- Duplicates rule says "same name + date + venue". The two Urban Wild NYE listings have different names and organizers, so the rule misses them. Add "same venue + same date = one event; list other listings in notes."
- Example row's `days_until` "30" is right, but rule 7 says "event date minus 2026-12-01" while "Timing window" uses 14-61 days counted from... unstated. State once: all day counts are from 2026-12-01.
- Self-check fires "after every 25 rows"; the reject file isn't checked at all. Include rejects in the self-check (expired vs. too_soon dates).
- Output column `need_1_quote` often needs two quotes (date line + year line). Allow " / " between quotes.

## Calendar sources

| Source | Status |
|---|---|
| Meet Boston /events/ | Unusable: landing page only, listings load dynamically; no dated events in fetched text. |
| ArtsBoston /abcalendar/ | Unusable directly: no events; points to bostix.org, which shows only the next ~2 days without JS ("Load More" is JS). |
| The Boston Calendar | Works (237k chars, years shown). But very long, mostly "today" and ongoing items, and carries stale prior-year listings (Urban Wild NYE 2025). |
| Brighton Main Streets /events/ | Stale: "Events Archive" showing Nov 23-25 2026 only. Series pages (e.g. /series/open-mic-night/) work and list future dates. |
| Eventbrite search | Best source. /d/ma--boston/new-years-eve/ and /d/ma--boston/comedy--events/?start_date=2026-12-15&end_date=2027-01-31 both work, date filter honoured. Dates shown without year; prices not in text. |
| Venue sites | carrienation.com does not resolve (real site is carrienationcocktailclub.com); aeronautbrewing.com/events returned 403. |

## Run stats
- Rows: 10 (3 leads, 7 rejects). Fetches/searches: about 26, so about 2.6 tool calls per row; wall clock about 4 minutes for this agent, but expect 3-6 minutes per row for a slower bot doing full verification.
- Hit rate: 3 of 10 became leads (30%); Tier A 2 of 10 (20%).
- Tier A is reachable, but only for NYE parties at independent bars whose own site carries a phone. Most Eventbrite NYE listings are by multi-venue promoters (BostonNYE.com, PubCrawls.com, Boston VIP List) or hotels, which should be rejected. The 50-row Wave 1 target looks unrealistic at this hit rate unless the bot reviews ~150+ candidates; a realistic overnight target is 15-25 leads.
