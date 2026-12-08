# Three-offer lead kit

Event Promotion is no longer a Lead Intake card. The November 30 snapshot (200 discovered events and the empty verified list) is in `archive/event-promotion/`, and the pre-change app is git tag `archive/event-promotion-2026-12`. Restore steps are in `archive/event-promotion/README.md`. The third card is now Medical Services (`docs/medical-services/README.md`). Saved Event Promotion call notes in Supabase were not deleted.

## Start with the call sheet

The checked list has 428 rows, all Tier B discovery. It includes 184 missed-call and 244 retention leads. Listed windows are suggested Eastern windows. Confirm opening hours if the business does not publish them. These checks confirm public evidence. The owner still needs to confirm whether they lose calls or need a retention workflow.

## Open the call lists

In a connected Command Center, open Lead Engine → Lead call lists. Choose one offer to see checked business numbers and their individual call scripts. Use search or download that offer’s checked CSV. The two setup guides above the call list are copyable prompts for separate ChatGPT chats. The bot attachments and event research files below are available in this folder.

## Run the bots

| Bot | Copy into instructions | Attach |
| --- | --- | --- |
| Missed-call recovery | bots/missed_call_recovery-instructions.txt | bots/missed_call_recovery-slice.csv |
| Customer retention | bots/customer_retention-instructions.txt | bots/customer_retention-slice.csv |
| Event promotion | bots/event_promotion-instructions.txt | bots/event_promotion-slice.csv and bots/event-routes.csv |

The first two queues have 2 and 4 unresolved rows left to check. Each gets up to two pinned page opens and zero searches. The event queue has 906 rows. A blank website field means the website is unknown. The event bot has one prewritten lookup per venue and checks up to two posts. It needs a dated paid event from the venue and either explicit DM-only registration or a confirmed broken ticket link. Instagram pages that cannot be independently reproduced stay in manual review. The fixture tests cover the accepted path and wrong authors. The live back-test produced zero callable event leads.

### Five-minute dry run

1. Paste the exact prompt and attach its named files. Send “Dry run.”
2. Check five output rows against the first five named IDs. Confirm identical headers, names, addresses and phones.
3. Open one cited contact record. For an event keep, check the original post’s publisher, full date, paid admission and exact registration instruction.
4. Save and verify the dry-run output before continuing. Resume after the last dry-run ID. Include the dry-run rows exactly once in the final file. If the bot changed contact fields or made up evidence, stop that run.

## Morning verification and call order

Save one CSV per offer in an `outputs` directory. Join the bot's code blocks in chronological order using the header from the first block once. Omit backticks and batch messages. Keep a rejected row if the bot emitted it. Run from this directory on the Mac with Python 3.9+ and internet access.

```sh
python3 -I tools/verify_leads.py results/ready-baseline/*.csv outputs/*.csv
```

The command produces `morning-call-sheet.csv`, `manual-review.csv`, separate checked files and three import CSVs. In Command Center, stage only the import CSVs through Leads → Import → General research. The continuation attachments exclude the 428 already checked. The baseline argument carries those rows into the next verification pass. An inaccessible page or conflicting number belongs in manual review.

At 8 a.m. Eastern, start within each lead’s window. Work Andrew’s priority rows first when supported, then Tier A and Tier B. Try a 45-minute block per offer that has ready leads. Track demos booked per calling hour. After at least 10 attempts per offer, give the next block to the offer with the better rate. If tied, use live owner conversations per hour. Save afternoon time for booked demos and callbacks.

The attachment schema is phone-first. If a public business address is verified separately, send a one-to-one note from your own inbox.

> Hi [name], I saw [specific public fact and source]. I help local businesses with [offer in one sentence]. Is this something you handle? If so, I can show you a short example today.
>
> Andrew

## Evidence from earlier passes

- Earlier baseline. Fourteen of 42 run-2 keeps used unsupported sources, 12 lacked a matching field, one was unreadable and 15 had all three contact fields visible. See `results/run2-audit.csv`.
- Earlier 45-row pilot. Six clear, two manual review, zero qualified events. The individual pilot CSVs record the disposition of every row.
- Final replay. Screened 1,894 supplied candidates, prepared 214 phone and retention rows, independently reopened public evidence and produced 186 callable rows and 28 held rows. The replay simulated the bot output from prepared rows. A live Grok execution was outside this test. `results/screening-ledger.csv` records the screening decisions.

## Phone evidence and call scripts

The verifier saves the Eastern timestamp for the source check. It requires the published number next to the candidate’s street and matching locality or ZIP on a current public location page. Shared, conflicting or unreadable numbers stay in review. A site check confirms the number is published for that business. It cannot establish whether someone will answer.

Ready rows include the full talk track. The caller confirms the business, references verified offer evidence, asks a discovery question, and has a short offer, close and voicemail. A public owner is included only when a first-party page explicitly names the person and their role for that business. The caller can open that page beside the script.

See [the expansion and phone audit](results/expansion-audit.md) for the current counts, source checks and Instagram results.

## Event promotion criteria

Event batches accept free and paid events with one documented reason to call. Tier A covers outbound registration friction. Tier B covers forms, sponsorship or vendor packet access, and explicitly pending details tied to an audience, registration or sponsorship objective. See [qualification and spot checks](results/event-qualification-v7.md).

## Live event back-test and northern phone expansion

The current ready list totals **475**, with **231 missed-call and 244 retention**. This supersedes the earlier 428-row snapshot described above. The revised event screen processed the 906-venue queue and produced zero callable event prospects. The [live audit](results/live-event-v7/README.md) has the venue, ticket and northern phone dispositions.

## Event Promotion research files

The November 30 call-list files (`event-intake.csv`, `event_promotion-import.csv`, `event-intake-instructions.txt`, `event-intake-metrics.json`) now live in `archive/event-promotion/data/`. The notes below describe that snapshot. Individually verified and approved event rows would go back into `event_promotion-import.csv` on the call list if the tab is restored.

Regenerate the snapshot from the repository root with the local date of the run.

```sh
python3 docs/three-offer-leads/final/tools/collect_event_intake.py \
  --as-of 2026-11-30 --output docs/three-offer-leads/final
```

The November 30 run surfaced 200 research candidates through January 31. The metrics file records source counts, distinct listed venues and named organizers, and successful public page reads. The collector counts public requests and uses zero paid API calls. It consolidates repeated title and venue pairs and caps each listed venue at four rows. A listing may link to a shared venue calendar, which still needs to be matched against the exact event. Reddit's direct page returned HTTP 403. The local calendar that surfaced through the Reddit research supplied most of the discovery volume.

A follow-up spot-check opened 25 calendar picks on individual source links. Twenty-one loaded and 13 reproduced the exact listed title. The spot-check reproduced zero supported promotion phrases near those titles. Reunion BBQ's published location and phone match its event, and it already links to a ticketing route that needs to be checked for VIP coverage. Boston VIP List publishes its own promoter number and separate Norwood address. Its event-specific VIP path needs confirmation. BVD Boston's listing explicitly labels the advertised number for text. These remain research candidates, and the checked event dial list remains empty.
