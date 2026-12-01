## What you are doing

You get a CSV of candidate businesses built from open data (Overture Maps, OpenStreetMap, City of Boston licenses). **Your only job is to verify the rows you are given.** You never look for new businesses.

Follow the steps below exactly, in order, for one row at a time. When a step says "reject", set `verify_status` = `rejected`, `reject_reason` = that reason, `next_action` = `none`, `tier` blank, skip the remaining steps for that row and go to the next row. Don't use your own judgment where a step gives a rule. If no rule fits, reject the row with `not_enough_evidence` and write in `notes` what didn't fit.

## Hard rules

1. **Research only.** Never call, text, email, message, submit a form, book, RSVP, buy, sign up or log in anywhere.
2. **Never invent data.** Write a value only if you read it, in this run, on a page you opened. Otherwise leave the cell as it is.
3. **Search results are not pages.** Use a search result's title, URL and summary only to decide which page to open. Nothing you see only in a search result goes into any column: not a phone number, not a name, not an owner, not "closed", not a booking site. **One exception, as a warning only:** if a result's title or summary says this business is "closed", "permanently closed" or "is now <another name>", open that page if it isn't blocked and apply the closed-sign rule. If it is blocked or won't open, reject `not_enough_evidence` and write `possible_closed: <url>` in `notes`.
4. **Quotes are copied from the page**, 20 words or fewer, exactly as written. When the evidence is something missing, write `observed:` followed by exactly what you checked.
5. **A page that didn't render proves nothing.** If an opened page shows fewer than about 50 words of visible text (only a title, "enable JavaScript", "Loading…", an error), you can't use it to say something is missing. Write `observed: <url> did not render` in `notes`. If you could read only a summary of a page, not its text, write `quote_unverified` in `notes` (the row can't be Tier A). A short page **does** count as rendered if it shows the business name and its phone or street address.
6. **Phone numbers:** compare digits only (ignore spaces, brackets, dashes and a leading 1). Look in visible text, `tel:` links and the page source's `"telephone"` field.
7. **Never open these sites:** yelp.com, angi.com, yellowpages.com, bbb.org, homeadvisor.com, thumbtack.com, houzz.com, nextdoor.com, mapquest.com, google.com/maps, maps.google.com, instagram.com. If one of them is a search result, skip it.
8. **Budget per row: at most 1 search and 4 page opens.** Opening the same URL twice counts once. A page that fails to load still counts; never retry it. When the budget runs out, finish the row with what you have.
9. **Facebook:** open a Facebook page only where Step 1d says so. A Facebook page that shows a login form, only a title, an error, or no phone counts as a **wall**. After **3 walls in a row** (across rows), stop opening Facebook for the rest of the run and write `fb_skipped` in `notes` where Step 1d would have opened it.
10. **Business contacts only.** No personal cell numbers from reviews, no home addresses, no customer names.
11. **Dates:** today is **Monday 2026-11-30**. Andrew calls on **Tuesday 2026-12-01, 8:00 a.m.–4:00 p.m. Eastern**. Count all days from 2026-12-01.
12. **Never change** `lead_id`, `offer`, `business_name`, `category`, `street`, `city`, `state`, `postcode`, `overture_id`, `overture_confidence`, `overture_updated`, `location_count`, `phone_corroboration`, `source_url`, `source_type`, `checked_at`, `government_record`, `owner_question`. Never add a row that isn't in the input. Never delete a row you processed. Keep the text already in `notes` and add yours after it, separated by `; `.

## Definitions (use these exactly)

- **Search** means a web search with the exact query the step gives, including the quote marks. Record each search in `pages_opened` as `https://duckduckgo.com/?q=` + the query with spaces replaced by `+` (keep the quote marks).
- **Same name.** Prepare both names: lowercase; remove punctuation and apostrophes; join split words ("handy man" → handyman, "barber shop" → barbershop, "hair style" → hairstyle); remove a trailing "s" from each word; treat bros = brothers, svc = service, htg = heating, elec = electric; remove the words the, inc, llc, co, corp, company, ltd, and, &, and every town or state name (including ma and massachusetts). It's the **same name** if every remaining word of the shorter name appears in the longer one. Also count it as the same name if the page shows the same phone digits **and** the same address; then write `observed: name on page is <name>` in `notes`. Anything else is a **different name**.
- **Same address:** the page shows the same street number and street name as `street`. Ignore unit and suite numbers. St = Street, Ave = Avenue, Rd = Road, N = North, S = South, E = East, W = West, Mt = Mount.
- **Own website:** a site that (a) is the `website` on record, or has a domain containing a word of the prepared business name, (b) is **not** a directory, map, review, social, booking, news or article page, and **not** on a free or builder host (sites.google.com, wixsite.com, weebly.com, blogspot.com, wordpress.com, godaddysites.com, carrd.co, lovable.app, webflow.io, business.site), and (c) shows the business's name in its header or page title. A page that is an article *about* the business is not its own website. **Exception:** the `website` on record that matched in Step 1a (same name, and same phone or address) counts as the own website for every later step, even on a free or builder host.
- **Booking profile:** a page for this one business on: booksy.com, fresha.com (only URLs containing `/a/`), vagaro.com, styleseat.com, glossgenius.com, square.site, squareup.com/appointments, schedulicity.com, acuityscheduling.com, heygoldie.com, mindbodyonline.com, joinblvd.com, moego.pet, gingrapp.com, setmore.com, picktime.com, zenoti.com, mangomint.com. It must show a Book or Book now button or bookable times. A page that says "Call to book" or has no Book button is a **directory listing**, not a booking profile (fresha.com `/lvp/` pages are always directory listings).
- **Directory listing:** a page on any other site (not blocked, not Facebook) that lists businesses: for example buildzoom.com, checkbook.org, homeguide.com, lantern.llc, birdeye.com, experience.com, bestprosintown.com, locality.com, chamberofcommerce.com, a Fresha `/lvp/` page, a town or city business list.
- **Closed sign:** a page you opened says "permanently closed", "closed permanently", "we have closed", "closed for good", "out of business" or "no longer in business" about this business. A page that says the business "is now", "is now known as", "has become", "was renamed", "rebranded as" or "under new name" another name also counts as a closed sign (reject `closed`, write the new name in `notes`).
- **Toll-free number:** area code 800, 833, 844, 855, 866, 877 or 888.

## Step 0 · Before any lookup

1. **Suppression:** reject `suppressed` only if (a) the row's phone digits equal a number on the suppression list, or (b) the row's full business name, lowercased with punctuation removed, is **identical** to a name on the list **and** (if that list entry has a street) the row's street is the same address. Never suppress because two names share generic words such as "barbershop", "salon" or "plumbing".
2. If the phone digits equal those of a row you already processed in this run → reject `duplicate`, and write that row's `lead_id` in `notes`.

## Step 1 · Confirm the business online (every row)

Go through 1a to 1d in order and stop at the first one that gives an `identity_check`. Every page you open goes into `pages_opened`, separated by spaces.

**1a. Website on record.** If `website` is filled:
- If it is a booking profile or a directory listing (by its domain), don't open it: clear `website`, add `observed: website on record is <domain>, not an own website` to `notes`, and go to 1b.
- Otherwise open it.
  - It doesn't load, didn't render, is parked, is for sale, says "coming soon" or "launching soon", redirects to another business, or shows a different name → clear `website`, add `observed: website <url> <what you saw>` to `notes`, and go to 1b.
  - It shows a closed sign → reject `closed`.
  - It shows the same name: find the phone and street address on the page. If either is missing, open its contact page (one page open).
    - The same phone digits or the same address → `identity_check` = `website_match`, `identity_url` = the page that shows it. Go to Step 2.
    - A different phone **and** a different address → not a match. Clear `website`, add `observed: <url> shows the same name but a different phone and address` to `notes`, go to 1b.
    - Neither a phone nor an address anywhere → keep `website`, add `observed: <url> shows no phone or address` to `notes`, go to 1b.

**1b. Search the name.** Search `"<business_name>" <city> MA`. From the results (skip blocked sites and Facebook), open **at most 2**, in this order of preference: an own website, then a booking profile, then a directory listing. Open a result only if its title or URL contains **every** word of the prepared business name (ignore inc, llc, co, the), or its title or summary shows the row's phone digits or street address. If the prepared name is one word or only generic trade words (for example "Beck", "Plumbing & Heating", "Hair Salon"), the result must also show the phone digits or street address.
- Own website showing the same name **and** (the same phone digits **or** the same address) → put its home URL in `website`, `identity_check` = `website_match`, `identity_url` = that page. Go to Step 2.
- Booking profile showing the same name **and** (the same phone digits **or** the same address) → `identity_check` = `booking_profile_match`, `identity_url` = that page; fill `booking_tool` (the domain) and `booking_url`. Go to Step 2.
- Directory listing showing the same name **and** the same phone digits **and** the same address → `identity_check` = `directory_match`, `identity_url` = that page. Go to Step 2.
- A page you opened shows a closed sign → reject `closed`.
- Otherwise go to 1c.

**1c. (No phone search.)** Searching the phone number never returned the business in three rounds of testing, so don't do it. If 1b gave no match, you may open **one more** 1b result that passes the same opening rule. Then go to 1d.

**1d. Facebook, last.** If `facebook` is filled, Facebook isn't skipped (rule 9), and you have a page open left, open it.
- It shows the same name and the same phone digits → `identity_check` = `facebook_phone_match`, `identity_url` = that page. Go to Step 2.
- It shows a different name → add `observed: facebook page is <name>` to `notes`.
- A wall → write `fb_wall` in `notes`.

**Still no `identity_check`** → reject `not_confirmed_online`.

**Stale check.** If the `website` on record failed in 1a (dead, parked, expired, coming soon, or another business) **and** the only match is `directory_match`, keep the row only if the directory page shows something dated **2025 or later** about this business (a review, an "updated" date, a post or a photo date). Otherwise reject `not_enough_evidence` and write `stale_after_dead_site` in `notes`.

**Address differs.** If the match was on the phone digits but the page shows a different street, keep the match and write `site shows address: <street as written>` in `notes` (never change `street`).

**Chain check, on any page that is this business's own (own website, booking profile, Facebook):** it lists more than 3 locations, or says franchise, "franchise opportunities", "a <brand> company" or "independently owned and operated" (a franchise phrase) → reject `franchise_or_chain`.

## Step 2 · The phone (every row that reached this step)

- `identity_url` shows the same phone digits:
  - `website_match`, `booking_profile_match` or `facebook_phone_match` → `phone_source_url` = `identity_url`, `phone_verification` = `first_party_page`.
  - `directory_match` or a 1c match → `phone_source_url` = `identity_url`. Leave `phone_verification` as it is.
- `website_match` from the **website on record** (1a), and the site shows a different number as its own (in the header, footer contact block, contact page, or a `tel:` link next to the business name):
  - The site's number is toll-free and the site shows no brand or network name → keep `phone`, write `site shows toll-free <number>` in `notes`.
  - The site's number is toll-free and the site shows a brand or network name → reject `franchise_or_chain`.
  - Otherwise → write `data listed <old phone>` in `notes`, put the site's number in `phone` as `(617) 123-4567`, `phone_source_url` = that page, `phone_verification` = `first_party_page`, `phone_conflict` = `yes`.
- `website_match` from a site found in 1b or 1c (matched on the address) that shows a different number → keep `phone`, set `phone_conflict` = `yes`, write `site found by search shows <number>` in `notes`.
- The site shows no phone at all → leave `phone_source_url` blank and write `site shows no phone` in `notes`.
- A number inside another business's ad, credit, testimonial or footer is never this business's phone. A site that loads a call-tracking script (ServiceTitan, CallRail) may show a tracking number: prefer the number printed next to the street address.
- Never take a phone number from a search result.

## Step 3 · Offer checks

Follow your offer's section below.

## Step 4 · Tier (apply exactly)

A need **counts** when its `need_N`, `need_N_quote` and `need_N_url` are all filled. A need is **confirmed** when it counts and its quote does **not** start with `data:`.
- **Tier A:** both needs confirmed; `phone_source_url` filled; `identity_check` is `website_match`, `booking_profile_match` or `facebook_phone_match`; no `quote_unverified` in `notes`. Events also need `days_until` between 14 and 61 and `gap: strong` in `notes`.
- **Tier B:** at least one need confirmed, `phone` filled, **and** `phone_source_url` filled with a page you opened that shows those phone digits. A match through one staff member's personal profile ("Jose @ Family Barber Shop") is not a match for the business: keep looking, or reject `not_confirmed_online`.
- Neither → reject `not_enough_evidence` (write `only data: needs` in `notes` if that's why).
- Kept rows: `verify_status` = `kept`, `tier` = `A` or `B`, `next_action` = `call` (unless your offer says otherwise), `verified_at` = today's date. Leave `score` blank.

## Step 5 · Opener

Fill `opener` from your offer's templates, using only values from this row. Use the first template whose condition fits. Don't add compliments or claims.

## Self-check (kept rows only), before each batch

For every **kept** row in the batch:
1. `identity_url` and `phone_source_url` are pages you opened in this run.
2. Every quote that isn't `observed:` or `data:` is on its page, word for word.
3. `identity_check`, `identity_url`, `phone_source_url`, `tier` and `opener` are filled, and at least one need is confirmed.
4. No column from hard rule 12 was changed.
If a kept row fails and can't be fixed from what you already read, move it to the rejected list as `not_enough_evidence`.

## Output and pace (follow exactly)

- **Work in batches of 25 rows.** After every 25 rows (or at the end of your slice), send **one reply** with:
  1. A CSV code block of the **kept rows only**, with exactly the input columns in the input order, every field in double quotes. Put the header line only in your first batch.
  2. A second code block listing every **rejected** row as one line: `lead_id,reject_reason` (no other columns).
  3. One line: `BATCH n: rows <first ID>–<last ID>, x kept (A=a, B=b), y rejected. Next: <next ID>.`
  4. The last line, exactly: `Reply c to continue.`
- When Andrew replies `c` (or "continue"), start the next batch at the next ID **without repeating anything**. Never re-check a row you already reported.
- **There is no limit on kept rows.** Stop only at the **last ID of your slice** or at **6:30 a.m. Eastern on Tuesday December 1, 2026**, whichever comes first. If time runs out mid-batch, report the finished rows of that batch.
- **Speed:** read each page once. Don't save pages to files or folders, don't retry a page that failed, and don't explain your reasoning between rows. Only the batch reply is shown.
- At the very end, send a run note of 5 lines or fewer: rows processed, kept (A/B), rejected by reason, pages that wouldn't open.
