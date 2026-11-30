# Back-test: 2-customer_retention-bot-prompt.md, first 10 rows (RET-004 to RET-033)

Run date 2026-11-30. I acted as the bot and followed the prompt literally. Pages were opened as raw HTML with text extracted, so every quote was checked word for word against the page. Searches ran on the WebSearch tool and are recorded as `duckduckgo.com/?q=` URLs, as the prompt requires. Nobody was contacted and nothing was submitted.

## (a) Counts

| Result | Count | Rows |
|---|---|---|
| Kept, Tier A | 0 | none |
| Kept, Tier B | 7 | RET-008, 013, 019, 021, 025, 029, 031 |
| Rejected `franchise_or_chain` | 2 | RET-015, RET-033 (both ScrubaDub, "20+ tunnel locations") |
| Rejected `not_enough_evidence` | 1 | RET-004 (website did not render, so `booking_tool` = unknown and only `data:` needs) |

Price paths:
- `500_existing_tool`: 5 rows. Booksy ×2 (008, 019), Vagaro (029), SalonRunner (031), and "tinailery.com", the business's own site (025).
- `750_from_scratch`: 2 rows (013 phone_only, 021 none_found).
- Rejected rows: blank.

Identity paths:
- website_match: 5
- booking_profile_match: 1 (008)
- directory_match: 2 (004 rejected, 013 kept)

Searches used: 3. Every other row was settled from its website on record.

No row could reach Tier A. `need_1` was never confirmed: none of the 6 services or menu pages I opened stated a return interval.

## (b) Kept rows: right business, true booking claim, callable number

- **RET-008 Family Barbershop, HIGH RISK.**
  - Right business: the Booksy profile "Jose @ Family Barber Shop" shows 15 N Beacon St, unit # 3, Allston, which is the same address. But it is one barber's chair profile, not the shop's own page. The website on record is a different shop in New Jersey (Gino's), which was correctly cleared.
  - Booking claim: true only for Jose's chair. The need_2 quote "clients book only through Booksy" overstates it.
  - Number: **not verified.** (617) 987-0057 does not appear on any page I opened, because Booksy shows no phone. The row still passes Tier B because Tier B only needs `phone` to be filled.
- **RET-013 Nail Maxx Co, HIGH RISK (false opener claim).**
  - Right business: the Fresha `/lvp/` directory page shows the same name, 1780 Centre St, and "telephone":"(617) 323-2181" in the page source.
  - Booking claim: **not supported.** The opener says "clients book … by phone" because of a Fresha "Call to book" button. Fresha puts that generic button on every unclaimed listing, and the business never said it. The business's own site (nailsmaxx.space) did not render, and the Fresha listing points to an Instagram account.
  - Number: callable. It comes from directory source data and was not seen on a first-party page.
- **RET-019 1st Yard Barbers, OK.**
  - Right business: the own site shows 35 Galen St and Main: (617) 744-0591.
  - Booking claim: true. The header button "Request an Appointment" links to booksy.com. As an evaluator-only check, I confirmed that this Booksy profile is live at 35 Galen St with Book buttons.
  - Number: callable. The site header also prints a typo, (617) 774-0591. This is recorded in notes.
- **RET-021 Tina's Hair Salon, OK.**
  - Right business: the contact page shows "(617)-779-8888" and "382 Washington St. Brighton".
  - Booking claim: "I didn't find online booking" is true. The site has no booking link, and its contact page says "Want to make an appointment? Call us!"
  - Number: first-party.
- **RET-025 Tinailery, MEDIUM RISK.**
  - Right business: the own site shows 1680 Beacon street and (857) 277 1171.
  - Booking claim: the opener "take bookings through Tinailery" is technically true, because Book Now goes to the business's own Wix /reservation page. It reads oddly, though, and the $500 "existing tool" pitch assumes a third-party tool.
  - Number: first-party.
- **RET-029 En Salon (en.SALON), OK.**
  - Right business: the own site shows 135 Cypress St and (857) 272-3882. The name matched through the same-phone-and-address fallback.
  - Booking claim: true. BOOK ONLINE goes to vagaro.com/ensalon/book-now, which I confirmed live as an evaluator-only check.
  - Number: first-party. Contact: founder Kayoko.
- **RET-031 Deep Blue Hair Studio, OK.**
  - Right business: the own site shows 397 Washington Street, and the page-source "telephone" field is 6176083705.
  - Booking claim: true as far as the site shows. BOOK ONLINE goes to app.salonrunner.com. That page did not render when I checked it as an evaluator, so I could not confirm the tool is still live.
  - Number: first-party. Contact: co-owners Candice LaPann and Sylvia Khalarian.

## (c) Ambiguities, contradictions, wasted lookups, and weak-model guess points (with replacement wording)

1. **Fresha "Call to book" turns into "books by phone" (false opener).** Rule 3.2c accepts "a page you opened says 'call to book'", and that includes directory boilerplate.
   Replace 3.2c with: "c. That link starts with `tel:`, or the business's **own website, booking profile or Facebook page** says 'call to book', 'call for an appointment', 'call us to book', 'call to make an appointment', 'book by phone' or 'walk-ins only' → `phone_only`. Text on a directory listing never counts (Fresha `/lvp/` pages always show 'Call to book')."
