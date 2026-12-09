# Medical Services leads

Greater Boston physician practices, med spas and cosmetic practices whose site is missing, dead, parked, directory-only or outdated. Grade A is the strongest evidence, B is good, C is weaker (often a single-source phone). Chiropractic rows stay in the list (115) and the Lead Intake card can filter them.

## What is loaded

The call list is a file, same as Missed-Call Recovery and Customer Retention:

- Source (not edited by the importer): `docs/medical-services/med-leads-cleaned.csv` (632 rows).
- Personalization the importer reads: `docs/medical-services/personalization.csv`.
- Call list the app reads: `docs/three-offer-leads/final/medical_services-import.csv`.

`docs/medical-services/reference/outdated-audit.csv` records which "outdated" rows were rechecked. It is not imported. The cleaned source already drops the false positives.

Rebuild the call list from the source. Running it again with the same source writes the same bytes. It does not open the other offer files and it does not connect to Supabase.

```sh
node --experimental-strip-types scripts/import-medical-leads.mjs
```

Phones are copied from the source. The script wording lives in `lib/medical-leads.ts`. Blanks are filled from `docs/medical-services/personalization.csv` (clinic name, doctor last name, competitor). Rerun the importer after editing either file. It rewrites only the Medical Services call list. It does not open the other offer files and it does not write call status or notes.

The clinic name drops legal suffixes (LLC, PC, Inc, and the same kind of ending). A DBA uses the trade name. Dr. [Last Name] is used when a doctor is already in the practice name, or when that lead's row in the personalization file names one. Otherwise a physician or chiropractor is greeted with "Hi, Doctor," and a med spa or other non-physician business with "Hi there,". Ask for stays blank unless a name is already in the practice name or the personalization file has a doctor, with the source label beside it ("named in the practice name" or "NPI registry"). No phone is filled in from anywhere else.

The closing names another practice only when the personalization file has one. That file is filled by `scripts/resolve-medical-personalization.mjs` from the NPI registry and, when a practice site loads, from the site. A competitor is another active practice of the same kind in the same town, preferably one that is not already on this list. When none is found, the line says "other practices nearby". The importer only reads the file. The script does not quote a price.

## Call notes in the database

Lead Intake saves call status and notes in Supabase `offer_lead_call_status`, keyed by offer + lead id. Medical rows use offer `medical_services` and ids `MED-0001` through `MED-0632`.

Production still has a check constraint that allows only the original three offers until this migration is applied once, by hand, in the Command Center Supabase project:

`supabase/migrations/0012_medical_services_offer.sql`

It adds `medical_services` and leaves every existing row, including Event Promotion, in place. This repo change does not run it. Until it is applied, the lists still open and a save for a medical lead is rejected by the database. Missed-call and retention saves are unchanged either way.
