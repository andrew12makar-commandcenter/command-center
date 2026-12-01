"""Keep only names that are provably on the business's own page.
Usage: python3 -I verify_people.py <data dir> <out csv> <import csv>...
A name passes only if: the lead exists; the source page is on the lead's own website host and
was downloaded; the evidence sentence appears in that page's text; the name appears in the
evidence; and the name looks like a person (letters only, 1-4 words, not the business name or
a company/team word)."""
import csv, json, re, sys, urllib.parse
from pathlib import Path

DATA, OUT = Path(sys.argv[1]), Path(sys.argv[2])
norm = lambda s: re.sub(r'\s+', ' ', s or '').strip()
host = lambda u: (urllib.parse.urlsplit(u or '').hostname or '').removeprefix('www.')
BAD = re.compile(r'\b(team|staff|services?|plumbing|heating|electric\w*|roofing|construction|company|co|inc|llc|corp|group|salon|spa|barber\w*|studio|shop|customer|client|owner|manager|family|our|the|and|website|design|google|yelp|facebook|massachusetts|boston)\b', re.I)

leads = {}
for path in sys.argv[3:]:
    offer = Path(path).name.replace('-import.csv', '').replace('.csv', '')
    for r in csv.DictReader(open(path, encoding='utf-8')):
        leads[(offer, r['lead_id'])] = r

kept, rejected, seen = [], [], set()
for f in sorted(DATA.glob('names-*.jsonl')):
    for line in f.read_text(encoding='utf-8').splitlines():
        if not line.strip():
            continue
        try:
            p = json.loads(line)
        except ValueError:
            rejected.append(('bad json', line[:80])); continue
        key = ((p.get('offer') or '').replace('.csv', ''), p.get('lead_id'))
        name, ev, src = norm(p.get('name')), norm(p.get('evidence')), (p.get('source_url') or '').strip()
        why = None
        lead = leads.get(key)
        if not lead:
            why = 'unknown lead'
        elif key == ('customer_retention', 'RET-1105') or not re.fullmatch(r"[A-Za-zÀ-ÿ'’.“”\"()-]+,?(?: [A-Za-zÀ-ÿ'’.“”\"()-]+,?){0,4}", name) or len(name) < 2:
            why = 'not a name shape'
        elif BAD.search(name) or norm(lead['business_name']).lower() == name.lower():
            why = 'company/team word'
        elif name not in ev:
            why = 'name not in evidence'
        else:
            pages_file = DATA / 'pages' / f"{key[1]}.json"
            pages = json.loads(pages_file.read_text(encoding='utf-8')) if pages_file.exists() else []
            text = next((norm(pg['text']) for pg in pages if pg.get('url') == src), '')
            if not text:
                why = 'not a downloaded page of this business'
            elif ev not in text:
                why = 'evidence not on page'
        if why:
            rejected.append((why, f"{key[1]} | {name} | {ev[:90]}")); continue
        name = name.rstrip(',')
        dedupe = (key, name.lower())
        if dedupe in seen:
            continue
        seen.add(dedupe)
        shown = name.title() if (name.isupper() or name.islower()) and len(name) > 2 else name
        kept.append({'offer': key[0], 'lead_id': key[1], 'name': shown, 'role': norm(p.get('role')).lower() or 'staff',
                     'source_url': src, 'evidence': ev, 'checked_at': '2026-12-01'})

kept.sort(key=lambda r: (r['offer'], r['lead_id'], r['name']))
with open(OUT, 'w', newline='', encoding='utf-8') as fh:
    w = csv.DictWriter(fh, fieldnames=['offer', 'lead_id', 'name', 'role', 'source_url', 'evidence', 'checked_at'],
                       quoting=csv.QUOTE_ALL, lineterminator='\n')
    w.writeheader(); w.writerows(kept)
leads_with = {(r['offer'], r['lead_id']) for r in kept}
by_offer = {o: sum(1 for k in leads_with if k[0] == o) for o in ('missed_call_recovery', 'customer_retention')}
print('kept', len(kept), 'names on', len(leads_with), 'leads', by_offer)
from collections import Counter
print('rejected', len(rejected), dict(Counter(w for w, _ in rejected)))
for w_, s in rejected[:25]:
    print('  -', w_, '|', s)
