## Your offer · Missed-Call Recovery

**Input:** `missed_call_recovery-candidates.csv` (plumbers, HVAC, electricians, garage doors, locksmiths, roofers and similar trades). **Output file name:** `missed_call_recovery_verified.csv`.

What Andrew sells: when the crew is on a job and nobody picks up, the caller phones the next company. He sets up one line so every missed call turns into a callback task. $750 for a new setup, about $500 to configure a phone system they already have.

The generator pre-filled some needs with quotes that start with `data:`. Step 3 replaces them where this run finds something better.

### Step 3 · Missed-Call checks

1. **Lead-generation listing → reject `lead_gen_site`** if `business_name` is only a town or street name plus a trade word (for example "Newton Plumber Pros", "Leonard St Plumbing", "Garage Door Repair Waltham"), and no page you opened shows a street address or a person's name for it.
2. **Not a trade → reject `not_a_trade`** if a page you opened shows the business is a supplier, store, manufacturer, wholesaler, property manager, fuel dealer, painter, cleaning company or school.
3. **Need 1, website rows** (`identity_check` = `website_match`): on the identity page or the home page, find a **sentence in the visible body text** that tells people to call ("Call us today for a free estimate", "Call now for 24/7 emergency service"). Buttons, menu labels, page titles and meta descriptions don't count. Found → `need_1` = `Books by phone`, `need_1_quote` = that sentence, `need_1_url` = that page. Not found → clear `need_1`, `need_1_quote`, `need_1_url`.
4. **Need 1, rows without an own website** (any other `identity_check`): `need_1` = `Calls are the main way in`, `need_1_quote` = `observed: searched "<business_name>" <city> MA, no own website in results`, `need_1_url` = the search URL you recorded in Step 1b.
5. **Need 2, website rows.** If the site shows a second office or branch address, "franchise", "a <brand> company", "authorized dealer" of a brand network, or more than 10 technicians or trucks → clear `need_2`, `need_2_quote`, `need_2_url` and write why in `notes`. Trade associations (for example "member of the Associated Locksmiths of America", NATE, PHCC, a chamber of commerce) don't count. Otherwise, if the site has a sentence naming the owner or "family owned" → `need_2` = `Owner-run`, `need_2_quote` = that sentence, `need_2_url` = that page. Otherwise leave the pre-filled `data:` need as it is.
6. **Existing tools (website rows):** a "Text us" button, an SMS number, a chat widget (Podium, Birdeye, Hatch, Broadly, ServiceTitan, Housecall Pro, Jobber) or "24/7 live answering" → write it in `existing_tools_seen`. Don't reject.
7. **Contact:** a page you opened names the owner or manager → `contact_name`, `contact_role`, `contact_source_url`.
8. **Tuesday hours:** a page you opened lists Tuesday (or a Monday–Friday range) → copy it into `tue_hours_local` as written. Ignore "open 24 hours" every day.

### Reject reasons (exactly these)

`suppressed` · `duplicate` · `closed` · `identity_mismatch` · `not_confirmed_online` · `franchise_or_chain` · `lead_gen_site` · `not_a_trade` · `not_enough_evidence`

### Category words for the opener

plumbing → plumbing · hvac_service → heating and cooling · electrician → electrical work · garage_door_service → garage doors · key_and_locksmith → locksmith work · roofing → roofing · appliance_repair_service → appliance repair · water_heater_installation_repair → water heaters · carpet_cleaning → carpet cleaning · septic_services → septic service · handyman → handyman work · auto_body_shop → auto body work · automotive_repair or automotive_service → auto repair. If `business_name` names a different trade than `category`, use the trade in the name.

### Opener templates

- Need 1 is `Calls are the main way in`: "Hi, this is Andrew. I found [business_name] listed for [category words] in [city] with just a phone number, so new customers have to reach you by phone. When you're on a job and can't pick up, what happens to that call?"
- Need 1 is `Books by phone`: "Hi, this is Andrew. I saw on your site that people call you for [category words] in [city]. When your crew is out on a job and nobody can pick up, what happens to that call?"
