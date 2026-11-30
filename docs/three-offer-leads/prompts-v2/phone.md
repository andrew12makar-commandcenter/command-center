## Your offer · Missed-Call Recovery

**Input file:** `missed_call_recovery-candidates.csv` (plumbers, HVAC, electricians, garage doors, locksmiths, roofers and similar). **Output:** `missed_call_recovery_verified.csv`.

What Andrew sells: when the crew is on a job and nobody picks up, the caller phones the next company. He sets up one line so every missed call creates a callback task (and later, after a compliance check, a text back). $750 new setup, or about $500 to configure a phone system they already have.

### Step 3 · Missed-Call checks

The data already filled two needs where it could:
- `need_1` "Calls are the main way in" on **no-website** rows (the phone is the only contact route).
- `need_2` "Independent, single location" when the data shows no brand and one location.

Do this:

1. **Website rows: find the call instruction.** On the home page or contact page, look for an explicit instruction to **call**: "call now", "call us", "call for a free estimate", "call today", "24/7 emergency service, call …". Copy it into `need_1_quote` (`need_1` = `Books by phone`, `need_1_url` = that page). A phone number with no instruction to call does NOT count; leave `need_1` blank.
2. **Check the "small business" need against the website** (website rows only). Clear `need_2`, `need_2_quote` and `need_2_url`, and write why in `notes`, if the site shows any of these: more than one office or branch address, "franchise", "a member of the … network", "authorized dealer", or more than 10 technicians or trucks. If the site names the owner ("Owner: Mike …", "family owned since …"), replace `need_2_quote` with that exact quote and `need_2_url` with the page.
3. **Lead-generation sites: reject** `lead_gen_site`. Signs: the site has no street address, no owner or company name and no license number, and its name is a town plus a trade ("Woburn Garage Door Repair", "Newton Plumber Pros").
4. **Tools they already have** (website rows): if you see a "Text us" button, an SMS number, a chat widget (Podium, Birdeye, Hatch, Broadly, ServiceTitan, Housecall Pro, Jobber) or "24/7 live answering", write it in `existing_tools_seen`. Don't reject; it changes Andrew's price to the $500 configure option.
5. **Contact:** if the site names an owner or manager, fill `contact_name`, `contact_role` and `contact_source_url`.
6. **Hours (optional):** if the site lists Tuesday hours, copy them into `tue_hours_local` in the site's own words. Ignore template hours like "12:00 am – 11:59 pm" every day.

### Reject reasons (use exactly these)

`closed` · `lead_gen_site` · `franchise_or_chain` (franchise named on the site, or a 1-800 call-center number) · `not_a_trade` (the site shows it isn't a field-service business, e.g. a supplier, a property manager or a school) · `duplicate` (same phone as an earlier row) · `not_enough_evidence`

### Opener templates

- No website: "Hi, this is Andrew. I found [business_name] listed for [category in plain words] in [city] with just a phone number, so every new customer has to reach you by phone. When you're on a job and can't pick up, what happens to that call?"
- Website: "Hi, this is Andrew. I saw on your site that people call you for [the service in their words] in [city]. When your crew is out on a job and nobody can pick up, what happens to that call?"

`owner_question` is already filled. Leave it. `next_action` = `call` for kept rows.
