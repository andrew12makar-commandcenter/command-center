# Event Promotion archive

Event Promotion was the third Lead Intake card (Missed-Call Recovery, Customer Retention, Event Promotion). On 2026-12-08 that card was replaced by Medical Services. The call list, the 200 discovered events, and the code that rendered them were kept so the work can be put back.

Nothing in this change deletes Event Promotion rows from Supabase. `offer_lead_call_status` and `offer_lead_call_status_history` still allow `offer = 'event_promotion'`. Migration `0012_medical_services_offer.sql` only adds `medical_services` to the allowed list. It does not update or delete existing rows.

## Where it lives

| What | Where |
| --- | --- |
| Pre-change code and data, exact | Git tag `archive/event-promotion-2026-12` on commit `c6ea2588d392327e0749763b57d117de043387ad` |
| 200 discovered events | `archive/event-promotion/data/event-intake.csv` |
| Event call list (header only; none were phone-verified) | `archive/event-promotion/data/event_promotion-import.csv` |
| Discovery instructions and metrics | `archive/event-promotion/data/event-intake-instructions.txt`, `archive/event-promotion/data/event-intake-metrics.json` |
| Research notes, bot prompts, collector | Still under `docs/three-offer-leads/` (not deleted) |
| Call-list evaluation for an `event_promotion` row | Still in `lib/offer-leads.ts`. The offer is in `OFFERS` and `ARCHIVED_OFFERS`, and is left out of `CALL_LIST_OFFERS`, which is what the Lead Intake cards render |
| Saved call notes, if any were recorded in production | Supabase tables `offer_lead_call_status` and `offer_lead_call_status_history`, key `event_promotion` + lead id. Not copied out of the database by this change |

The tag is the full restore point. The files in `data/` are the same snapshot the card was reading (200 event rows plus the empty verified list).

## Restore the tab

1. Check out the tag if you want the whole app as it was, including no Medical Services section:

   ```sh
   git checkout archive/event-promotion-2026-12
   ```

2. To put the card back on the current Medical Services branch instead:

   - Copy `archive/event-promotion/data/event-intake.csv`, `event_promotion-import.csv`, `event-intake-instructions.txt` and `event-intake-metrics.json` back to `docs/three-offer-leads/final/`.
   - In `lib/offer-leads.ts`, add `'event_promotion'` back to `CALL_LIST_OFFERS` (and remove `'medical_services'` if it should replace Medical Services again).
   - In `lib/lead-generator-data.ts`, load `event-intake.csv` again when the offer is `event_promotion` (see the tag's version of that file).
   - In `next.config.ts`, add `./docs/three-offer-leads/final/event-intake.csv` back to `outputFileTracingIncludes`.
   - Redeploy. Do not drop or rewrite `offer_lead_call_status`.

The collector can rebuild a later event snapshot from the repo root:

```sh
python3 docs/three-offer-leads/final/tools/collect_event_intake.py \
  --as-of YYYY-MM-DD --output docs/three-offer-leads/final
```

That writes a new intake file. It does not delete the archived November 30 snapshot in this folder.
