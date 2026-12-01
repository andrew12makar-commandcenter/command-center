## Your offer · Missed-Call Recovery

**Input:** the attached slice file (plumbers, HVAC, electricians, garage doors, locksmiths, roofers, auto repair and similar trades). **Output file name:** `missed_call_recovery_verified.csv`.

What Andrew sells: when the crew is on a job and nobody picks up, the caller phones the next company. He sets up one line so every missed call turns into a callback task. $750 for a new setup, about $500 to configure a phone system they already have.

The generator pre-filled some needs with quotes that start with `data:`. They never count as confirmed. Step 3 adds confirmed needs.

### Before Step 1 · Lead-generation names

If `business_name` is only a town, neighborhood or street name plus trade words (ignore the, pros, experts, now, 24/7, llc), for example "The Newton Roofers", "Leonard St Plumbing", "Garage Door Repair Waltham", write `leadgen_suspect` in `notes`. Such a row can be kept only if a first-party page shows the same phone digits, the same address, **and** a person's name or a license number. Otherwise reject it `lead_gen_site` as soon as you know.

### Step 3 · Missed-Call checks

1. **Lead-generation site → reject `lead_gen_site`** if a page you opened has any of these: testimonials signed with placeholder names (Jane Doe, John Doe, John Smith, "Customer"); Lorem ipsum text; a testimonial or review that names a **different** company; counters showing "0" employees, jobs or years; or (locksmiths and garage doors) only a free email address (gmail, yahoo, outlook, hotmail) with no person's name and no license number.
2. **Not a trade → reject `not_a_trade`** if a page you opened shows the business is a supplier, store, manufacturer, wholesaler, property manager, fuel dealer, painter, cleaning company or school, **and** no page you opened says it installs, repairs or services.
3. **Need 1, own website** (`identity_check` = `website_match`): on the identity page or the home page, find a **sentence in the body text** that tells people to call. A sentence has at least 6 words and is not the whole text of a button, link or menu item ("Call us today for a free estimate on any repair." counts; a "Call Now" button doesn't). Found → `need_1` = `Books by phone`, `need_1_quote` = that sentence, `need_1_url` = that page. Not found → clear `need_1`, `need_1_quote`, `need_1_url`.
4. **Need 1, no website at all** (the input `website` column was **blank** for this row, and the identity is not `website_match`): `need_1` = `Calls are the main way in`, `need_1_quote` = `observed: searched "<business_name>" <city> MA, no own website in results`, `need_1_url` = the search URL you recorded in Step 1b. If the input `website` was filled but failed in 1a, **don't** use this need: leave the pre-filled `data:` need as it is.
5. **Need 2, own website.** If the site shows a second office or branch address, "franchise", "a <brand> company", "authorized dealer" of a brand network, or more than 10 technicians or trucks → clear `need_2`, `need_2_quote`, `need_2_url` and write why in `notes`. Trade associations (for example "member of the Associated Locksmiths of America", NATE, PHCC, a chamber of commerce) don't count. Otherwise, if the site has a sentence or heading naming the owner or founder, or saying "family owned" → `need_2` = `Owner-run`, `need_2_quote` = that text, `need_2_url` = that page. Otherwise, if the site's contact or home page lists **exactly one** street address and no other locations → `need_2` = `Independent, single location`, `need_2_quote` = `observed: <that page> lists one address (<the street as written>) and no other locations`, `need_2_url` = that page. Otherwise leave the pre-filled `data:` need as it is.
6. **Existing tools (own website):** a "Text us" button, an SMS number, a chat widget (Podium, Birdeye, Hatch, Broadly, Housecall Pro, Jobber) or "24/7 live answering" / "live phone technician" → write it in `existing_tools_seen` and add `answering_already_covered` to `notes` (Andrew calls these last). A call-tracking script → write `call tracking: <vendor>`. Don't reject.
7. **Contact:** a page you opened names the owner, founder or manager, with the name and the role in the same sentence → `contact_name`, `contact_role` (as written), `contact_source_url`.
8. **Tuesday hours:** a page you opened lists Tuesday, or a day range that includes Tuesday → copy it into `tue_hours_local` as written. Ignore "open 24 hours" every day.

### Reject reasons (exactly these)

`suppressed` · `duplicate` · `closed` · `not_confirmed_online` · `franchise_or_chain` · `lead_gen_site` · `not_a_trade` · `not_enough_evidence`

### Category words for the opener

plumbing → plumbing · hvac_service → heating and cooling · electrician → electrical work · garage_door_service → garage doors · key_and_locksmith → locksmith work · roofing → roofing · appliance_repair_service → appliance repair · water_heater_installation_repair → water heaters · carpet_cleaning → carpet cleaning · septic_services → septic service · handyman → handyman work · auto_body_shop → auto body work · automotive_repair or automotive_service → auto repair. If `business_name` names a different trade than `category`, use the trade in the name.

### Opener templates (use the first that fits)

1. `need_1` = `Calls are the main way in` (only possible when the input website was blank): "Hi, this is Andrew. I found [business_name] listed for [category words] in [city] with just a phone number, so new customers have to reach you by phone. When you're on a job and can't pick up, what happens to that call?"
2. `need_1` = `Books by phone`: "Hi, this is Andrew. I saw on your site that people call you for [category words] in [city]. When your crew is out on a job and nobody can pick up, what happens to that call?"
3. Any other kept row: "Hi, this is Andrew. I found [business_name] for [category words] in [city]. When your crew is out on a job and the phone rings, who picks it up?"
