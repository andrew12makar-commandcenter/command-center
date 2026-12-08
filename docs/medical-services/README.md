# Medical Services leads

Greater Boston physician practices, med spas and cosmetic practices whose site is missing, dead, parked, directory-only or outdated. Grade A is the strongest evidence, B is good, C is weaker (often a single-source phone). Chiropractic rows stay in the list (115) and the Lead Intake card can filter them.

## What is loaded

The call list is a file, same as Missed-Call Recovery and Customer Retention:

- Source (not edited by the importer): `docs/medical-services/med-leads-cleaned.csv` (632 rows).
- Call list the app reads: `docs/three-offer-leads/final/medical_services-import.csv`.

`docs/medical-services/reference/outdated-audit.csv` records which "outdated" rows were rechecked. It is not imported. The cleaned source already drops the false positives.

Rebuild the call list from the source. Running it again with the same source writes the same bytes. It does not open the other offer files and it does not connect to Supabase.

```sh
node --experimental-strip-types scripts/import-medical-leads.mjs
```

Phones are copied from the source. The Ask for column stays blank unless a person's name is already in the business name next to a Dr, MD, DO or DC title. That label is "named in the practice name", not "owner". No owner, manager or phone is filled in from anywhere else.

The per-lead script is generated from `website_status` (no site, not loading, parked, directory only, or outdated). Edit the wording in `lib/medical-leads.ts` and rerun the importer. Andrew can change it whenever the pitch changes. The script does not quote a price.

## Call notes in the database

Lead Intake saves call status and notes in Supabase `offer_lead_call_status`, keyed by offer + lead id. Medical rows use offer `medical_services` and ids `MED-0001` through `MED-0632`.

Production still has a check constraint that allows only the original three offers until this migration is applied once, by hand, in the Command Center Supabase project:

`supabase/migrations/0012_medical_services_offer.sql`

It adds `medical_services` and leaves every existing row, including Event Promotion, in place. This repo change does not run it. Until it is applied, the lists still open and a save for a medical lead is rejected by the database. Missed-call and retention saves are unchanged either way.
