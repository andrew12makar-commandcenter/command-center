## Your offer · Customer Retention

**Input:** the attached slice file: groomers, detailers, barbers, salons, nail, lash, massage and similar. **Output file name:** `customer_retention_verified.csv`.

What Andrew sells: one follow-up workflow that brings regular customers back when they're due. $500 if the business already uses a booking tool (he sets up its reminders), $750 to build it from scratch if it books by phone or DM.

The generator pre-filled `need_1` ("Repeat-visit business") with a `data:` quote from the category. It never counts as confirmed. Step 3 confirms needs.

### Step 3 · Retention checks

1. **Not a repeat business → reject `not_repeat_business`** if a page you opened shows only one-off services (for example wedding-only makeup, a dog trainer with courses only, a pet sitter or dog walker, a tattoo studio).
2. **Booking tool.** Decide `booking_tool` with the first rule that fits:
   a. `identity_check` = `booking_profile_match` → `booking_tool` and `booking_url` are already filled.
   b. Own website: on the home page (and the identity page), a link or button whose label contains "book", "schedul", "appointment" or "reserv" goes to a web address. If that address is on the business's **own** domain, `booking_tool` = `own_site` and `booking_url` = the link (opener 4 applies). Otherwise `booking_tool` = that address's main domain (drop `www.` and other subdomains, e.g. `app.salonrunner.com` → `salonrunner.com`), `booking_url` = the link. You don't need to open it.
   c. That link starts with `tel:`, or the business's **own** website, its own booking profile or its own Facebook page says "call to book", "call for an appointment", "book by phone" or "walk-ins only" → `booking_tool` = `phone_only`, and copy that sentence for Step 3.3. Never use a "call to book" button or text from a directory or marketplace listing the business hasn't claimed (for example an unclaimed Fresha listing): it's the platform's default text, not the business's.
   d. That button opens a pop-up or has no web address → `booking_tool` = `unknown`, write `observed: Book button with no link on <page>` in `notes`.
   e. The home page didn't render (hard rule 5) → `booking_tool` = `unknown`.
   f. Nothing above → `booking_tool` = `none_found`.
   Then `price_path`: a domain in `booking_tool` → `500_existing_tool`; `phone_only` or `none_found` → `750_from_scratch`; `unknown` → leave blank.
3. **Need 2.** Use the first rule that fits:
   - `booking_tool` = `phone_only` → `need_2` = `Books by phone`, `need_2_quote` = the sentence from 3.2c (or `observed: Book button links to tel:<number>`), `need_2_url` = that page.
   - `booking_tool` = `none_found` with an own website → `need_2` = `No online booking`, `need_2_quote` = `observed: no link to an online booking or scheduling site on <page>`, `need_2_url` = the home page.
   - `booking_tool` = `none_found`, no own website → `need_2` = `No online booking found`, `need_2_quote` = `observed: searched "<business_name>" <city> MA, no own website or booking page in results`, `need_2_url` = the search URL from Step 1b.
   - A booking domain with an own website → look at the **own website's** home page body text (ignore menus, login links and footers) for: reminder, rebook, loyalty, rewards, newsletter, "sign up", "join our list", "text club". None → `need_2` = `No visible follow-up`, `need_2_quote` = `observed: no reminder, rebooking, loyalty or signup offer on the home page`, `need_2_url` = the home page. One found → leave `need_2` blank and write the word in `notes`.
   - A booking domain without an own website → `need_2` = `No visible follow-up`, `need_2_quote` = `observed: no own website; clients book only through <tool name>`, `need_2_url` = `booking_url`.
   - `booking_tool` = `unknown` → leave `need_2` blank.
4. **Need 1: repeat-visit service.** On the own website, booking profile or Facebook page you already opened (or one more page linked from the home page as Services, Menu or Pricing, if you have a page open left), find a **listed service** that customers come back for: haircut, cut, trim, fade, shave, beard, color, highlights, blowout, keratin, manicure, pedicure, nails, gel, fill, lash, brow, wax, threading, facial, massage, grooming, bath, nail trim, detailing, wash, ceramic coating maintenance, membership, package, or a stated interval ("every 6–8 weeks").
   - Found → `need_1` = `Repeat-visit service`, `need_1_quote` = the service name or sentence exactly as written (20 words or fewer), `need_1_url` = that page. If the page states how often to come back, also copy that phrase into `repeat_interval`.
   - Not found, or the only page you have is a directory listing → leave the pre-filled `data:` need as it is.
5. **Contact:** a page you opened names the owner, founder, co-owner or manager, with the name and the role in the same sentence → `contact_name`, `contact_role` (as written), `contact_source_url`.
6. **Tuesday hours:** a page you opened lists Tuesday, or a day range that includes Tuesday → `tue_hours_local` as written. Closed on Tuesday → `tue_hours_local` = `closed Tue`, `best_call_window_et` = `skip_tue`, `next_action` = `call_wed`.

### Reject reasons (exactly these)

`suppressed` · `duplicate` · `closed` · `not_confirmed_online` · `franchise_or_chain` · `not_repeat_business` · `not_enough_evidence`

### Tool names for the opener

booksy.com → Booksy · fresha.com → Fresha · vagaro.com → Vagaro · styleseat.com → StyleSeat · glossgenius.com → GlossGenius · square.site or squareup.com → Square · schedulicity.com → Schedulicity · acuityscheduling.com → Acuity · heygoldie.com → Goldie · mindbodyonline.com → Mindbody · joinblvd.com → Boulevard · moego.pet → MoeGo · gingrapp.com → Gingr · salonrunner.com → SalonRunner · getsquire.com → Squire · massagebook.com → MassageBook · wellnessliving.com → WellnessLiving. Any other domain: its main name with a capital letter (e.g. `mytime.com` → Mytime).

### Opener templates (use the first that fits)

1. `booking_tool` is a domain: "Hi, this is Andrew. I saw you take bookings through [tool name]. When a regular is due and hasn't rebooked, does [tool name] bring them back, or does someone on your team have to remember?"
2. `booking_tool` = `phone_only`: "Hi, this is Andrew. I saw that clients book with [business_name] by phone. When a regular is overdue for a visit, how do you get them back on the calendar?"
3. `booking_tool` = `none_found`: "Hi, this is Andrew. I didn't find online booking for [business_name]. When a regular is overdue for a visit, how do you get them back on the calendar?"
4. Any other kept row: "Hi, this is Andrew. I'm calling about [business_name]. When a regular is overdue for a visit, how do you get them back on the calendar?"
