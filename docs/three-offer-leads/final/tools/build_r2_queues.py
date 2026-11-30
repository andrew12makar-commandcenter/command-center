#!/usr/bin/env python3
"""Round 2 bot queues: the businesses the automated screen could not confirm.

Codex's screen (results/screening-ledger.csv) checked 3,865 missed-call and retention
candidates by fetching their public pages. 434 were confirmed (now the 231 + 244 ready
leads); most of the rest are `not_confirmed_online` because the page loads by script,
the business has no website, or it only has a Facebook page. A browsing bot can confirm
some of these where the automated fetch could not.

This builds, for each of the two offers, a queue of those rows (never anything already
ready, suppressed or a duplicate phone) plus a ready-to-paste prompt with every slot
filled. Website rows go first (they confirm most often), then no-website rows.

Usage: python3 -I tools/build_r2_queues.py [max rows per offer, default 400]
Output: bots-r2/<offer>-candidates.csv and bots-r2/<n>-<offer>-bot-prompt.md
"""
import csv, os, re, sys
from pathlib import Path

FINAL = Path(__file__).resolve().parent.parent
PROMPTS = FINAL.parent / 'prompts-v3'
OUT = FINAL / 'bots-r2'
OFFERS = [('missed_call_recovery', 'phone.md', 'Missed-Call Recovery', '1'),
          ('customer_retention', 'retention.md', 'Customer Retention', '2')]
digits = lambda s: re.sub(r'\D', '', s or '')[-10:]


def rows(path):
    with open(path, newline='', encoding='utf-8') as f:
        r = csv.DictReader(f)
        return r.fieldnames, list(r)


def main(limit):
    OUT.mkdir(exist_ok=True)
    ledger = {r['lead_id']: r['result'] for r in rows(FINAL / 'results/screening-ledger.csv')[1]}
    _, suppress = rows(FINAL / 'inputs/suppress-demo-clients.csv')
    ready_phones = set()
    for offer, *_ in OFFERS:
        ready_phones |= {digits(r['phone']) for r in rows(FINAL / f'{offer}-import.csv')[1]}
    sup_phones = {digits(r.get('phone', '')) for r in suppress} - {''}
    sup_lines = '\n'.join(f"{r.get('business_name', '').strip()}" + (f", {r['street'].strip()}" if r.get('street', '').strip() else '') for r in suppress)
    shared = (PROMPTS / '00-shared-verification-rules.md').read_text(encoding='utf-8').strip()
    for offer, part, label, n in OFFERS:
        fields, cand = rows(FINAL / f'inputs/{offer}-slice.csv')
        seen, queue = set(), []
        for r in cand:
            p = digits(r['phone'])
            if ledger.get(r['lead_id']) != 'not_confirmed_online' or not p or p in ready_phones or p in sup_phones or p in seen:
                continue
            seen.add(p)
            queue.append(r)
        queue.sort(key=lambda r: (not r['website'], cand.index(r)))   # website rows first, original order kept
        queue = queue[:limit]
        with open(OUT / f'{offer}-candidates.csv', 'w', newline='', encoding='utf-8') as f:
            w = csv.DictWriter(f, fieldnames=fields, quoting=csv.QUOTE_ALL)
            w.writeheader(); w.writerows(queue)
        body = (PROMPTS / part).read_text(encoding='utf-8').strip()
        body = re.sub(r'`customer_retention-candidates-part-1\.csv` \(then part 2 and part 3\)', '`customer_retention-candidates.csv`', body)
        exact = ','.join(f'"{h}"' for h in fields)
        first, last = queue[0]['lead_id'], queue[-1]['lead_id']
        prompt = f"""You are the {label} lead bot for Andrew Makar's Commercial Command Center (Three-Way Scaled Business). You verify businesses from the attached list so Andrew can phone the ones you keep, starting 8:00 a.m. Eastern on Tuesday, December 1, 2026.

**Attached file:** `{offer}-candidates.csv`, {len(queue)} businesses, first ID {first}, last ID {last}. Work only these rows, in file order. Every one is a real business from public open data that an automated check could not confirm online. Your job is to confirm it with a browser, or reject it. Never add a business.
**Suppression list** (Andrew's existing clients; Step 0 rejects these as `suppressed`):
{sup_lines}
**Stop time:** 6:30 a.m. Eastern, Tuesday December 1, 2026.
**Stop row count:** 200 rows processed.
**Dry run:** if Andrew's first message is "Dry run", process only the first 5 rows, output them, and stop.

{shared}

{body}

### Exact output header (copy this line as the first line of your first CSV block)

```
{exact}
```
"""
        (OUT / f'{n}-{offer}-bot-prompt.md').write_text(prompt, encoding='utf-8')
        web = sum(1 for r in queue if r['website'])
        print(f'{offer}: {len(queue)} queued ({web} with website), {first}..{last}, prompt {len(prompt.split())} words')


if __name__ == '__main__':
    main(int(sys.argv[1]) if len(sys.argv) > 1 else 400)
