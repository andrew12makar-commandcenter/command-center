## Your offer · Event Promotion

**Input:** `event_promotion-candidates.csv` (bars, pubs, music venues, event venues, breweries, comedy clubs and similar). Some rows carry a `government_record` (their City of Boston liquor or entertainment license); it's background only. **Output file name:** `event_promotion_verified.csv`.

What Andrew sells: a $1,000 mobile page for one upcoming **ticketed or paid** event, with date, time, place, price and the venue's existing ticket or RSVP link, plus sponsor logos and one round of edits.

A venue is a lead only if it has **one specific upcoming ticketed or paid event with a visible promotion problem**. Most venues won't. Rejecting them quickly is the job.

### Step 3 · Event checks

1. **Not a venue Andrew can sell to → reject `not_a_venue`** if a page you opened says the venue is **run by or belongs to** a university, college, school, hospital, hotel, library, stadium or government body, or is a private members' club, or is a company that runs many venues. A venue that only rents space inside such a building is not rejected for that.
2. **Find one upcoming event dated 2026-12-15 to 2027-03-15** that is ticketed or paid: the listing mentions tickets, a cover, admission, a price, "reservations required" or RSVP. A listing that only invites people in (open house, "join us", holiday hours, game-day specials, happy hour) doesn't count. Look in this order:
   a. The venue's own site: open the first link whose text contains event, calendar, happening, what's on, shows, music, gigs, tickets or upcoming (one page open). If that page embeds a calendar (an iframe or a link to calendar.google.com, eventcalendarapp.com, tixr.com, dice.fm, ticketweb, etix, an Eventbrite organizer page), open that calendar instead as the page open. If it shows no readable events, write `observed: <url> shows no readable events` in `notes`.
   b. Eventbrite, even if a showed only events before 2026-12-15: open `https://www.eventbrite.com/d/ma--<city in lowercase, spaces as ->/<business_name in lowercase, without apostrophes and &, spaces as ->/` (one page open). Use an event only if its listing's location shows the **same name and the same address** as this row. An event at another location of the same brand doesn't count.
   Use the first qualifying event. None in the window after a and b → reject `no_upcoming_event`, or `too_soon` if the only ticketed events found are before 2026-12-15.
3. **Confirm the date and the year.** The page must show the year, or a weekday that matches the date. Anchors: Thursday 2026-12-31 · Friday 2027-01-01 · Sunday 2027-02-14 · Saturday 2027-03-13. The **date line wins** over a title or URL ("NYE 2026" in a title, dated Wednesday Dec 31, is last year's 2025 party). Can't confirm the year → reject `year_unconfirmed`.
   Fill `event_name`, `event_date` (YYYY-MM-DD), `event_weekday` (the weekday as shown, or as it falls on that date), `event_time`, `event_url` (the page with the date line), `ticket_url` (its ticket or RSVP link, if shown), `days_until` (event date minus 2026-12-01), `recurring` (`yes` if the page says it repeats, else `no`).
4. **Who runs it.** The event page names a promoter that sells events at other venues (for example BostonNYE.com, PubCrawls.com, Joonbug, Boston VIP List), or it is a bar crawl → reject `promoter_multi_venue`. The event belongs to one touring performer and the venue only hosts it → reject `individual_performer`.
5. **Need 1.** `need_1` = `Confirmed upcoming event`, `need_1_quote` = the date line copied from `event_url`, `need_1_url` = `event_url`.
6. **Need 2: the promotion gap.** Use only pages you opened. A **strong** gap is the first of these that applies:
   - The event is only on Eventbrite or a calendar: the venue's own site has no events page, or its events page (which rendered) doesn't list this event → `need_2` = `Not on venue's own site`, `need_2_quote` = `observed: <events page URL or "no events link on <home URL>"> does not list <event_name>`.
   - The ticket or RSVP link on the venue's page is broken (error page) or goes to a different or past event → `need_2` = `Broken ticket link`, `need_2_quote` = `observed: ticket link <url> shows <what it shows>`.
   - The venue's own listing of this ticketed event has no time, or no price, or no way to buy or RSVP → `need_2` = `Missing event details`, `need_2_quote` = `observed: <event page> lists no <time / price / ticket link>`.
   - The venue's page and the ticket page disagree on date, time or price, or the title year disagrees with the date line → `need_2` = `Conflicting event details`, `need_2_quote` = `observed: <page 1> says <x>, <page 2> says <y>`.
   Strong gap → `need_2_url` = the page that shows it, and write `gap: strong` in `notes`.
   The venue's own page lists the event with date, time, price and a working ticket link → reject `good_existing_page`.
   Not checkable within the budget, or the events page didn't render → leave `need_2` blank and write `gap: unchecked` in `notes`. (Need 1 alone keeps the row at Tier B.)
   A missing price on Eventbrite is **not** a gap: Eventbrite often hides prices from bots.
7. **Ticket price:** fill `ticket_price` only if you read it on a page you opened.
8. **Call window:** a page you opened shows the venue is closed on Tuesday, or opens at 3 p.m. or later on Tuesday → copy Tuesday's hours into `tue_hours_local`, `best_call_window_et` = `after_window`, `next_action` = `email_later`. Otherwise keep the pre-filled window.

### Reject reasons (exactly these)

`suppressed` · `duplicate` · `closed` · `not_confirmed_online` · `franchise_or_chain` · `not_a_venue` · `no_upcoming_event` · `too_soon` · `year_unconfirmed` · `promoter_multi_venue` · `individual_performer` · `good_existing_page` · `not_enough_evidence`

### Opener templates (use the first that fits)

1. `need_2` filled and `ticket_url` filled: "Hi, this is Andrew. I saw [event_name] is on [event_weekday], [Month day]. On [the page where you saw the gap, in plain words], I noticed [need_2 in plain words]. I can put everything, with your ticket link, on one page that's easy to share. Who handles promotion for your events?"
2. `need_2` filled, no `ticket_url`: "Hi, this is Andrew. I saw [event_name] is on [event_weekday], [Month day]. On [the page where you saw the gap, in plain words], I noticed [need_2 in plain words]. I can put the date, time, price and how to get in on one page that's easy to share. Who handles promotion for your events?"
3. Any other kept row: "Hi, this is Andrew. I saw [event_name] is on [event_weekday], [Month day]. Who handles promotion for your events?"
