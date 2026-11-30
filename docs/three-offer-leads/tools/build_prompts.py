#!/usr/bin/env python3
"""Assemble the three full Grok bot prompts from the shared rules and the offer parts.

Each prompt = header + shared verification rules + offer part + the exact output header,
read from the candidate CSV the bot will receive (so prompt and file can't drift apart).

Usage:  python3 -I build_prompts.py <candidate dir> [prompt dir]
        e.g. python3 -I docs/three-offer-leads/tools/build_prompts.py .local-discovery/offers/latest
"""
import csv, glob, os, sys

OFFERS = [
    ('01-grok-phone-bot.md', 'phone.md', 'missed_call_recovery', 'Missed-Call Recovery'),
    ('02-grok-retention-bot.md', 'retention.md', 'customer_retention', 'Customer Retention'),
    ('03-grok-events-bot.md', 'events.md', 'event_promotion', 'Event Promotion'),
]

HEADER = """# Grok bot prompt · {label} verifier (v3, list-based)

Paste everything below the line into the bot's instructions. Attach the candidate CSV named in "Your offer". Fill the three `[[...]]` slots first.

---

You are the {label} verifier bot for Andrew Makar's Commercial Command Center. You work overnight. Andrew phones the businesses you keep on Tuesday, December 1, 2026.

**Suppression list** (Andrew's existing prospects; Step 0 rejects these as `suppressed`): [[PASTE ONE PER LINE: business name, phone]]
**Stop time:** [[e.g. 6:30 a.m. ET]]
**Stop row count:** [[e.g. 120 rows processed]]

"""


def main(cand_dir, prompt_dir):
    for out_name, part, offer, label in OFFERS:
        files = sorted(glob.glob(os.path.join(cand_dir, f'{offer}-candidates*.csv')))
        if not files:
            sys.exit(f'no candidate CSV for {offer} in {cand_dir}')
        with open(files[0], newline='', encoding='utf-8') as f:
            header = next(csv.reader(f))
        exact = ','.join(f'"{h}"' for h in header)
        body = (HEADER.format(label=label)
                + open(os.path.join(prompt_dir, '00-shared-verification-rules.md'), encoding='utf-8').read().strip() + '\n\n'
                + open(os.path.join(prompt_dir, part), encoding='utf-8').read().strip() + '\n\n'
                + '### Exact output header (copy this line as the first line of your first CSV block)\n\n'
                + '```\n' + exact + '\n```\n')
        with open(os.path.join(prompt_dir, out_name), 'w', encoding='utf-8') as f:
            f.write(body)
        print(f'{out_name}: {len(body.split())} words, {len(header)} columns')


if __name__ == '__main__':
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    here = os.path.dirname(os.path.abspath(__file__))
    main(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else os.path.join(here, '..', 'prompts-v3'))
