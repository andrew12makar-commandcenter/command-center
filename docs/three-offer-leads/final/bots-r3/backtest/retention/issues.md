# Retention slice 01 backtest: first 10 rows (RET-231 to RET-259)

Run by Claude acting as the Grok bot, first message `Start`. Research only: nobody was contacted and no booking was started.
Wall clock: start 2026-11-30 22:13:56 EST, end after row 10 at 22:18:22 EST. That is 4.4 min for 10 rows, about 0.45 min per row, not counting writing the output.
Tools: 3 web searches, and about 17 page opens (curl of the raw HTML, which covers visible text, `tel:` links and the `"telephone"` field; WebFetch was used twice to check rendering).

## Minutes per row (from `date` stamps between rows)

| Row | Min | Outcome |
|---|---|---|
| RET-231 Kenneth Wildes Hair Salon | 1.0 (includes setup) | kept A |
| RET-233 Gray Brothers Auto Detailing | 0.3 | kept A |
| RET-237 Christine's Day Spa & Electrolysis | 0.2 | kept A |
| RET-239 Sofia Nails & Spa | 0.3 | kept A |
| RET-241 Vaiani & Clarke Salon | 0.8 | rejected `not_enough_evidence` |
| RET-243 Sage Massage Therapy And Skin Care | 0.2 | kept A |
| RET-245 Station Row | 0.25 | kept A |
| RET-247 CoCo Nails and Spa | 0.2 | kept A |
| RET-249 Mandala Massage Center | 0.65 | kept B |
| RET-259 Dogish | 0.55 | kept B |

Rows that needed a search (1b) took 3 to 4 times longer than rows where the website on record matched.

## Counts

Kept 9 (Tier A = 7, Tier B = 2). Rejected 1 (RET-241, `not_enough_evidence`).

## Kept rows: why each is right

- **RET-231 Kenneth Wildes / K/W Salons**: a hair salon in Needham Heights. **Business:** it offers precision cutting and styling, and clients come back regularly. **Opener:** every "Book Now" on kwsalons.com links to kwsalons.salontarget.com, so "you take bookings through Salontarget" is true. **Number:** the home page footer and the contact page print "Phone: 617-964-2077" at the row's address, 33 4th Avenue.
- **RET-233 Gray Brothers / Gray's Auto Detailing**: hand washing and detailing. **Opener:** the site has no booking link; the only call to action is "Call us" (a `tel:` link), so "I didn't find online booking" is true. **Number:** a `tel:6175154703` link plus "Phone: 617-515-4703 – Ryan". **Risks:** the site shows 230 Needham St, not 244, and calls itself "Gray's", not "Gray Brothers". The opener says "Gray Brothers Auto Detailing", which may sound slightly off to whoever answers.
- **RET-237 Christine's Day Spa**: facials, massage and electrolysis, and the owner is named on the site. **Opener:** the home page has no booking link (there is a Wix "Stay in touch" form, but no booking), so "didn't find online booking" is true. **Number:** "617-928-0811" sits next to 1280 Centre Street on the home page.
- **RET-239 Sofia Nails & Spa**: a nail salon (gel refills every 2 to 3 weeks). **Opener:** a Fresha `/a/` profile with Book buttons, marked "Verified business by Fresha", so "bookings through Fresha" is true. **Number:** the page source's `"telephone": "+1 857-389-4068"` matches, and the page shows the same address. **Note:** the number appears only in the source, not as visible text.
- **RET-243 Sage Massage & Skin Care**: massage and facials. **Opener:** five "Book" buttons link to vagaro.com. **Number:** "(617) 833 - 9317" is shown twice on the home page. **Risk:** the site shows 438-442 Lexington St, not 1349 Centre St; it has probably moved, and the phone matches.
- **RET-245 Station Row**: a hair salon whose owner, Matthew Carlson, is named on the site. **Opener:** "Book Newton" links to go.booker.com. **Number:** a `tel:617-796-0123` link. It has 2 locations (Newton and Provincetown), so it is not a chain.
- **RET-247 CoCo Nails and Spa**: manicures, pedicures and waxing. **Opener:** "Book Now" links to book.squareup.com/appointments, so "Square" is true. **Number:** "(617) 969-0406" is next to 1175 Walnut Street. **Note:** the site is on wixsite.com, a free host that the "own website" definition excludes. Rule 1a still matched it, because 1a never applies that definition (see issue 2).
- **RET-249 Mandala Massage Center (Tier B)**: **Business:** a massage center. **Opener:** the website is dead and the search found no booking page, so "didn't find online booking" is literally true. **Number:** only an unclaimed Birdeye directory listing, where the source `"telephone"` field shows (617) 965-5535 with the same address. **This is the most likely wrong keep:** the website on record is a blank parked lander, the newest reviews are 16 to 21 years old, and the listing is unclaimed. Nothing says "closed", so the rules force a keep.
- **RET-259 Dogish (Tier B)**: dog grooming in Newtonville, and it sells packages. **Opener:** opener 4 is neutral and true. **Number:** the source `"telephone"` field on the home page; the grooming page prints "(617) 580 – 9945". **Note:** the actual tool, Mangomint, is linked from the grooming page, but rule 3.2b only looks at the home page, where "Schedule grooming services" points to the site's own domain. So the row ended up `own_site`, with no price_path and no need_2 (see issue 4).

