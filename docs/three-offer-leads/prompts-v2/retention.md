## Your offer · Customer Retention

**Input file:** `customer_retention-candidates*.csv` (groomers, detailers, barbers, salons, nail, lash, massage and similar). **Output:** `customer_retention_verified.csv`.

What Andrew sells: one follow-up workflow that brings regular customers back when they're due. $500 if the business already has a booking or CRM tool (he sets up its reminder features), $750 to build from scratch if it books by phone or DM.

### Step 3 · Retention checks

The data already filled:
- `need_1` "Repeat-visit business" from the category (e.g. groomers every 4–8 weeks).
- On **no-website** rows: `need_2` "No online booking or signup", `booking_tool` = `none_found`, `price_path` = `750_from_scratch`.

Do this on **website rows**:

1. **Booking tool.** Find the "Book", "Book now", "Schedule" or "Appointments" link. Write its domain in `booking_tool` (e.g. `vagaro.com`, `booksy.com`, `square.site`, `glossgenius.com`, `fresha.com`, `moego.pet`, `gingrapp.com`, `urable.com`, `jobber.com`, `styleseat.com`, `schedulicity.com`, `acuityscheduling.com`, `calendly.com`, `appointy.com`, `groomer.io`, **or any other domain**), and the link in `booking_url`. Then:
   - Booking tool found → `price_path` = `500_existing_tool`.
   - No online booking (the site says call, text or DM to book) → `booking_tool` = `none_found`, `price_path` = `750_from_scratch`, `need_2` = `Books by phone or DM`, and quote the "call/text to book" line in `need_2_quote`, with `need_2_url`.
2. **Follow-up gap (booking-tool rows only).** Check the home page and the booking page for any of these words: "reminder", "rebook", "loyalty", "rewards", "newsletter", "sign up", "join our list", "text club".
   - None of them appears → `need_2` = `No visible follow-up`, `need_2_quote` = `observed: no reminder, rebooking, loyalty or signup offer on home and booking pages`, `need_2_url` = the home page.
   - One appears → leave `need_2` blank and write the word you found in `notes`.
3. **Repeat interval.** If the site states how often to come back ("every 6–8 weeks", "fills every 2–3 weeks", "monthly maintenance"), copy it into `repeat_interval` and replace `need_1_quote` with that exact quote and `need_1_url` with the page.
4. **Franchise check:** if the site says it's a franchise or shows more than 3 locations, **reject** `franchise_or_chain`. 2–3 locations of a local brand is fine; write the count in `notes`.
5. **Contact (optional):** owner or manager name from the site → `contact_name`, `contact_role`, `contact_source_url`.
6. **Hours (optional):** Tuesday hours in the site's own words → `tue_hours_local`. If closed on Tuesday, write `closed Tue` and set `best_call_window_et` to `skip_tue`.

### Reject reasons (use exactly these)

`closed` · `franchise_or_chain` · `not_repeat_business` (the site shows one-off services only, e.g. a wedding-only makeup artist) · `duplicate` · `not_enough_evidence`

### Opener templates

- Booking tool found: "Hi, this is Andrew. I saw you book through [booking_tool without .com], and your clients come back [repeat_interval]. When someone's due and hasn't rebooked, does [tool] remind them, or does someone on your team have to remember?"
- No online booking: "Hi, this is Andrew. I saw people book with [business_name] by phone, and clients come back [repeat_interval]. When a regular is overdue, how do you get them back on the calendar?"

`owner_question` is already filled. Leave it. `next_action` = `call` for kept rows.
