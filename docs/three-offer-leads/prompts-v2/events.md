## Your offer · Event Promotion

**Input file:** `event_promotion-candidates*.csv` (bars, pubs, music venues, event venues, breweries, comedy clubs and similar). Some rows carry a `government_record` (their City of Boston liquor or entertainment license). **Output:** `event_promotion_verified.csv`.

What Andrew sells: a $1,000 mobile page for one upcoming event, with date, time, place, price and the venue's existing ticket or RSVP link, plus sponsor logos and one round of edits.

A venue is only a lead if it has **one specific upcoming event with a visible promotion problem**. Most venues won't. Rejecting them quickly is the job.

### Step 3 · Event checks (at most 3 lookups per row)

1. **Find one upcoming event dated 2026-12-15 to 2027-03-15.** Look in this order and stop at the first event found:
   a. the venue's website: an "Events", "Calendar", "What's on" or "Live music" page;
   b. one Eventbrite search: `<business_name> <city>`. The event page must name this venue;
   c. The Boston Calendar (thebostoncalendar.com) search for the venue name.
   No event in that window after these 3 lookups → **reject** `no_upcoming_event`.
2. **Confirm the date AND the year.** The page must show the year, or a weekday that matches the date. Anchors: Thursday 2026-12-31 · Friday 2027-01-01 · Sunday 2027-02-14. A title saying "NYE 2026" usually means last year's party (Dec 31, **2025**): the **date line** wins over the title. Can't confirm the year → **reject** `year_unconfirmed`. Fill `event_name`, `event_date` (YYYY-MM-DD), `event_weekday` (as shown), `event_time`, `event_url`, `ticket_url`, `days_until` (event date minus 2026-12-01), `recurring` (yes/no).
3. **Need 1.** `need_1` = `Confirmed upcoming event`, `need_1_quote` = the date line copied from the page, `need_1_url` = that page.
4. **Need 2: the promotion gap.** Compare the venue's own site with the ticket page. A **strong** gap is one of:
   - the event is not on the venue's own site at all (only on Eventbrite or a calendar);
   - the ticket or RSVP link is broken, goes to a different event, or goes to last year's event;
   - the time, price or how-to-buy is missing from the venue's own event page;
   - the venue's site and the ticket page disagree on the date, time or price.
   Write it as `observed: …` in `need_2_quote`, `need_2` = the gap in 3–5 words, `need_2_url` = the page that shows it, and add `gap: strong` to `notes`.
   If the venue's own page is complete with a working ticket link → **reject** `good_existing_page`. "Not on the home page" alone is a weak gap: put `gap: weak` in `notes`; the row can be Tier B at most.
5. **Ticket price:** fill `ticket_price` only if you read it on a page. Eventbrite often hides it from bots: then leave it blank. A missing price is NOT a gap.
6. **Call window:** if the venue's hours show it opens at 4 p.m. or later, set `best_call_window_et` = `after_window` and `next_action` = `email_later`. Otherwise keep `12:00-16:00`.
7. **Who runs it:** if a promoter runs the same party at several venues, or it's a bar crawl, **reject** `promoter_multi_venue`. If the event belongs to a single performer, not the venue, **reject** `individual_performer`.

### Reject reasons (use exactly these)

`closed` · `no_upcoming_event` · `year_unconfirmed` · `expired` · `too_soon` (before 2026-12-15) · `good_existing_page` · `promoter_multi_venue` · `individual_performer` · `franchise_or_chain` · `duplicate` · `not_enough_evidence`

### Opener template

"Hi, this is Andrew. I saw [event_name] is on [weekday, Month day]. On [where you found it], I noticed [the gap in plain words]. I can put everything, with your ticket link, on one page that's easy to share. Are you the person handling promotion?"

`owner_question` is already filled. Leave it. `next_action` = `call` for kept rows (or `email_later`, per step 6).
