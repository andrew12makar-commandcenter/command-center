#!/usr/bin/env python3
"""Round 3: parallel Grok slices with v4 prompts (no keep cap, batch replies, kept-only output).

Pool = businesses the automated screen could not confirm online (screening-ledger
`not_confirmed_online`), minus everything already ready, already kept by round-2 bots,
suppressed, or a duplicate phone, and minus the rows a round-2 bot is still working on.
Website rows first. 100 rows per slice. Each slice gets its own fully filled prompt, so a
bot never has to work out its file, ID range, stop rule or output format.

Usage: python3 -I tools/build_r3_slices.py --kept <kept.csv> [--kept <kept.csv> ...]
         [--skip-r2 missed_call_recovery:PHN-204]   (r2 rows from this ID on are still running)
Output: bots-r3/<offer>/slice-NN.csv and bots-r3/<offer>/slice-NN-prompt.md, bots-r3/BOTS.md
"""
import argparse, csv, re
from pathlib import Path

FINAL = Path(__file__).resolve().parent.parent
PROMPTS = FINAL.parent / 'prompts-v4'
OUT = FINAL / 'bots-r3'
OFFERS = {'missed_call_recovery': ('phone.md', 'Missed-Call Recovery'),
          'customer_retention': ('retention.md', 'Customer Retention')}
SIZE = 100
digits = lambda s: re.sub(r'\D', '', s or '')[-10:]


def read(path):
    with open(path, newline='', encoding='utf-8-sig') as f:
        r = csv.DictReader(f)
        return r.fieldnames, list(r)


def num(lead_id):
    return int(re.sub(r'\D', '', lead_id) or 0)


def main(a):
    ledger = {r['lead_id']: r['result'] for r in read(FINAL / 'results/screening-ledger.csv')[1]}
    _, suppress = read(FINAL / 'inputs/suppress-demo-clients.csv')
    sup_lines = '\n'.join(r['business_name'].strip() + (f", {r['street'].strip()}" if r.get('street', '').strip() else '') for r in suppress)
    taken = set()
    for offer in OFFERS:
        taken |= {digits(r['phone']) for r in read(FINAL / f'{offer}-import.csv')[1]}
    kept_ids = set()
    for k in a.kept:
        for r in read(k)[1]:
            taken.add(digits(r['phone'])); kept_ids.add(r['lead_id'])
    running = dict(s.split(':') for s in a.skip_r2)  # offer -> first still-running r2 ID
    shared = (PROMPTS / '00-shared-verification-rules.md').read_text(encoding='utf-8').strip()
    table = []
    for offer, (part, label) in OFFERS.items():
        fields, cand = read(FINAL / f'inputs/{offer}-slice.csv')
        r2 = {r['lead_id'] for r in read(FINAL / f'bots-r2/{offer}-candidates.csv')[1]}
        start = running.get(offer)
        seen, pool = set(), []
        for i, r in enumerate(cand):
            p = digits(r['phone'])
            if ledger.get(r['lead_id']) != 'not_confirmed_online' or r['lead_id'] in kept_ids:
                continue
            if start and r['lead_id'] in r2 and num(r['lead_id']) >= num(start):
                continue  # a round-2 bot is still working through these
            if offer == 'customer_retention' and r['lead_id'] in r2 and num(r['lead_id']) <= 225:
                continue  # round-2 retention bot already processed RET-004..RET-225
            if offer == 'missed_call_recovery' and r['lead_id'] in r2 and num(r['lead_id']) <= 203:
                continue  # round-2 missed-call bot already processed PHN-004..PHN-203
            if not p or p in taken or p in seen:
                continue
            seen.add(p); pool.append((not r['website'], i, r))
        pool = [r for *_, r in sorted(pool, key=lambda t: (t[0], t[1]))]
        d = OUT / offer; d.mkdir(parents=True, exist_ok=True)
        body = (PROMPTS / part).read_text(encoding='utf-8').strip()
        exact = ','.join(f'"{h}"' for h in fields)
        for n in range(0, len(pool), SIZE):
            sl = pool[n:n + SIZE]; k = n // SIZE + 1
            name = f'{offer}-slice-{k:02d}.csv'
            with open(d / name, 'w', newline='', encoding='utf-8') as f:
                w = csv.DictWriter(f, fieldnames=fields, quoting=csv.QUOTE_ALL); w.writeheader(); w.writerows(sl)
            first, last = sl[0]['lead_id'], sl[-1]['lead_id']
            prompt = f"""You are a {label} lead bot for Andrew Makar's Commercial Command Center (Three-Way Scaled Business). You confirm real businesses from the attached file so Andrew can phone the ones you keep, from 8:00 a.m. Eastern on Tuesday, December 1, 2026.

## Your slice (everything you need is here)

- **Attached file:** `{name}`. It has **{len(sl)} rows**, first ID **{first}**, last ID **{last}**. Work only these rows, top to bottom, in file order. Other bots have other slices: never look at, add or check any business that isn't in your file.
- Every row is a real business from public open data that an automated check could not confirm online. Your job: confirm it in a browser, or reject it. **Never add a business, phone, email or person.**
- **Stop** only at the last ID ({last}) or at 6:30 a.m. Eastern on Tuesday December 1, 2026. There is **no limit** on how many rows you keep.
- If Andrew's first message is `Dry run`: do the first 5 rows only, send one batch reply in the format below, and stop.
- If his first message is anything else (for example `Start`): begin at {first} and keep going batch by batch.

**Suppression list** (Andrew's existing clients; Step 0 rejects these as `suppressed`):
{sup_lines}

{shared}

{body}

### Exact output header (the first line of your first kept-rows block)

```
{exact}
```
"""
            (d / f'{offer}-slice-{k:02d}-prompt.md').write_text(prompt, encoding='utf-8')
            table.append((label, k, name, len(sl), first, last, sum(1 for r in sl if r['website'])))
        print(f'{offer}: {len(pool)} rows in {(len(pool) + SIZE - 1) // SIZE} slices')
    lines = ['| Offer | Bot | Paste | Attach | Rows | IDs | With website |', '|---|---|---|---|---|---|---|']
    for label, k, name, n, first, last, web in table:
        lines.append(f'| {label} | {k} | `{name[:-4]}-prompt.md` | `{name}` | {n} | {first}–{last} | {web} |')
    (OUT / 'BOTS.md').write_text('# Round-3 bot table\n\n' + '\n'.join(lines) + '\n', encoding='utf-8')


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--kept', action='append', default=[])
    ap.add_argument('--skip-r2', action='append', default=[])
    main(ap.parse_args())
