# Round-3 Grok bots · how to run them

**What each bot does:** it confirms real businesses from its own 100-row file and outputs the ones you can call. It never adds a business. In testing it ran about 0.45 minutes per row (4× faster than round 2) and kept 6–9 of every 10.

**Setup, one bot per row of the table below:**
1. New Grok bot → paste the whole `…-prompt.md` file as its instructions → attach the matching `…-slice-NN.csv`.
2. Send `Dry run`. It does 5 rows and replies with a kept-rows block, a rejected list and a BATCH line. Check that the business names and phone numbers match the CSV.
3. Send `Start`. Every 25 rows it replies and ends with "Reply c to continue." Reply `c` each time. It stops at its last ID or 6:30 a.m. ET.
4. Save each kept-rows block (copy, or download the CSV). Hand all of them to Claude in one go; Claude merges them, runs the morning check and puts them on the site.

**How many at once:** run as many as you can keep replying `c` to. 6–8 at a time works well. When a bot reaches its last ID, start a **new** chat with the next unused slice; don't reuse a chat for a second slice.

**Don't:** restart the round-2 retention bot (its remaining rows are in retention slices 1–4), or give two bots the same slice. Keep the round-2 missed-call bot running: it covers PHN-204–590, which isn't in any slice below.

## Bot table

| Offer | Bot | Paste | Attach | Rows | IDs | With website |
|---|---|---|---|---|---|---|
| Missed-Call Recovery | 1 | `missed_call_recovery-slice-01-prompt.md` | `missed_call_recovery-slice-01.csv` | 100 | PHN-591–PHN-714 | 100 |
| Missed-Call Recovery | 2 | `missed_call_recovery-slice-02-prompt.md` | `missed_call_recovery-slice-02.csv` | 100 | PHN-715–PHN-844 | 100 |
| Missed-Call Recovery | 3 | `missed_call_recovery-slice-03-prompt.md` | `missed_call_recovery-slice-03.csv` | 100 | PHN-846–PHN-966 | 100 |
| Missed-Call Recovery | 4 | `missed_call_recovery-slice-04-prompt.md` | `missed_call_recovery-slice-04.csv` | 100 | PHN-969–PHN-021 | 88 |
| Missed-Call Recovery | 5 | `missed_call_recovery-slice-05-prompt.md` | `missed_call_recovery-slice-05.csv` | 82 | PHN-023–PHN-185 | 0 |
| Customer Retention | 1 | `customer_retention-slice-01-prompt.md` | `customer_retention-slice-01.csv` | 100 | RET-231–RET-525 | 100 |
| Customer Retention | 2 | `customer_retention-slice-02-prompt.md` | `customer_retention-slice-02.csv` | 100 | RET-527–RET-797 | 100 |
| Customer Retention | 3 | `customer_retention-slice-03-prompt.md` | `customer_retention-slice-03.csv` | 100 | RET-799–RET-983 | 100 |
| Customer Retention | 4 | `customer_retention-slice-04-prompt.md` | `customer_retention-slice-04.csv` | 100 | RET-986–RET-1100 | 100 |
| Customer Retention | 5 | `customer_retention-slice-05-prompt.md` | `customer_retention-slice-05.csv` | 100 | RET-1101–RET-1236 | 100 |
| Customer Retention | 6 | `customer_retention-slice-06-prompt.md` | `customer_retention-slice-06.csv` | 100 | RET-1237–RET-1357 | 100 |
| Customer Retention | 7 | `customer_retention-slice-07-prompt.md` | `customer_retention-slice-07.csv` | 100 | RET-1358–RET-1480 | 100 |
| Customer Retention | 8 | `customer_retention-slice-08-prompt.md` | `customer_retention-slice-08.csv` | 100 | RET-1481–RET-1597 | 100 |
| Customer Retention | 9 | `customer_retention-slice-09-prompt.md` | `customer_retention-slice-09.csv` | 100 | RET-1598–RET-1697 | 100 |
| Customer Retention | 10 | `customer_retention-slice-10-prompt.md` | `customer_retention-slice-10.csv` | 100 | RET-1698–RET-1797 | 100 |
| Customer Retention | 11 | `customer_retention-slice-11-prompt.md` | `customer_retention-slice-11.csv` | 100 | RET-1798–RET-1897 | 100 |
| Customer Retention | 12 | `customer_retention-slice-12-prompt.md` | `customer_retention-slice-12.csv` | 100 | RET-1898–RET-1997 | 100 |
| Customer Retention | 13 | `customer_retention-slice-13-prompt.md` | `customer_retention-slice-13.csv` | 100 | RET-1998–RET-2097 | 100 |
| Customer Retention | 14 | `customer_retention-slice-14-prompt.md` | `customer_retention-slice-14.csv` | 100 | RET-2098–RET-2200 | 100 |
| Customer Retention | 15 | `customer_retention-slice-15-prompt.md` | `customer_retention-slice-15.csv` | 100 | RET-2201–RET-2300 | 100 |
| Customer Retention | 16 | `customer_retention-slice-16-prompt.md` | `customer_retention-slice-16.csv` | 100 | RET-2301–RET-2400 | 100 |
| Customer Retention | 17 | `customer_retention-slice-17-prompt.md` | `customer_retention-slice-17.csv` | 100 | RET-2401–RET-2500 | 100 |
| Customer Retention | 18 | `customer_retention-slice-18-prompt.md` | `customer_retention-slice-18.csv` | 100 | RET-2501–RET-076 | 61 |
| Customer Retention | 19 | `customer_retention-slice-19-prompt.md` | `customer_retention-slice-19.csv` | 100 | RET-078–RET-276 | 0 |
| Customer Retention | 20 | `customer_retention-slice-20-prompt.md` | `customer_retention-slice-20.csv` | 100 | RET-278–RET-476 | 0 |
| Customer Retention | 21 | `customer_retention-slice-21-prompt.md` | `customer_retention-slice-21.csv` | 100 | RET-478–RET-676 | 0 |
| Customer Retention | 22 | `customer_retention-slice-22-prompt.md` | `customer_retention-slice-22.csv` | 100 | RET-678–RET-876 | 0 |
| Customer Retention | 23 | `customer_retention-slice-23-prompt.md` | `customer_retention-slice-23.csv` | 30 | RET-878–RET-936 | 0 |
