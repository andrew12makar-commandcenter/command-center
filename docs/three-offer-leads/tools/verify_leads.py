#!/usr/bin/env python3
"""Morning check for the Grok bots' lead files. Free, runs on the Mac, no installs.

For every row it re-opens the cited pages and checks:
  - the phone number's digits appear on phone_source_url (visible text or page source)
  - each need quote appears on its need URL
  - event rows: the date is not past and the weekday matches the date
  - no fake example values copied from the prompt (.test domains, 555-01xx numbers)
It writes <file>.verified.csv with three extra columns: verify_status (PASS / CHECK / FAIL),
verify_notes, verified_at. Import that file instead of the original.

Usage:  python3 -I verify_leads.py phone_leads.csv retention_leads.csv event_leads.csv
"""
import csv, datetime, html, re, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor

UA = {'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15'}
BLOCKED = ('yelp.', 'angi.', 'yellowpages.', 'bbb.org', 'google.com/maps', 'maps.google.')
_cache = {}

def fetch(url):
    if url in _cache:
        return _cache[url]
    out = None
    if url.startswith(('http://', 'https://')) and not any(b in url for b in BLOCKED):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=20) as r:
                out = r.read(3_000_000).decode('utf-8', 'ignore')
        except Exception:
            out = None
    _cache[url] = out
    return out

def text_of(raw):
    t = re.sub(r'(?is)<(script|style)[^>]*>.*?</\1>', ' ', raw)
    t = html.unescape(re.sub(r'<[^>]+>', ' ', t))
    return re.sub(r'\s+', ' ', t).lower()

def norm(s):
    s = re.sub(r'[^a-z0-9]+', ' ', html.unescape(s).lower())
    return re.sub(r'\s+', ' ', s).strip()

def quote_found(quote, page):
    q = norm(quote)
    if not q or q in ('unknown', 'unverified'):
        return None
    words = q.split()
    if len(words) <= 6:
        return q in norm(page)
    # allow small edits: any 6-word window of the quote must appear
    p = norm(page)
    return any(' '.join(words[i:i + 6]) in p for i in range(0, len(words) - 5))

def check(row, today):
    notes, fail, check_ = [], False, False
    blob = ' '.join(row.values())
    if re.search(r'\.test\b|555-01\d\d', blob):
        return 'FAIL', 'contains the prompt example values'
    phone = re.sub(r'\D', '', row.get('phone', ''))[-10:]
    src = row.get('phone_source_url', '').strip()
    if len(phone) == 10 and src:
        page = fetch(src)
        if page is None:
            check_ = True; notes.append('phone page could not be opened')
        elif phone not in re.sub(r'\D', '', page):
            fail = True; notes.append('phone not found on its source page')
    elif len(phone) == 10:
        level = row.get('phone_verification', '').strip()
        if level in ('two_sources', 'dataset_only'):
            notes.append(f'phone from open data ({level}); confirm on the call')
        else:
            fail = True; notes.append('phone has no source page')
    if row.get('verify_status', '').strip() == 'rejected':
        return 'FAIL', 'rejected in verification: ' + row.get('reject_reason', '')
    for n in ('1', '2'):
        q, u = row.get(f'need_{n}_quote', ''), row.get(f'need_{n}_url', '').strip()
        if not q.strip() or q.strip().upper() in ('UNKNOWN', 'UNVERIFIED') or not u or 'overturemaps' in u:
            continue
        if q.strip().lower().startswith('observed:'):
            continue  # an absence or a broken link: nothing to quote, a human checks it on the call sheet
        page = fetch(u)
        if page is None:
            check_ = True; notes.append(f'need {n} page could not be opened'); continue
        found = quote_found(q, text_of(page)) or quote_found(q, page.lower())
        if found is False:
            # descriptions like "ticket link returns 404" are not quotes; flag for a human look
            check_ = True; notes.append(f'need {n} quote not found verbatim on its page')
    d = row.get('event_date', '').strip()
    if row.get('offer') == 'event_promotion':
        try:
            dd = datetime.date.fromisoformat(d)
            if dd < today:
                fail = True; notes.append('event date has passed')
            wd = row.get('event_weekday', '').strip().lower()
            if wd and dd.strftime('%A').lower() != wd:
                fail = True; notes.append(f'weekday {wd} does not match {d}')
        except ValueError:
            fail = True; notes.append('event date missing or malformed')
    status = 'FAIL' if fail else 'CHECK' if check_ else 'PASS'
    return status, '; '.join(notes)

def main(paths):
    today = datetime.date.today()
    stamp = datetime.datetime.now().isoformat(timespec='minutes')
    for path in paths:
        rows = list(csv.DictReader(open(path, newline='', encoding='utf-8-sig')))
        if not rows:
            continue
        with ThreadPoolExecutor(8) as ex:
            results = list(ex.map(lambda r: check(r, today), rows))
        out = path.rsplit('.', 1)[0] + '.verified.csv'
        fields = list(rows[0].keys()) + ['verify_status', 'verify_notes', 'verified_at']
        with open(out, 'w', newline='', encoding='utf-8') as f:
            w = csv.DictWriter(f, fieldnames=fields, quoting=csv.QUOTE_ALL)
            w.writeheader()
            for r, (s, n) in zip(rows, results):
                w.writerow({**r, 'verify_status': s, 'verify_notes': n, 'verified_at': stamp})
        counts = {s: sum(1 for x, _ in results if x == s) for s in ('PASS', 'CHECK', 'FAIL')}
        print(f'{path}: {len(rows)} rows · PASS {counts["PASS"]} · CHECK {counts["CHECK"]} · FAIL {counts["FAIL"]} → {out}')
        for r, (s, n) in zip(rows, results):
            if s != 'PASS':
                print(f'   {s:5} {r.get("lead_id", "")} {r.get("business_name", "")[:40]}: {n}')

if __name__ == '__main__':
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    main(sys.argv[1:])
