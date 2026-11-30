import csv
import datetime as dt
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/"tools"))
import verify_leads as v


class Verifier(unittest.TestCase):
    def test_split_location(self):
        row = {"phone":"617-555-1234","street":"14 Meadow Street"}
        self.assertTrue(v.same_contact(row,"14 Meadow St | Boston MA 617-555-1234"))
        self.assertFalse(v.same_contact(row,"14 Meadow St | Boston MA "+"other location "*30+"617-555-1234"))

    def test_false_sources(self):
        self.assertEqual(v.source_kind("https://www.fresha.com/lp/en/"),"")
        self.assertEqual(v.source_kind("https://www.instagram.com/p/event/"),"")
        self.assertEqual(v.source_kind("https://www.instagram.com/venue.boston/"),"instagram_profile_match")

    def test_changed_candidate(self):
        with (ROOT/"inputs/missed_call_recovery-slice.csv").open() as f:
            row=next(csv.DictReader(f))
        self.assertEqual(v.check(dict(row,phone="617-555-1234"),row,dt.date(2026,11,30))[0],"FAIL")

    def test_event_source_and_date(self):
        row = dict(event_date="2026-12-21",event_weekday="Monday",event_name="Winter Social",
                   event_url="https://www.instagram.com/p/abc/",need_1_url="https://www.instagram.com/p/abc/",
                   pages_opened="https://www.instagram.com/p/abc/",contact_source_url="https://www.instagram.com/venue.boston/",
                   need_1="Confirmed upcoming paid event",need_1_quote="December 21, 2026",
                   need_2="DM-only registration",need_2_url="https://www.instagram.com/p/abc/",
                   need_2_quote="DM only",tier="A")
        p = dict(url="https://www.instagram.com/venue.boston/",links=[])
        old=v.FETCH
        try:
            v.FETCH=lambda url:dict(url=url,status="200",authors=["venue.boston"],
                                  text="Winter Social December 21, 2026 $20 DM only",links=[])
            self.assertEqual(v.event_check(row,p,dt.date(2026,11,30))[0],"PASS")
            self.assertEqual(v.event_check(row,p,dt.date(2026,12,22))[0],"FAIL")
            v.FETCH=lambda url:dict(url=url,status="200",authors=["other_venue"],
                                  text="Winter Social December 21, 2026 $20 DM only",links=[])
            self.assertEqual(v.event_check(row,p,dt.date(2026,11,30))[0],"CHECK")
        finally:
            v.FETCH=old


if __name__=="__main__":
    unittest.main()
