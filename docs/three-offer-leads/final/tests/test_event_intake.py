import json
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tools'))

from collect_event_intake import BOSTON, POSH, EventPage, calendar_rows, listing_rows


class EventIntakeTest(unittest.TestCase):
    def test_calendar_keeps_date_title_and_source_together(self):
        page = EventPage()
        page.feed(
            '<h2><span>Friday</span> December 18</h2>'
            '<li class="pick"><div class="pick-title"><a href="https://example.org/events/winter">Winter Market</a>'
            '<span>Editor’s pick</span></div><div class="pick-meta">Main Hall · Free</div></li>'
        )
        rows = list(calendar_rows(BOSTON, page, 2026))
        self.assertEqual(len(rows), 1)
        self.assertEqual((rows[0]['title'], rows[0]['date'], rows[0]['venue']),
                         ('Winter Market', '2026-12-18', 'Main Hall'))
        self.assertEqual(rows[0]['organizer'], '')

    def test_posh_embedded_event_keeps_title_but_strips_contact_from_display_name(self):
        url = 'https://posh.vip/e/winter'
        event = {
            '@context': 'https://schema.org',
            '@type': 'Event',
            'name': 'Winter Market',
            'startDate': '2026-12-18T17:00:00-05:00',
            'location': {'name': 'Main Hall'},
            'organizer': {'name': 'Markets Boston FMI TEXT 617.555.0100'},
        }
        page = EventPage()
        page.feed('<script>self.__next_f.push(' + json.dumps([1, json.dumps(event)]) + ')</script>')
        rows = list(listing_rows(url, POSH, page))
        self.assertEqual(len(rows), 1)
        self.assertEqual((rows[0]['organizer'], rows[0]['date'], rows[0]['source']),
                         ('Markets Boston', '2026-12-18', 'Posh'))

        event['eventStatus'] = 'https://schema.org/EventCancelled'
        page.structured = [event]
        self.assertEqual(list(listing_rows(url, POSH, page)), [])
