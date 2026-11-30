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

    def test_phone_requires_correct_locality_and_no_conflicting_number(self):
        row = {"phone":"617-555-1234","street":"14 Meadow Street","city":"Boston","postcode":"02130"}
        self.assertTrue(v.same_contact(row,"14 Meadow St Boston MA 617-555-1234"))
        self.assertFalse(v.same_contact(row,"14 Meadow St Revere MA 617-555-1234"))
        self.assertFalse(v.same_contact(row,"14 Meadow St Boston MA 617-555-1234 or 617-555-1777"))
        self.assertTrue(v.same_contact(row,"14 Meadow St Boston MA 617-555-1234 "+("separate location "*30)+"617-555-1777"))

    def test_published_owner_is_source_linked(self):
        row = {"business_name":"Winters Roofing","identity_check":"website_match"}
        homepage = {"url":"https://winters.example.net/", "text":"Winters Roofing", "links":["https://winters.example.net/about"]}
        about = {"url":"https://winters.example.net/about","status":"200","text":"Winters Roofing | Owner: Jordan Winters"}
        same = lambda a,b: v.host(a) == v.host(b)
        self.assertEqual(v.SCRIPTS.find_owner(row,homepage,lambda _:about,same,v.name),("Jordan Winters","owner",about["url"]))
        about["text"] = "Winters Roofing | Meet customer Jordan Winters"
        self.assertEqual(v.SCRIPTS.find_owner(row,homepage,lambda _:about,same,v.name),("","",""))

    def test_false_sources(self):
        self.assertEqual(v.source_kind("https://www.fresha.com/lp/en/"),"")
        self.assertEqual(v.source_kind("https://www.instagram.com/p/event/"),"")
        self.assertEqual(v.source_kind("https://www.instagram.com/venue.boston/"),"instagram_profile_match")

    def test_event_signal_rules(self):
        rules = v.EVENT
        cases = (
            ("Phone reservations", "Call us to reserve", "A"),
            ("Email reservations", "Email to RSVP", "A"),
            ("In-person signup", "Register in person", "A"),
            ("Downloadable registration form", "Download the registration form", "B"),
            ("Sponsor or vendor details by request", "Contact us for the sponsor packet", "B"),
            ("Event details pending", "Start time: TBD", "B"),
        )
        for label, quote, tier in cases:
            with self.subTest(label=label):
                self.assertTrue(rules.match_signal(label,quote))
                self.assertEqual(rules.tier_for(label),tier)
        self.assertFalse(rules.match_signal("Email reservations","Email us with questions"))
        self.assertFalse(rules.match_signal("Event details pending","Details coming soon"))
        self.assertTrue(rules.ONLINE.search("RSVP here"))

    def test_free_event_with_phone_reservations_and_alternate_online_route(self):
        event = "https://hall.example.net/events/winter-social"
        row = dict(event_date="2026-12-21",event_weekday="Monday",event_name="Winter Social",
                   event_url=event,need_1_url=event,pages_opened=event,identity_check="website_match",
                   need_1="Confirmed upcoming event",need_1_quote="December 21, 2026",
                   need_2="Phone reservations",need_2_url=event,need_2_quote="Call us to reserve",ticket_url="",tier="A")
        old=v.FETCH
        identity=dict(url="https://hall.example.net/",links=[])
        try:
            def verdict(text):
                v.FETCH=lambda url:dict(url=url,status="200",links=[],text=text)
                return v.event_check(row,identity,dt.date(2026,11,30))[0]
            self.assertEqual(verdict("Winter Social December 21, 2026 Free event. Call us to reserve."),"PASS")
            self.assertEqual(verdict("Winter Social December 21, 2026 Free event. Call us to reserve or register online."),"CHECK")
            self.assertEqual(verdict("Winter Social December 21, 2026. Other event December 22, 2026. Call us to reserve."),"CHECK")
            self.assertEqual(verdict("Winter Social December 21, 2026. Call us to reserve. Sold out."),"CHECK")
        finally:
            v.FETCH=old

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
                   need_2_quote="DM only",ticket_url="",tier="A")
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
            v.FETCH=lambda url:dict(url=url,status="200",authors=[],text="",links=[],
                                  metadata={"og:url":"https://www.instagram.com/venue.boston/p/abc/","og:description":"Winter Social Dec. 21, 2026 $20 DM only"})
            self.assertEqual(v.event_check(dict(row,need_1_quote="Dec. 21, 2026"),p,dt.date(2026,11,30))[0],"PASS")
            v.FETCH=lambda url:dict(url=url,status="200",authors=["venue.boston"],links=[],
                                  text="Winter Social Dec. 21, 2026 $20 DM only, or link in bio")
            self.assertEqual(v.event_check(row,p,dt.date(2026,11,30))[0],"CHECK")
            v.FETCH=lambda url:dict(url=url,status="403",authors=[],links=[],text="")
            self.assertEqual(v.event_check(row,p,dt.date(2026,11,30))[0],"CHECK")
        finally:
            v.FETCH=old


if __name__=="__main__":
    unittest.main()
