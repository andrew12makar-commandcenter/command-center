"""Positive evidence of event-promotion work, from the organizer's own listing."""
import re

# Labels, visible wording and call-sheet tier. Tier B asks about the visible friction.
SIGNALS = {
    "DM-only registration": (r"\b(?:dm only|by dm only|only by dm|dm (?:us |to )?(?:reserve|rsvp|register|book))\b", "A"),
    "Phone reservations": (r"\b(?:call(?: us)?(?: at [0-9() .+-]+)? to (?:reserve|rsvp|register|book)|(?:reserve|rsvp|register|book) by phone|phone reservations only)\b", "A"),
    "Email reservations": (r"\b(?:email(?: us)?(?: at [^\s]+@[^\s]+)? to (?:reserve|rsvp|register|book)|(?:reserve|rsvp|register|book) by email)\b", "A"),
    "In-person signup": (r"\b(?:(?:register|sign up|reserve) in person|(?:sign up|register) at (?:the )?(?:front desk|box office))\b", "A"),
    "Downloadable registration form": (r"\b(?:download (?:the |our )?(?:registration|application|rsvp) form|(?:registration|application|rsvp) form \(pdf\))\b", "B"),
    "Sponsor or vendor details by request": (r"\b(?:(?:email|contact) (?:us )?for (?:the |our )?(?:sponsor(?:ship)?|vendor|exhibitor) (?:packet|application|details|information)|(?:sponsor(?:ship)?|vendor|exhibitor) (?:packet|application|details|information) (?:available )?(?:on|upon|by) request)\b", "B"),
    "Event details pending": (r"\b(?:(?:start time|door time|full schedule|event schedule|session schedule|venue room)\s*[:–—-]?\s*(?:tbd|to be announced))\b", "B"),
}
ONLINE = re.compile(r"\b(?:link in bio|buy tickets|register online|register here|book online|tickets online|online registration|ticket link|tickets available here|rsvp online|rsvp here|reserve online|reserve your seat online)\b", re.I)
CLOSED = re.compile(r"\b(?:sold out|registration (?:is )?closed|event (?:is )?cancel(?:led|ed)|tickets (?:are )?unavailable|members only|private event|invitation only)\b", re.I)
PURPOSE = re.compile(r"\b(?:register|registration|rsvp|reservations?|reserve|tickets?|sponsor(?:ship)?|vendors?|exhibitors?|capacity|seats?|fundraiser|benefit|book by|booking)\b", re.I)


def match_signal(label, quote):
    rule = SIGNALS.get(label)
    return bool(rule and re.search(rule[0], quote, re.I))


def tier_for(label):
    return "A" if label == "Broken ticket link" else SIGNALS.get(label, ("", ""))[1]
