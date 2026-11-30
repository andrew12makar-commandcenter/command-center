# Three-offer lead system · integration brief

Prepared by President Claude (Claude Opus 5.5, Desktop) on 2026-11-30 for Andrew. Peyton project `commercial-command-center` / PRJ-10. Inputs: the ChatGPT handoff, Andrew's original transcript, Command Center source at `integration/release-candidate-oct14` @ `98d90734` (read-only), and web research cited at the end.

Files in this folder:
- `01-grok-phone-bot.md` · Missed-Call Recovery bot prompt
- `02-grok-retention-bot.md` · Customer Retention bot prompt
- `03-grok-events-bot.md` · Event Promotion bot prompt
- `04-call-sheet-template.csv` · the sheet you dial from tomorrow
- `verify_leads.py` · morning check that re-opens every cited page (free, runs on your Mac)
- `pilot/` · the real pilot rows and the issue lists from testing each prompt

## Update · Nov 30, late evening: pilot run, Command Center build, fixes

**Pilot.** I ran each prompt for real (Wave 1 only, about 8–11 businesses each) before you leave the bots overnight:

| Offer | Tier A | Tier B | Rejects | What it taught us |
| --- | --- | --- | --- | --- |
| Missed-Call | 3 | 5 | 4 | Plain search queries return only directories; lead-generation sites ("Woburn Garage Door Repair") and multi-office "family owned" firms slipped through; template hours counted as real |
| Retention | 2 | 3 | 6 | Booking-tool list too short (Appointy, Groomer.io); Booksy/Fresha hide phones in page data; "package" too loose; marketplace phones got first-party points |
| Events | 2 | 1 | 7 | Stale years are everywhere ("NYE 2026" = last year); Meet Boston and ArtsBoston show nothing to a bot; Eventbrite works best; "not on home page" was too weak a gap |

About 1 in 3 searches produced a usable lead. Yelp, Angi, YellowPages, BBB and Google Maps blocked or showed nothing; the business's own site is the source that works. I checked one row per offer against the live page myself: the phone and quote were really there.

**Prompt fixes (now in 01–03).** Each prompt opens with "Lessons from the pilot run": snippets aren't pages, check page source for phones, skip blocked sites, directory-exclusion terms on every search, the tier rules decide the tier (the score only sorts), Tuesday hours are optional, and gaps use `observed:` instead of fake quotes. Plus offer-specific fixes: lead-gen site rejects and a stricter "small business" test (phone); any booking domain counts and a real "package" definition (retention); strong vs weak gaps, promoter vs venue, date anchors, a call window inside 8–4 ET (events). **Targets are cut to what the pilot supports: about 100 phone, 90 retention and 50 event rows.** Fill the rest of the day with your 53 warm prospects and redials.