## Ambiguous, contradictory, wasteful or guess-forcing rules (with replacement wording)

1. **Rule 5's 50-word cutoff rejects complete one-page sites.** vaianiclarke.com shows the name, address, phone and an "Online Booking" link (stxcloud) in 18 words. Read literally, it "didn't render", which led to clearing the website, a search, a directory match, and a reject for `only data: needs`. That is a real, bookable salon thrown away.
   Replace with: "A page **didn't render** if its visible text has no business name, phone or address and is under about 50 words (only a title, 'enable JavaScript', 'Loading…', an error). A short page that shows the name with the phone or address **did render**: use it for matches and links, but don't use it to say something is missing."
2. **1a never checks the "own website" definition, but Step 3 depends on it.** A free-host site on record (wixsite) can produce a `website_match` in 1a, and then 3.2b ("Own website: …") technically doesn't apply. That leaves `none_found` and a **false** opener ("I didn't find online booking") on a site with a Square Book button. I guessed that it counts as own.
   Add to 3.2: "For Step 3, the site that gave `website_match` counts as the own website, even on a free or builder host."
3. **The phone may come only from the `"telephone"` field.** Rule 6 allows it, and that is how Tier A was reached for RET-239 (Fresha) and Tier B for RET-249/259. It's fine, but say so explicitly so nobody second-guesses it: "A number in the page source's `"telephone"` field counts as the page showing it."
4. **`own_site` has no price_path and no need_2.** Rule 3.2 maps a domain to 500, phone_only/none_found to 750, and unknown to blank. `own_site` is unmapped, and 3.3 has no `own_site` branch, so the row loses a need. Also, an own-domain "Book"/"Schedule" link often just points to an internal page that links the real tool (Dogish → Mangomint).
   Replace 3.2b's own-domain branch with: "If the address is on the business's own domain and you have a page open left, open it; if it has a Book link to another domain, use that domain. Otherwise `booking_tool` = `own_site`, `price_path` = `500_existing_tool`, `need_2` = `No visible follow-up` checked on the home page as for a booking domain."
5. **The template quote "clients book only through <tool>" can be false.** Sofia's Fresha page doesn't say Fresha is the only channel. Replace with: `observed: no own website found; booking profile on <tool name>`.
6. **There is no guard against old or abandoned businesses.** RET-249 has a dead site, 16-year-old reviews and an unclaimed listing, and it is kept as Tier B. Add to Step 1: "A `directory_match` is not enough when the website on record failed to load: reject `not_confirmed_online` unless an opened page shows activity dated 2025 or later (a review, a post or a copyright year)."
7. **The address doesn't need to match when the phone does,** and there is no note for it. RET-233 (230 vs 244 Needham St) and RET-243 (Lexington St vs Centre St) are kept with the old `street` and an unchanged column. Add: "If the identity page shows a different street address, write `site shows address <address>` in `notes`." (I did this voluntarily.)
8. **"redirects to another business" is unclear.** graybrothersautodetail.com redirects to graysautodetailingllc.com, which has the same phone and a name that passes the same-name test. I treated that as the same business. Replace with: "redirects to a domain whose page fails the same-name test".
9. **The 3.2b label match is too broad.** "Book Review: …" blog links on dogish.com contain "book". Restrict it to labels that are a button or link whose label **starts with** Book, Schedule, Appointment or Reserve, or equals 'Online Booking'.
10. **The Need 1 service list doesn't cover verb forms.** K/W's only listed service is "precision cutting and styling services"; "cutting" isn't literally "cut". I accepted it. Add: "Word forms count (cutting = cut, waxing = wax, grooming = groom)."
11. **"One more page linked from the home page as Services, Menu or Pricing" is label-literal.** Dogish's services page is labelled "Grooming". I opened it. Replace with: "a page linked from the home page menu that lists services or prices (whatever its label)".
12. **The search URL format breaks on `&`.** `https://duckduckgo.com/?q="Sofia+Nails+&+Spa"+Newton+MA` is not a working URL, and the bot's search tool may not be DuckDuckGo at all. Say: "URL-encode the query (`&` → `%26`, `"` → `%22`)", and ask the bot to record the search engine actually used.
13. **The search query uses `business_name` verbatim, including junk.** `"Vaiani & Clarke Salon- Newton, MA"` in quotes is a bad exact-match query. Replace with: "Search `"<business_name with any trailing ' - <town>, MA' or '- <town>' removed>" <city> MA`."
14. **Opener uses `business_name` even when the site's name differs** ("Gray Brothers" vs "Gray's"). Add: "If `notes` has `observed: name on page is <name>`, use that name in the opener."
15. **Wasteful:** the 1a contact-page open on RET-231 wasn't needed, because the home page footer had the phone and address. Reword 1a: "find the phone and street address anywhere on the page, **including the footer**; open the contact page only if neither appears."
16. **The batch size of 25 doesn't fit a 10-row stop.** That is fine here, but the BATCH line format assumes full batches. Add: "a partial batch uses the same line."

## Output format

It was easy to follow: the exact header, every field quoted, the separate rejected block, and the BATCH line are all unambiguous, and generating them from a script matched the header byte for byte. The only friction: kept rows are very wide (52 columns), and long booking URLs with tracking tokens (Square `rwg_token`) bloat the block. Suggest "strip query strings from `booking_url`".
