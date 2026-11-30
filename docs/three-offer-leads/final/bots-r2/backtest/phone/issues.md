# Back-test: 1-missed_call_recovery-bot-prompt.md, rows 1-10 (PHN-004 to PHN-030)

Run 2026-11-30. I acted as the bot and followed the prompt literally. Searches ran through the agent web-search tool, not DuckDuckGo. They are still recorded as `duckduckgo.com/?q=` URLs, as the prompt's Definitions require. Pages were fetched raw with curl: visible text, `tel:` links and `"telephone"` JSON. I did not contact or submit anything.

## (a) Counts

| | Count | Rows |
|---|---|---|
| Kept Tier A | 1 | PHN-024 |
| Kept Tier B | 4 | PHN-012, PHN-016, PHN-022, PHN-030 |
| Rejected `not_confirmed_online` | 4 | PHN-004, PHN-018, PHN-020, PHN-028 |
| Rejected `franchise_or_chain` | 1 | PHN-008 |
| Other reject reasons | 0 | |

- Facebook walls: 0. No row reached 1d with a `facebook` value. PHN-012 has one, but it matched in 1a.
- Phone search (1c) never found a qualifying result in 4 of 4 tries.

## (b) Kept rows: right business and right number

- **PHN-012 Cherkas Home Improvement (B).** https://www.cherkashomeimprovement.com/ shows the name in the footer and the logo, "831 Beacon Street, Suite 208 Newton Centre, MA 02459", and tel:(617) 599-7728, all matching the row. The owner comes from https://www.cherkashomeimprovement.com/handyman-brookline-newton-ma ("Philip Cherkas, Owner").
- **PHN-016 Tbros / Trethewey Brothers (B).** https://www.tbros.com/ shows "TRETHEWEY BROTHERS, INC", "BOSTON OFFICE 4280 Washington Street Roslindale" and tel:6173253283, all matching the row.
- **PHN-022 HVAC Industries (B).** https://hvacinds.com/ shows "Address : 85 Franklin St. Needham, MA 02494" and "Phone : 617-208-8812", both matching. The site looks stale: © 2021 and blog posts from 2018 to 2020.
- **PHN-024 Wheaton Electrical Service (A).** https://wheatonelectric.com/ shows "47 Athletic Field Rd Waltham, MA 02451 (781) 899-7710", matching the row. It also shows Master License A7515.
- **PHN-030 Lockwiz Locksmith (B).** https://lockwizlocksmith.com/ shows "205 Lexington St, Waltham, MA 02452" and tel (617) 676-0066, matching the row.

### Wrong-keep risks

1. **PHN-030 Lockwiz (high).** This has the classic locksmith lead-gen pattern: a gmail.com address, counters reading "0 Employees" and "0 Years Of Experience", and a testimonial that says "until I called unlock", which looks copied from another company's site. The only identity proof is the site itself. No rule caught it, because Step 3.1 checks only for placeholder names and Lorem ipsum.
2. **PHN-016 TBros (offer fit).** The identity is solid. But the site advertises a "24/7 Live Phone Technician" and two offices, and a review mentions "central dispatch". The pitch assumes nobody picks up, so this is a weak prospect. The prompt still keeps it as Tier B, because `existing_tools_seen` never affects tier.
3. **PHN-024 Wheaton (contact).** The only contact on record is "founded by Stephen Wheaton in 1971". The prompt puts the founder in `contact_name`, so Andrew may ask for someone who no longer runs the company. The role "founder" is my wording; the page says "founded by".
4. **PHN-022 (stale).** The site was last updated around 2021. The phone and address match, but nothing shows the business is active in 2026.

### Openers

Each opener makes only claims the site supports. The "people call you" lines for PHN-016, PHN-024 and PHN-030 rest on the quoted call sentences.

## (c) Prompt defects and replacement wording

1. **Placeholder sites are not covered (PHN-004).** factoryautoservice.com is a GoDaddy "Launching Soon" page that shows the same name. The literal path is "Neither a phone nor an address → keep `website`". That leaves a non-site in `website`.
   Replace: "It doesn't load, didn't render, is parked, is for sale, **says 'coming soon' or 'launching soon' or is a builder template with no services listed**, redirects to another business, or shows a different name → clear `website`…"
2. **One-word and generic names match unrelated businesses (PHN-018, PHN-020, PHN-028).** Under the same-name rule, "Beck Co. Llc" becomes `beck`, which matches "Beck Bode LLC" (a financial adviser). The 1b open filter, "title or URL contains a word of the prepared business name", let me open pages for Beck Bode, D. Beck Company, generic "Electrical" pages, and anything with "Murphy" or "Taylor". That wastes 2 of the 4 page opens on wrong businesses. A weaker model might also accept "Beck Bode" as the same name if the phone search had helped.
   Replace the 1b filter: "Open a result only if its title or URL contains **every** word of the prepared business name, **or** its summary shows the row's phone digits or street number and street name."
   Add to Same name: "If the prepared name has only one word, or every word is a trade word (electric, plumbing, heating, roofing, auto, service, work, home, improvement), the name alone never matches. Require the same phone digits or the same address as well."