**Command Center build: draft [MR !41](https://gitlab.com/andrew-makar-personal-projects-group/command-center/-/merge_requests/41)** (not merged, not deployed). New **Offer call lists** page (`/app/leads/offers`) with three sections. It reads the bot files from the normal CSV import, re-checks each row's evidence instead of trusting the bot's tier, keeps past events out of the list, flags wrong-year dates and copied example rows, and downloads a call sheet. Tests: 360/360 pass, build compiles, and the real pilot rows import and evaluate correctly. It needs your sign-in to view, and it only goes live once it's merged into the production branch. That's your call, and Bob's lane, so ask him to review.

**Morning check.** Before dialing, run `python3 -I verify_leads.py phone_leads.csv retention_leads.csv event_leads.csv`. It re-opens every cited page and marks each row PASS, CHECK (a page wouldn't open, or a gap needs a human look) or FAIL (phone not on the page, past event, weekday mismatch, copied example). Dial PASS first and skip FAIL. On the pilot files it passed every phone; a deliberately corrupted copy failed as expected.

**Using what you already have (from your infrastructure handoff):**
- **Website Designer bot:** have it build the one private sample event page tonight, so the $1,000 demo is ready at 1:30 p.m. It already builds Boston client demos.
- **Gmail drafts:** for event rows marked `email_later`, a bot can draft follow-up emails in contact@ or president@ as drafts only (your existing rule: bots draft, you send).
- **Jarvis Mac runner (local Qwen):** can run `verify_leads.py` and the morning merge without spending Grok credits.
- **Peyton:** each of the three new bots needs its own bot code (not CC) before it logs anything. That's a decision for the Peyton System bot. Until then, keep these bots research-only with no Peyton writes, which is how the prompts are written.
- **No new paid services.** Twilio, Quo and 10DLC costs are the client's, quoted separately; nothing tonight needs a new subscription.

---

## 1. Tonight, in order (about 20 minutes)

1. **Fill the three slots in each prompt.** Paste your 53 existing prospects as the suppression list (name + address, one per line), name where the bot saves files, and set a stop time (6:30 a.m. ET leaves you time to merge).
2. **Dry-run each bot for 5 rows before you leave it overnight.** Tell it: "Do a test batch of 5 rows only, then stop." Then spend 5 minutes on the acceptance check in section 7. If it fails, fix the prompt and run again. This is the single most important step: an unattended Grok run that hallucinates phone numbers costs you the whole morning.
3. **Start all three bots.** Tell each one: "Start Wave 1. Continue until done or the stop time."

## 2. What tomorrow can realistically produce

You asked for maximum volume. The limit isn't leads, it's your dialing hours. Manual dialing with notes runs about 30–40 dials an hour, so an 8-hour day is roughly **250–320 dials**. That's the number of rows you need, not tens of thousands. More rows than you can dial add nothing tomorrow.

The prompts are sized for that: about **100 phone rows, 90 retention rows and 50 event rows** (cut after the pilot) across three time-zone waves, so you're always calling businesses that are open. Wave 1 is Boston for the morning; Waves 2–3 are Central/Mountain/Pacific for the afternoon, when Boston calling dries up.

A rough funnel, using common cold-calling ranges (planning assumptions, not measured data; replace them with your own numbers by noon):

| Step | Rate (assumed) | From 300 dials |
| --- | --- | --- |
| Reach a person | 20–30% | 60–90 |
| Owner/decision-maker conversation | about half of those | 30–45 |
| Book a same-day demo | 10–20% of conversations | 3–9 |
| Close on the demo | 25–40% | 1–3 |

So **$5,000 in one day is a stretch**: it needs 5–7 closes at $750–$1,000. Two things raise the odds: lead with the offer that has the clearest pain (below), and ask for a **50% deposit to start** on the demo, so "yes" costs the owner $375–$500 today instead of the full price. Track the real rates each hour (section 8) and move time toward whichever offer is booking demos.

## 3. Which offer to lead with

**Lead with Missed-Call Recovery.** Three reasons:
- **Your own call is the evidence.** If a plumber doesn't pick up when you call at 9:10, that's a real, observed missed call. Log it. On the callback: "I called this morning and got voicemail. That's exactly the call I help you catch." No other offer gives you proof that strong.
- **Trades answer phones and own the decision.** Owner-operators pick up; salons and venues often have a front desk or manager.
- **The pain is in money they already understand.** One missed emergency job can be worth more than the setup.

**Second: Customer Retention** for the late morning, when salons and groomers are open (9–10 a.m.). **Events** is the narrowest: few events have a real gap and enough time left, so the events bot will produce fewer, sharper rows. Call those organizers late morning to early afternoon, when venue offices open.

## 4. A CRM per offer inside the Command Center

### What the code supports today (no code change needed for tomorrow)

I read the Leads code at `98d90734`. The relevant facts:

- **CSV import** (`app/app/leads/actions.ts` → `stageCsv`) accepts up to 500 rows / 750 KB per file. It keeps **every column** in `raw_data`, so the bots' extra columns (needs, quotes, booking tool, event date) survive import.
- It reads these headers automatically: `business_name`, `city`, `category`, `phone`, `website`, `source_url`, `source_type`, `street`, `postcode`, `email`, `contact_name`. The bot prompts use exactly these names, so the files import as-is.
- Each import can create a **campaign**. Campaigns are the "sections": filter the review queue by campaign. Create three: `Missed-Call Recovery · 2026-12-01`, `Customer Retention · 2026-12-01`, `Event Promotion · 2026-12-01`.
- **Limitation:** campaign target services are only `gbp`, `website_design`, `geolocation_pages`, `local_seo` and `general_research` (`lib/discovery-campaigns.ts`). The 100-point score in `lib/prospect-qualification.ts` measures website and GBP need only. Choose `general_research` for all three campaigns and **ignore the Command Center score for these leads**. Use the bot's `score` and `tier` columns instead.
- Moving a row from the review queue into the CRM is one click per row with a duplicate check. That's too slow for 400 rows before 8 a.m.

**So, for tomorrow:** dial from `04-call-sheet-template.csv` (or a Google Sheet copy of it). Import each bot's file into the review queue under its campaign, so the evidence is stored and searchable. After a call produces a conversation, import that one row into the CRM and log the call there. CRM stages map like this:

| Call outcome | Command Center CRM |
| --- | --- |
| Attempted, no answer | stays in review queue; note on call sheet |
| Conversation | import → `contacted` + activity `call` |
| Demo booked | activity `meeting` + follow-up date |
| Quote sent | `proposal_sent` + activity `proposal` |
| Deposit paid | `won` |
| Do not contact | `lost` + note `DNC: <date, what they said>`; also add to every bot's suppression list |

### Proposed code change (needs your approval and Bob's coordination)

Bob holds the commercial implementation lane (STATE-27, [his work item](https://app.notion.com/p/414d6c55a9de815cb39ee018107bc088)), so this is a proposal, not something I've started:

1. Add `missed_call_recovery`, `customer_retention` and `event_promotion` to `TARGET_SERVICES`.
2. Give each a need scorer that reads the bots' evidence columns (`need_1_quote`, `need_2_quote`, `days_until`, `booking_tool`) instead of the website/GBP lanes. Keep the existing rule: qualified = two verified needs, deterministic points, unknowns shown.
3. Add an **expired** check for event rows (event date before today → held automatically, with reason).
4. Add a **Do not contact** flag on `businesses` that blocks the row from every campaign view.
5. Add a bulk "import Tier A rows" action with the same duplicate check, so 50 rows don't take 50 clicks.

## 5. The offers, tightened

### Missed-Call Recovery

- **First question on the demo:** "What phone system do you use?" If it's Quo (OpenPhone), RingCentral, Dialpad or similar, missed-call auto-replies are often already built in (Quo advertises auto-replies to missed calls on its plans and says it sends one auto-reply per number every three hours). Then sell the **$500 configure-and-test** job, not a new build.
- **New build ($750):** a Twilio number forwards to the team's phones with `<Dial>` and a short `timeout`. Twilio posts `DialCallStatus` to the `action` URL: `no-answer` or `busy` means nobody picked up. **Watch out:** if a cell phone's voicemail answers, Twilio reports `completed`, the same as a person. Fix: set the dial timeout shorter than the phones' voicemail pickup (about 15–18 seconds), or add a "press 1 to accept" whisper for the team. Then n8n creates a callback task (and, later, the text).
- **Texting costs and registration are real.** US business texting needs A2P 10DLC registration: about $4.50 brand registration (Twilio says a standard brand with secondary vetting is about $46 one-time), a $15 campaign vetting fee, and about $1.50–$10 a month per campaign, plus per-message fees. Approval can take days to weeks. So **promise the callback task on day one and the auto-text after registration clears.** Don't promise a go-live date for texting on the call.
- **Pilot test list before go-live:** a person answers, voicemail answers, missed call, repeat caller within 3 hours (one text, not two), caller replies STOP.

### Customer Retention

- The booking tool decides the price. Vagaro, GlossGenius, Booksy/Square and others have reminder or "we miss you" features, sometimes as paid add-ons. Many owners pay for them and never turn them on. That's the **$500 path**: "you already own this; I'll set it up and show you it working." No tool → **$750 from scratch**.
- **Break-even line for the owner:** "If one rebooked visit is worth about $50 to you, this pays for itself after 10 extra visits." Ask for their real number.
- **Consent:** texting a client list needs the clients' consent to receive texts; email marketing must follow CAN-SPAM (unsubscribe link, physical address). Ask "do your clients opt in to texts when they book?" before quoting SMS. Email-only is the safe default.
- **monday.com:** the Standard work plan includes 250 automation actions a month; Pro includes 25,000. A small business on Standard can hit 250 quickly, which is a reason to add n8n, or to recommend Pro. Check their plan before promising anything.

### Event Promotion

- **The date trap:** "NYE 2026" pages are usually last year's party (Dec 31, **2025**), and some local calendars still show December 2025 events. The events bot rejects anything whose year it can't confirm.
- **The window:** events 14–61 days out (Dec 15 to Jan 31) are the sweet spot. New Year's Eve (Thursday, Dec 31, 30 days out) is the obvious first target: venues are selling tickets right now, and a broken or buried ticket link costs them money this month.
- **A good existing page is a "no."** The bot rejects those. That's correct.
- **Delivery promise:** offer a mockup the same afternoon. Commit to delivery only after the organizer approves copy, assets and the ticket link.

## 6. How intake handles the four hard cases

| Case | What the bot does | What the Command Center does |
| --- | --- | --- |
| **Duplicate business** (same name + address, or same phone under two names) | Keeps the first row, notes the second name. Across bots, you merge (one primary offer per business, the higher tier). | `potentialMatches()` flags name+address as a strong match and name+phone as possible. Import is blocked until you tick "separate business" or link it. |
| **Unsupported claim** (e.g., "they miss calls", "they have a big budget") | Not allowed. Needs require a quote from a page the bot opened. "Misses calls" and "budget" are always owner questions, never evidence. | Score stays evidence-only; unknowns stay visible. |
| **Expired event** | Rejects with `expired`, `too_soon` or `year_unconfirmed`. Recurring series: records the next valid date. | Not automatic today (proposal item 3). Until then, sort the call sheet by `event_date` and skip anything past. |
| **Do not contact** | Suppression list in each prompt. Bot skips "no solicitation" businesses. | Mark `lost` + `DNC` note now; proposal item 4 makes it a hard block. Add the business to all three suppression lists before the next run. |

### Sample rows

The prompts contain format examples with obviously fake `.test` domains and 555 numbers. I did not research live businesses for sample rows; the bots do that tonight, and a sample row I hadn't verified would teach them the wrong habit. One real reject example is included: Howl at the Moon Boston's NYE 2027 party already has a complete Eventbrite page, and it's a national chain.

### Cost per qualified lead

Not measurable yet. Ask each bot's run note to report rows per wave, and note the Grok usage shown for the run. Cost per Tier A row = run cost ÷ Tier A rows. After tomorrow, also compute **demos booked per hour of dialing** per offer. That's the number that decides which offer gets the next day.

## 7. Back-test: how Grok is likely to fail, and what the prompts do about it

Grok is fast at browsing but tends to keep going confidently when it should stop and say "unknown". I walked each prompt through a simulated overnight run and changed the prompts for each of these:

| Likely failure | Why it happens | Prompt defense |
| --- | --- | --- |
| **Invented or "completed" phone numbers** | Model fills a plausible number from memory or a pattern | Phone must appear digit-for-digit on a page opened this run; `phone_source_url` required; self-check every 25 rows |
| **Last year's events** | "NYE 2026" and stale calendars | Year must be shown or the weekday must match; `event_weekday` column forces the check; `year_unconfirmed` reject reason |
| **Vague "needs"** ("could benefit from a CRM") | Model reasons instead of observing | Each need requires a ≤20-word exact quote and its URL; no quote = no point |
| **Format drift after hundreds of rows** | Long runs lose the header or column order | Exact header in a code block, one full example row, "quote every field", batch output every 25 rows |
| **Stopping early with a summary** | Agent decides it's "done" | Explicit wave targets, stop rule (target hit or 25 empty searches), hard stop time |
| **Chains and franchises** | They rank first in search | Named skip list per offer; call-center numbers excluded |
| **Personal data** | Groomers/detailers work from home | Service area only, never home address; business contacts only |
| **Contacting businesses or booking** | Agentic tools can submit forms | "Research only" rule 1, repeated in the booking-tool instructions |
| **Drift into other offers** | One business fits all three | Each bot has one offer; you merge and pick one primary reason to call |

**Dry-run acceptance check (5 minutes per bot, do it tonight):**
1. Open 3 random `phone_source_url` links. Is the number on the page, digit for digit?
2. Open 3 random `_quote` URLs and search the page for the quote.
3. Events only: is every `event_date` on or after 2026-12-15, and does the weekday match?
4. Paste the CSV into a sheet. Do the columns line up under the headers?
5. Any `.test` domain or 555 number? That means the bot copied the example. Stop and tell it the examples are fake.

Pass = 3/3 on checks 1 and 2, and clean on 3–5. If a bot fails, add one line at the top of its prompt naming the exact mistake and run the test batch again.

## 8. Morning plan (Tuesday, December 1)

| Time (ET) | Do |
| --- | --- |
| 6:30–7:30 | Collect the three files. Merge: one row per business, highest tier wins, one primary offer. Copy Tier A into the call sheet, ordered by `call_window_et`. Spot-check 5 phone numbers. |
| 7:30–8:00 | Set 4 demo slots (e.g., 1:30, 2:15, 3:00, 3:45). Open a shared demo for each offer: a test missed-call flow on a test number, one sample rebooking message, one private sample event page. |
| 8:00–9:00 | Call your 53 warm prospects first, then Boston trades (Wave 1 phone rows). Trades open early. |
| 9:00–11:30 | Boston retention rows (salons, groomers, detailers), then events (venue offices). Redial trades that didn't answer, noting the time of each miss. |
| 11:30–13:00 | Central-time rows from all three files. |
| 13:00–16:00 | Demos in your slots. Between demos, Mountain/Pacific rows. |
| Each hour | Tally dials, conversations, demos booked, quotes, deposits per offer. Move the next hour to the offer with the most demos per dial. |

**Calling hygiene:** dial by hand, no autodialer or prerecorded messages, and don't leave the same voicemail twice. Business-to-business calls are largely outside the FTC's telemarketing rule, but its 2024 update still bans misleading statements in B2B calls, and a sole proprietor's cell can count as a consumer line. If anyone says "don't call," mark DNC immediately. This isn't legal advice; check with a lawyer before you scale to autodialing or texting prospects.

**On the demo:** confirm the problem in their words, show one workflow or page, state the exact deliverable, price, recurring costs and what you need from them, then ask for the 50% deposit to start.

## 9. Decisions for you

1. **Lead offer for the morning.** I recommend Missed-Call Recovery first (section 3).
2. **Deposit terms.** 50% to start is my suggestion; it changes your same-day cash math.
3. **Where bots save files**, and the suppression list (the 53 prospects).
4. **The Command Center change** in section 4: approve it as a separate MR (coordinated with Bob), or keep using campaigns + the call sheet for now.
5. **Delphi tools:** I couldn't confirm what it does or costs either. Leave it out of tonight's run. NotebookLM and ElevenReader are fine for listening to this brief, but nothing tonight depends on them.

## Sources

- Command Center source, read-only: `lib/prospect-qualification.ts`, `lib/lead-identity.ts`, `lib/discovery-campaigns.ts`, `lib/csv.ts`, `app/app/leads/actions.ts`, `app/app/leads/import/page.tsx` at [98d90734](https://gitlab.com/andrew-makar-personal-projects-group/command-center/-/tree/98d907348f4781f93e0d28f64d655a6b09b2a001)
- Peyton: [PRJ-10](https://app.notion.com/p/410d6c55a9de818186d4f691454d382b), [SOP 18](https://app.notion.com/p/410d6c55a9de8185bc6dd57515bc7cf4); handoff references CHAT-454, CHAT-471, STATE-27, the two-verified-needs and evidence-only scoring decisions
- Twilio: [`<Dial>` and DialCallStatus](https://www.twilio.com/docs/voice/twiml/dial), [call statuses](https://support.twilio.com/hc/en-us/articles/223132547-What-are-the-possible-call-statuses-and-what-do-they-mean), [no-answer/busy forwarding example](https://support.twilio.com/hc/en-us/articles/15274106349723-How-to-Handle-No-Answer-and-Busy-Status-With-a-Python-Flask-Server-When-Call-Forwarding), [A2P 10DLC fees](https://support.twilio.com/hc/en-us/articles/1260803965530), [campaign vetting FAQ](https://support.twilio.com/hc/en-us/articles/11587910480155-A2P-10DLC-Campaign-Vetting-FAQ), [messaging policy](https://www.twilio.com/en-us/legal/messaging-policy)
- 10DLC fee schedules: [Bandwidth](https://www.bandwidth.com/blog/how-to-register-with-10dlc-to-avoid-unnecessary-costs-in-2022/), [Vonage](https://api.support.vonage.com/hc/en-us/articles/360058158511-10-DLC-Pricing-and-Fees)
- Quo: [pricing](https://www.quo.com/pricing), [missed-call text-back](https://quo.com/blog/missed-call-text-back-software), [missed-call features](https://www.quo.com/features/missed-call-service), [Capterra pricing](https://www.capterra.com/p/199031/OpenPhone/pricing/)
- monday.com: [automation and integration limits](https://support.monday.com/hc/en-us/articles/360002826680), [CRM pricing](https://monday.com/crm/pricing)
- Booking tools: [Booksy marketing comparison](https://biz.booksy.com/blog/the-best-salon-marketing-software), [GlossGenius Vagaro alternatives](https://glossgenius.com/blog/vagaro-alternatives)
- Compliance: [FTC TSR 2024 final rule](https://www.federalregister.gov/documents/2024/04/16/2024-07180/telemarketing-sales-rule), [FTC TSR compliance](https://www.ftc.gov/tsr), [FTC CAN-SPAM guide](https://www.ftc.gov/business-guidance/resources/can-spam-act-compliance-guide-business), [Google Places policies](https://developers.google.com/maps/documentation/places/web-service/policies)
- Events: [Meet Boston](https://www.meetboston.com/events/), [ArtsBoston](https://www.artsboston.org/abcalendar/), [The Boston Calendar](https://www.thebostoncalendar.com/), [Brighton Main Streets](https://brightonmainstreets.org/events/month/2026-01), [Howl at the Moon NYE 2027](https://www.eventbrite.com/e/2000784052962/)
