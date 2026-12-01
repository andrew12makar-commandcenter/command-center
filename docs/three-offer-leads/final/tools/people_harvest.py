"""Fetch each lead's own website (home + about/team/contact pages) and keep text windows
around people/role words, so names can be picked out and verified against the page text.
Usage: python3 -I harvest.py <public_pages.py dir> <out dir> <import csv>...
Writes <out>/pages/<lead_id>.json = [{url, status, text}] and <out>/windows.jsonl."""
import csv, json, re, sys, urllib.parse
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

sys.path.insert(0, sys.argv[1])
from public_pages import fetch  # noqa: E402

OUT = Path(sys.argv[2]); (OUT / 'pages').mkdir(parents=True, exist_ok=True)
SUB = re.compile(r'/(about|about-us|our-story|story|team|our-team|staff|meet|who-we-are|contact|contact-us|stylists|barbers|artists|providers|our-people|owner|company)\b', re.I)
ROLE = re.compile(r'\b(owner|owners|co-owner|owned|founder|founded|co-founder|president|ceo|proprietor|principal|operator|operated|manager|master (?:barber|plumber|electrician|stylist)|licensed (?:plumber|electrician)|technician|stylist|barber|esthetician|aesthetician|nail tech\w*|lash (?:artist|tech\w*)|massage therapist|lmt|groomer|detailer|meet|my name is|i am|i\'m|family)\b', re.I)


def host(u):
    h = urllib.parse.urlsplit(u).hostname or ''
    return h[4:] if h.startswith('www.') else h


def safe(url):
    try:
        return fetch(url)
    except Exception as error:  # malformed HTML etc.: treat as unreadable
        return {'url': url, 'text': '', 'links': [], 'status': f'parse error: {type(error).__name__}'}


def windows(text):
    text = re.sub(r'\s+', ' ', text)
    spans = []
    for m in ROLE.finditer(text):
        a, b = max(0, m.start() - 140), min(len(text), m.end() + 140)
        if spans and a <= spans[-1][1]:
            spans[-1][1] = b
        else:
            spans.append([a, b])
    return [text[a:b] for a, b in spans][:14]


def work(row):
    offer, r = row
    site = (r.get('website') or '').strip()
    if not site.startswith('http'):
        return None
    cached = OUT / 'pages' / f"{r['lead_id']}.json"
    if cached.exists():
        keep = json.loads(cached.read_text(encoding='utf-8'))
        wins = [w for w in ({'url': p['url'], 'windows': windows(p['text'])} for p in keep if p['text']) if w['windows']]
        return {'offer': offer, 'lead_id': r['lead_id'], 'business': r['business_name'], 'pages': wins, 'statuses': [p['status'] for p in keep]}
    pages = []
    home = safe(site)
    pages.append(home)
    h = host(home.get('url') or site)
    subs = [u for u in home.get('links', []) if host(u) == h and SUB.search(urllib.parse.urlsplit(u).path)]
    for u in list(dict.fromkeys(subs))[:3]:
        pages.append(safe(u))
    keep = [{'url': p.get('url'), 'status': p.get('status'), 'text': p.get('text', '')[:200_000]} for p in pages]
    (OUT / 'pages' / f"{r['lead_id']}.json").write_text(json.dumps(keep), encoding='utf-8')
    wins = [{'url': p['url'], 'windows': windows(p['text'])} for p in keep if p['text']]
    wins = [w for w in wins if w['windows']]
    return {'offer': offer, 'lead_id': r['lead_id'], 'business': r['business_name'], 'pages': wins,
            'statuses': [p['status'] for p in keep]}


rows = []
for path in sys.argv[3:]:
    offer = Path(path).name.replace('-import.csv', '')
    rows += [(offer, r) for r in csv.DictReader(open(path, encoding='utf-8'))]
with ThreadPoolExecutor(24) as pool, open(OUT / 'windows.jsonl', 'w', encoding='utf-8') as out:
    done = 0
    for res in pool.map(work, rows):
        done += 1
        if res:
            out.write(json.dumps(res) + '\n')
        if done % 100 == 0:
            print(done, 'of', len(rows), flush=True)
print('done', len(rows))