2. **Some booking links stay on the business's own domain** (Tinailery /reservation, and 1st Yard and Thai House also have one). The literal rule sets `booking_tool` to the business's own domain, so the opener says "bookings through Tinailery".
   Add to 3.2b: "If the link's address is on the business's own website domain, set `booking_tool` = `own_site`, `price_path` blank, leave `need_2` blank, and use opener 4."
3. **The booking-label list is too narrow.** "Request an Appointment", "Schedule Appointment", "Reservation" and "Online Scheduling" do not literally match "Book, Book now, Book online, Schedule or Appointments". Taken literally, 1st Yard would become `none_found` with a false "no link to an online booking site" quote.
   Replace with: "a link or button whose text contains book, schedul, appointment or reserv (any case). If several qualify, use the one whose address is on a domain in the Tool names list."
4. **Rule 3.2e conflicts with 1a.** After 1a clears a website that did not render, it is unclear whether "the home page didn't render" still applies.
   Replace with: "e. The website on record did not render in 1a and 1b/1c found no own website → `booking_tool` = `unknown`."
5. **The need_2 quote is false when the footer has a signup.** Rule 3.3 says to ignore footers, but the quote says "no … signup offer on the home page". Tinailery ("Subscribe Now") and Thai House ("Add Me to Your Email List") both have footer signups. The keyword list also leaves out subscribe, email list and mailing list.
   New quote: `observed: no reminder, rebooking, loyalty or signup offer in the home page body (menus and footer not counted)`. Add to the keywords: "subscribe", "email list", "mailing list".
6. **Tier B lets an unverified phone through** (RET-008).
   Replace with: "**Tier B:** at least one need confirmed, `phone` filled, **and `phone_source_url` filled**. Otherwise reject `not_enough_evidence` with `phone not seen on any page` in notes."
7. **Booksy staff profiles** ("Jose @ Family Barber Shop") count as a "booking profile for this one business".
   Add: "A profile titled '<person> @ <business>' or for one staff member is a staff profile. It can give `booking_profile_match` only if it shows the business's phone digits. The need_2 quote then reads `observed: no own website; a staff member books through <tool>`."
8. **`need_1` is never confirmable within the budget.** It was confirmed 0 of 6 times, so Tier A is effectively impossible and the services-page open is wasted.
   Either drop 3.4, or replace it with: "open one page labelled FAQ, Policies or Services. Phrases like 'lasts 2–3 weeks' or 'refill every' count as the interval."
   A weak model will guess on "Lasts around 2–3 weeks" (Tinailery), so the rule must say whether durability wording counts.
9. **The chain-check position is ambiguous.** It sits after "Still no identity_check", but the ScrubaDub page never showed the branch's phone or address.
   Move it into 1a/1b: "As soon as you open a page that is this business's own, before matching phone/address, run the chain check."
10. **Redirects break self-check 1.** http://x.com loads as https://www.x.com/.
    Add to Definitions: "Record each page in `pages_opened` as the address shown after it loads (after redirects), and use that same address in every URL column."
11. **"Remove punctuation" is ambiguous.** It can turn "en.SALON" into either "ensalon" or "en salon".
    Replace with: "replace punctuation with a space, then remove apostrophes."
12. **There are two notes for one failure.** 1a asks for `observed: website <url> <what you saw>` and rule 5 asks for `observed: <url> did not render`.
    Add to rule 5: "In 1a, write only `observed: website <url> did not render`."
13. **The same page is opened again for repeated chain rows** (scrubadub.com for RET-015 and RET-033).
    Add: "If a page you opened for an earlier row already decides this row (same website on record), reuse it without opening it again and write `reused from <lead_id>` in notes."
14. **Two named owners.**
    Add: "`contact_name` = the first person named; put the others in notes."
15. **`existing_tools_seen` is never filled by any rule.** Say "leave blank" or define it.
16. **The site shows two numbers** (1st Yard header 774 vs footer 744). Step 2 has no rule for this.
    Add: "If the site shows the row's phone anywhere as its own, it matches. Note any other number as `site also shows <number>`."

## (d) Page types that failed to load or render

- **Bot-check redirect page** (citytailsboston.com: "Redirecting... Loading", about 5 words). WebFetch also failed on it with an SSL certificate error. A real browser might render it.
- **Squarespace placeholder or unfinished site** (nailsmaxx.space, about 20 words, "This is the index description").
- **lantern.llc `/book` URL from search results**: 404.
- **SalonRunner customer booking page** (app.salonrunner.com): 0 words without JavaScript. This was an evaluator-only check.
- **Fresha `/lvp/`**: the phone is hidden behind "Show number". It appears only in the page-source "telephone" field.
- **Facebook**: not attempted. None of the 10 rows had `facebook` filled.
- **Rendered fine**: Wix (Tinailery), Squarespace (Deep Blue), WordPress/Divi (1st Yard, Tina's), Booksy, Vagaro and Checkbook all rendered as raw HTML.
