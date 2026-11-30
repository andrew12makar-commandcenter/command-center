"""Collect a bounded Greater Boston event research batch from public listings."""

import argparse
from concurrent.futures import ThreadPoolExecutor
import csv
from datetime import date, datetime, timedelta
import json
from pathlib import Path
import re
from urllib.parse import urljoin, urlsplit, urlunsplit

from public_pages import Page, fetch

BOSTON = 'https://www.wickedbostonevents.com/things-to-do/'
EVENTBRITE = 'https://www.eventbrite.com/d/ma--boston/events/'
POSH = 'https://posh.vip/discover/party/boston'
PILOT_EVENTS = {
    'https://www.eventbrite.com/e/midnight-in-glamour-new-years-eve-at-reunion-after-dark-tickets-2004507651345': EVENTBRITE,
    'https://www.eventbrite.com/e/the-greatest-gatsby-new-years-eve-party-tickets-1986031370291': EVENTBRITE,
    'https://posh.vip/e/finale-nye-2027': POSH,
}
REDDIT = 'https://www.reddit.com/r/boston/comments/1y8lxoy/things_to_do_in_boston_cambridge_somerville_this/'
FIELDS = ('title', 'date', 'venue', 'organizer', 'source', 'event_url', 'discovery_url')
DAY = re.compile(r'\w+ (\w+ \d{1,2})$')


class EventPage(Page):
    """Capture dated cards and embedded event data while retaining public link parsing."""

    def __init__(self):
        super().__init__()
        self.cards = []
        self.card = None
        self.day = ''
        self.date_heading = False
        self.field = ''
        self.script = None
        self.structured = []

    def handle_starttag(self, tag, attrs):
        super().handle_starttag(tag, attrs)
        fields = dict(attrs)
        classes = fields.get('class', '').split()
        if tag == 'h2':
            self.date_heading = True
            self.day = ''
        if tag == 'li' and 'pick' in classes:
            self.card = {'day': self.day, 'title': '', 'venue': '', 'event_url': ''}
        if self.card is not None:
            if 'pick-meta' in classes:
                self.field = 'venue'
            if tag == 'a' and not self.card['event_url']:
                self.field = 'title'
                self.card['event_url'] = fields.get('href', '')
        if tag == 'script' and fields.get('type') == 'application/ld+json':
            self.script = []

    def handle_data(self, data):
        super().handle_data(data)
        if self.date_heading:
            self.day += data
        if self.card is not None and self.field:
            self.card[self.field] += data
        if self.script is not None:
            self.script.append(data)
        elif data.startswith('self.__next_f.push(') and 'schema.org' in data and 'startDate' in data:
            try:
                flight = json.loads(data.removeprefix('self.__next_f.push(').removesuffix(')'))[1]
                self.structured.append(json.loads(flight))
            except (ValueError, IndexError, TypeError):
                pass

    def handle_endtag(self, tag):
        super().handle_endtag(tag)
        if tag == 'h2':
            self.date_heading = False
        if tag == 'script' and self.script is not None:
            try:
                self.structured.append(json.loads(''.join(self.script)))
            except ValueError:
                pass
            self.script = None
        if tag in {'a', 'div'}:
            self.field = ''
        if tag == 'li' and self.card is not None:
            self.cards.append(self.card)
            self.card = None


def events(value):
    if isinstance(value, list):
        for child in value:
            yield from events(child)
    if isinstance(value, dict):
        kind = value.get('@type', [])
        if any(str(t).endswith('Event') for t in ([kind] if isinstance(kind, str) else kind)):
            yield value
        yield from events(value.get('@graph', []))


def read(url):
    parser = EventPage()
    return fetch(url, parser), parser


def clean_url(base, link):
    if not link:
        return ''
    url = urlsplit(urljoin(base, link))
    if url.scheme not in {'https', 'http'} or not url.hostname:
        return ''
    query = '' if url.hostname in {'eventbrite.com', 'www.eventbrite.com', 'posh.vip'} else url.query
    return urlunsplit((url.scheme, url.netloc, url.path, query, ''))


def calendar_rows(url, parser, year):
    for card in parser.cards:
        day = DAY.fullmatch(card['day'].strip())
        link = clean_url(url, card['event_url'])
        if day and link and card['title'].strip():
            yield dict(title=card['title'].strip(),
                       date=datetime.strptime(f'{day[1]} {year}', '%B %d %Y').date().isoformat(),
                       venue=card['venue'].split(' · ')[0].strip(), organizer='',
                       source='Wicked Boston Events', event_url=link, discovery_url=url)


