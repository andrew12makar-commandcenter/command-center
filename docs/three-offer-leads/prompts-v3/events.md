## Your offer · Event Promotion

**Input:** `event_promotion-candidates.csv` (bars, pubs, music venues, event venues, breweries, comedy clubs and similar). Some rows carry a `government_record` (their City of Boston liquor or entertainment license). **Output file name:** `event_promotion_verified.csv`.

What Andrew sells: a $1,000 mobile page for one upcoming event, with date, time, place, price and the venue's existing ticket or RSVP link, plus sponsor logos and one round of edits.

A venue is a lead only if it has **one specific upcoming event with a visible promotion problem**. Most venues won't. Rejecting them quickly is the job.

### Step 3 · Event checks

1. **Not a venue Andrew can sell to → reject `not_a_venue`** if a page you opened shows it is part of a university, college, school, hospital, hotel or a government building.
2. **Find one upcoming event dated 2026-12-15 to 2027-03-15.** Look in this order and stop at the first event found. These lookups count toward the budget.
   a. The venue's own site: open its page linked as Events, Calendar, What's On, Shows, Live Music or Tickets (one page open). If there's no such link, skip to b.
   b. Eventbrite: open `https://www.eventbrite.com/d/ma--boston/<business_name in lowercase, spaces as ->/` (one page open). Use an event only if its listing names this venue (same name) as the location.
   No event in the window after a and b → reject `no_upcoming_event`. An event before 2026-12-15 only → reject `too_soon`.
3. **Confirm the date and the year.** The page must show the year, or a weekday that matches the date. Anchors: Thursday 2026-12-31 · Friday 2027-01-01 · Sunday 2027-02-14 · Saturday 2027-03-13. The **date line wins** over a title or URL ("NYE 2026" in a title, dated Wednesday Dec 31, is last year's 2025 party). Can't confirm the year → reject `year_unconfirmed`.
   Fill `event_name`, `event_date` (YYYY-MM-DD), `event_weekday` (the weekday as shown, or as it falls on that date), `event_time`, `event_url` (the page with the date line), `ticket_url` (its ticket or RSVP link, if shown), `days_until` (event date minus 2026-12-01), `recurring` (`yes` if the page says it repeats, else `no`).
4. **Who runs it.** The event page names a promoter that sells events at other venues (for example BostonNYE.com, PubCrawls.com, Joonbug, Boston VIP List), or it is a bar crawl → reject `promoter_multi_venue`. The event belongs to one performer who is touring, and the venue only hosts it → reject `individual_performer`. A free event that repeats every week (open mic, trivia, karaoke) → reject `free_weekly_event`.
5. **Need 1.** `need_1` = `Confirmed upcoming event`, `need_1_quote` = the date line copied from `event_url`, `need_1_url` = `event_url`.
6. **Need 2: the promotion gap.** Use only pages you opened. A **strong** gap is one of these (pick the first that applies):
   - The event is only on Eventbrite: the venue's own site has no events page, or its events page doesn't list this event → `need_2` = `Not on venue's own site`, `need_2_quote` = `observed: <events page URL or "no events page"> does not list <event_name>`.
   - The ticket or RSVP link on the venue's page is broken (error page) or goes to a different or past event → `need_2` = `Broken ticket link`, `need_2_quote` = `observed: ticket link <url> shows <what it shows>`.
   - The venue's own event listing has no time, or no price, or no way to buy or RSVP → `need_2` = `Missing event details`, `need_2_quote` = `observed: <event page> lists no <time / price / ticket link>`.
   - The venue's page and the ticket page disagree on date, time or price, or the title year disagrees with the date line → `need_2` = `Conflicting event details`, `need_2_quote` = `observed: <page 1> says <x>, <page 2> says <y>`.
   Strong gap found → `need_2_url` = the page that shows it, and write `gap: strong` in `notes`.
   The venue's own page lists the event with date, time, price and a working ticket link → reject `good_existing_page`.
   Not checkable within the budget → leave `need_2` blank and write `gap: unchecked` in `notes` (the row can be Tier B at most).
   A missing price on Eventbrite is **not** a gap: Eventbrite often hides prices from bots.
7. **Ticket price:** fill `ticket_price` only if you read it on a page you opened.
8. **Call window:** a page you opened shows the venue opens at 4 p.m. or later every weekday → `best_call_window_et` = `after_window`, `next_action` = `email_later`. Otherwise keep the pre-filled window.

### Reject reasons (exactly these)

`suppressed` · `duplicate` · `closed` · `identity_mismatch` · `not_confirmed_online` · `franchise_or_chain` · `not_a_venue` · `no_upcoming_event` · `too_soon` · `year_unconfirmed` · `promoter_multi_venue` · `individual_performer` · `free_weekly_event` · `good_existing_page` · `not_enough_evidence`

### Opener template

"Hi, this is Andrew. I saw [event_name] is on [event_weekday], [Month day]. On [the page where you saw the gap, in plain words], I noticed [need_2 in plain words]. I can put everything, with your ticket link, on one page that's easy to share. Who handles promotion for your events?"

`next_action` = `call` for kept rows, or `email_later` per item 8.
