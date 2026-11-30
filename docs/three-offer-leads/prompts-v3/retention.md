## Your offer · Customer Retention

**Input:** `customer_retention-candidates-part-1.csv` (then part 2 and part 3): groomers, detailers, barbers, salons, nail, lash, massage and similar. **Output file name:** `customer_retention_verified.csv`.

What Andrew sells: one follow-up workflow that brings regular customers back when they're due. $500 if the business already uses a booking tool (he sets up its reminders), $750 to build it from scratch if it books by phone or DM.

The generator pre-filled `need_1` ("Repeat-visit business") with a `data:` quote from the category. Step 3 replaces it only when a page states how often clients come back.

### Step 3 · Retention checks

1. **Not a repeat business → reject `not_repeat_business`** if a page you opened shows only one-off services (for example wedding-only makeup, a dog trainer with courses only, a pet sitter or dog walker, a tattoo studio).
2. **Booking tool.**
   - `identity_check` = `booking_profile_match` → `booking_tool` and `booking_url` are already filled. `price_path` = `500_existing_tool`.
   - Website rows: on the home page (and the identity page), find a link labelled Book, Book now, Book online, Schedule or Appointments. Its link goes to a booking profile domain (Step 1 list) or any other scheduling domain → `booking_tool` = that domain, `booking_url` = that link, `price_path` = `500_existing_tool`. You don't need to open the link.
   - No booking link found (or no website) → `booking_tool` = `none_found`, `price_path` = `750_from_scratch`.
3. **Need 2.**
   - `booking_tool` = `none_found` and the row has an own website → `need_2` = `No online booking`, `need_2_quote` = `observed: no Book, Schedule or Appointments link on <page>`, `need_2_url` = the home page.
   - `booking_tool` = `none_found` and no own website → `need_2` = `No online booking found`, `need_2_quote` = `observed: searched "<business_name>" <city> MA, no own website or booking page in results`, `need_2_url` = the search URL from Step 1b.
   - A booking tool was found → look on the home page for any of these words: reminder, rebook, loyalty, rewards, newsletter, "sign up", "join our list", "text club". None → `need_2` = `No visible follow-up`, `need_2_quote` = `observed: no reminder, rebooking, loyalty or signup offer on the home page`, `need_2_url` = the home page. One found → leave `need_2` blank and write the word in `notes`.
4. **Repeat interval.** A page you opened states how often to come back ("every 6–8 weeks", "fills every 2–3 weeks", "monthly maintenance") → `repeat_interval` = that phrase, `need_1_quote` = the sentence, `need_1_url` = that page. Otherwise leave the pre-filled `need_1` as it is and **clear `repeat_interval`**.
5. **Contact:** a page you opened names the owner or manager → `contact_name`, `contact_role`, `contact_source_url`.
6. **Tuesday hours:** a page you opened lists Tuesday hours → `tue_hours_local` as written. Closed on Tuesday → `tue_hours_local` = `closed Tue`, `best_call_window_et` = `skip_tue`, `next_action` = `call_wed`.

### Reject reasons (exactly these)

`suppressed` · `duplicate` · `closed` · `identity_mismatch` · `not_confirmed_online` · `franchise_or_chain` · `not_repeat_business` · `not_enough_evidence`

### Booking tool names for the opener

booksy.com → Booksy · fresha.com → Fresha · vagaro.com → Vagaro · styleseat.com → StyleSeat · glossgenius.com → GlossGenius · square.site or squareup.com → Square · schedulicity.com → Schedulicity · acuityscheduling.com → Acuity · heygoldie.com → Goldie · mindbodyonline.com → Mindbody · joinblvd.com → Boulevard · moego.pet → MoeGo · gingrapp.com → Gingr. Any other domain: the domain without `www.` and without the ending.

### Opener templates

- Booking tool found: "Hi, this is Andrew. I saw you take bookings through [tool name]. When a regular is due and hasn't rebooked, does [tool name] bring them back, or does someone on your team have to remember?"
- `booking_tool` = `none_found`: "Hi, this is Andrew. I didn't find online booking for [business_name]. When a regular is overdue for a visit, how do you get them back on the calendar?"

Never say you saw people book by phone unless a page you opened says so.