3. **Phone search (1c) is wasted with this search tool.** All 4 quoted phone searches returned unrelated hospital, university and law-firm pages. The engine ignores the quotes. That is 4 of the 10 searches in this sample.
   Replace: "Search the phone in the two forms `\"617-922-4913\"` and `\"(617) 922-4913\"` in one query joined by OR. If no result's title, URL or summary shows the digits, open nothing, write `observed: phone search found no page naming this business`, and go to 1d."
   Alternatively, drop 1c and give the budget to 1b.
4. **The chain check catches multi-office independents (PHN-008).** MasterCraft says "Family-Owned Since 1986" and lists 4 offices. The rule "lists more than 3 locations" rejects it as `franchise_or_chain`, while TBros, with 2 offices, passes. The rule doesn't say whether service-area town lists count as "locations". MasterCraft also lists more than 20 service towns.
   Replace: "it lists more than 3 **street addresses for its own offices or shops** (service-area town lists don't count)…". If Andrew wants multi-office family firms, use `>5`. Either way, also say: "A business that lists 2-5 offices and says family owned is not a chain. Clear need_2 instead."
5. **Need 1 wording: "tells people to call".** PHN-012's home page says "That's the perfect time to contact Cherkas Home Improvement." PHN-022's says "Contact us now for more information!" I did not count "contact"; a weaker model might.
   Replace: "a sentence in the body text **containing the word "call" (or "phone us"/"give us a ring")** addressed to the reader. "Contact", "reach out" and "fill out the form" don't count."
6. **Need 2 doesn't say which pages to read.** Need 1 says "the identity page or the home page". Need 2 says only "the site", so it's unclear whether to open the About page. For PHN-012 I guessed `/about` and got a 404, which wasted an open. The real About page was `/handyman-brookline-newton-ma`.
   Replace: "Need 2: read the identity page and the home page. If neither names an owner, open the page linked from the menu item labelled About, Our Company, or Our Story (one page open). Open only URLs you see as links on a page you opened; never type a guessed URL."
7. **"authorized dealer" is too literal (PHN-022).** The page says "As your local Carrier Elite Deal[er]". That is a brand network, but not the exact phrase, so need_2 stayed Owner-run.
   Replace: "…'authorized dealer', 'elite dealer', 'factory authorized', 'premier dealer', or '<brand> dealer'…"
8. **Contact role "as written" conflicts with founder sentences (PHN-024).** "founded by Stephen Wheaton in 1971" has no role noun.
   Replace: "…names the owner, founder or manager… If the page gives only a founding year more than 20 years ago and no current owner, leave `contact_name` blank and write `observed: founder <name> (<year>), current owner not named`."
9. **Lead-gen check is too narrow for locksmiths (PHN-030).**
   Add to Step 3.1: "…or a testimonial names a different company, or (for `key_and_locksmith`) the only email is a free address (gmail, yahoo, outlook) **and** no page you opened shows a person's name or a license number → reject `lead_gen_site`."
10. **Phone-answering tools don't affect tier (PHN-016).**
    Add to Step 4: "If `existing_tools_seen` contains '24/7 live answering', a live phone technician, a call center, or 'dispatch', the row can be at most Tier B and `notes` gets `answers_live`."
    Or reject it: "→ reject `not_enough_evidence` with `notes` = `already answers live`." You choose.
11. **Same name and phone at a different address (PHN-028).** Checkbook shows "Taylor & Murphy, 781-893-3544" at 22 Sunnyside Ave, Arlington; the row says 188 Lexington St, Waltham. A directory match needs all three, so the row is rejected. That's probably the right business after a move, and the rule is safe as is. But the `oil` domain suggests a fuel dealer, and the not-a-trade check never ran.
    Optional addition to 1b: "Directory listing with the same name and phone but a different address → add `observed: directory shows <address>` and continue; it never confirms identity."
12. **Ampersands in search URLs.** "Taylor & Murphy" breaks the `?q=` URL.
    Add: "Replace `&` with `%26` and `#` with `%23` in the recorded search URL."
13. **`verified_at` on rejected rows is undefined.**
    Add: "Rejected rows: `verified_at` = today's date too" (or "blank").
14. **Should a rejected row keep `identity_check`?** The chain check is placed after 1d, but it fires on a page found in 1a (PHN-008). The prompt doesn't say whether the row keeps `identity_check`/`identity_url` once rejected.
    Add: "When a row is rejected after an identity match, keep `identity_check` and `identity_url` as evidence."
15. **Redirected home URLs.** tbros.com redirects to www.tbros.com. Should `identity_url` be the typed URL or the final one?
    Add: "Record the URL shown in the address bar after any redirect, and use that same string everywhere."
16. **`website_match` with `need_1` blank produces Tier B on owner text alone (PHN-012, PHN-022).** This works as written. Note that a site with a form-first CTA gets the generic opener template 3, which is the intended behaviour.

## (d) Pages that failed to load or render

| Site | Kind | Result |
|---|---|---|
| allelectricworks.com | own site | JS-only shell, 8 words |
| beckcomass.com | own site | Squarespace "Website Expired" |
| taylorandmurphyoil.com | own site | 301, then timeout; WebFetch reported an expired certificate |
| lantern.llc/b/… (both URLs) | directory | 404 |
| environmental-expert.com | directory | Cloudflare "Just a moment…" (403) |
| cherkashomeimprovement.com/about | own site | 404, from a URL I guessed (see c6) |

Checkbook.org, Procore and fintrx rendered fine. No Facebook page was opened.