def listing_rows(url, discovery, parser):
    for item in events(parser.structured):
        if str(item.get('eventStatus', '')).endswith(('EventCancelled', 'EventPostponed', 'EventMovedOnline')):
            continue
        location = item.get('location') or {}
        organizer = item.get('organizer') or {}
        if not isinstance(location, dict) or not location.get('name') or not isinstance(organizer, dict):
            continue
        if item.get('name') and item.get('startDate'):
            organizer_name = organizer.get('name') or ''
            is_posh = urlsplit(url).hostname == 'posh.vip'
            if is_posh:
                organizer_name = re.split(r'\s+(?:FMI|VIP|TEXT|CALL)\b', organizer_name, maxsplit=1, flags=re.I)[0]
            yield dict(title=item['name'].strip(), date=item['startDate'][:10], venue=location['name'],
                       organizer=organizer_name, source='Posh' if is_posh else 'Eventbrite',
                       event_url=url, discovery_url=discovery)


def collect(as_of, output, target):
    deadline = as_of + timedelta(days=62)
    months = sorted({(day.year, day.month) for day in (as_of + timedelta(days=n) for n in range(63))})
    calendars = {BOSTON + date(y, m, 1).strftime('%B').lower() + '/': y for y, m in months}
    seeds = [EVENTBRITE, POSH, REDDIT, *calendars]
    with ThreadPoolExecutor(max_workers=5) as pool:
        indexes = dict(zip(seeds, pool.map(read, seeds)))
        pilot_date = date(2026, 12, 31)
        detail_urls = dict(PILOT_EVENTS) if as_of < pilot_date <= deadline else {}
        for source in (EVENTBRITE, POSH):
            for link in indexes[source][0]['links']:
                url = clean_url(source, link)
                if url and urlsplit(url).hostname == urlsplit(source).hostname and urlsplit(url).path.startswith('/e/'):
                    detail_urls[url] = source
        reddit_events = []
        for link in indexes[REDDIT][0]['links']:
            url = clean_url(REDDIT, link)
            if url and urlsplit(url).hostname in {'www.eventbrite.com', 'posh.vip'} and urlsplit(url).path.startswith('/e/'):
                reddit_events.append(url)
        for url in dict.fromkeys(reddit_events[:10]):
            detail_urls.setdefault(url, REDDIT)
        details = dict(zip(detail_urls, pool.map(read, detail_urls)))

    rows = {}
    candidates = [row for url, (_, parser) in details.items() for row in listing_rows(url, detail_urls[url], parser)]
    for url, year in calendars.items():
        page, parser = indexes[url]
        if str(year) in page.get('metadata', {}).get('og:title', ''):
            candidates.extend(calendar_rows(url, parser, year))

    for row in candidates:
        if not as_of.isoformat() < row['date'] <= deadline.isoformat():
            continue
        title = re.sub(r'[\W_]+', '', row['title'].casefold())
        venue = re.sub(r'[\W_]+', '', row['venue'].casefold())
        if title and venue:
            rows.setdefault((title, venue), row)

    # Keep platform listings and event types with a stronger promotion fit first.
    def rank(row):
        signal = re.search(r'\b(market|festival|fundrais\w*|vendor|holiday|expo|workshop|vip|gala|nye|new year|party|fair|showcase|benefit|launch)\b', row['title'], re.I)
        return (row['source'] == 'Wicked Boston Events', not signal, row['date'], row['title'].casefold())

    selected = []
    venue_counts = {}
    for row in sorted(rows.values(), key=rank):
        venue = row['venue'].casefold()
        if venue_counts.get(venue, 0) >= 4:
            continue
        venue_counts[venue] = venue_counts.get(venue, 0) + 1
        selected.append(row)
        if len(selected) == target:
            break
    output.mkdir(parents=True, exist_ok=True)
    with (output / 'event-intake.csv').open('w', newline='', encoding='utf-8') as file:
        writer = csv.DictWriter(file, FIELDS, lineterminator='\n')
        writer.writeheader()
        for row in selected:
            writer.writerow({key: "'" + value if value.lstrip().startswith(('=', '+', '-', '@')) else value
                             for key, value in row.items()})
    requests = [page for page, _ in [*indexes.values(), *details.values()]]
    summary = dict(as_of=as_of.isoformat(), through=deadline.isoformat(), target=target, candidates=len(selected),
                   listed_venues=len(venue_counts), listed_organizers=len({row['organizer'].casefold() for row in selected if row['organizer']}),
                   distinct_in_window=len(rows), public_fetches=len(requests),
                   successful_fetches=sum(page['status'] == '200' for page in requests), paid_api_calls=0,
                   by_source={source: sum(row['source'] == source for row in selected)
                              for source in ('Eventbrite', 'Posh', 'Wicked Boston Events')},
                   index_status={url: page['status'] for url, (page, _) in indexes.items()})
    (output / 'event-intake-metrics.json').write_text(json.dumps(summary, indent=2) + '\n')
    print(json.dumps(summary))


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--as-of', type=date.fromisoformat, required=True, help='Local date YYYY-MM-DD')
    cli.add_argument('--output', type=Path, required=True)
    cli.add_argument('--target', type=int, default=200, choices=range(1, 201), metavar='1–200')
    args = cli.parse_args()
    collect(args.as_of, args.output, args.target)
