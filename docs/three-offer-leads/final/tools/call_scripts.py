"""Compose talk tracks from evidence admitted by the lead verifier."""
import re
from urllib.parse import urlsplit

PERSON = r"[A-Z][a-z]+(?:[-'][A-Z]?[a-z]+)?(?: [A-Z][a-z]+(?:[-'][A-Z]?[a-z]+)?){1,2}"
ROLE = r"(?i:owner|co-owner|founder|co-founder)"
BIO = re.compile(rf"\b(?P<name>{PERSON})\s*,?\s+is (?:the )?(?P<role>{ROLE}) of\s+(?P<business>[^.!?]{{3,80}})")
LEADERSHIP = re.compile(rf"\b(?P<name>{PERSON})\s*[,|–—:]\s*(?P<role>{ROLE})\b")
OWNER_LABEL = re.compile(rf"\b(?P<role>{ROLE})\s*[:–—-]\s*(?P<name>{PERSON})\b")
FOLLOWUP = {
    "missed_call_recovery": (
        "When everyone is on a job, who follows up with customers who call and get voicemail?",
        "I can set up a callback task so the team can see who's waiting and who owns the follow-up.",
        "If the current system supports it, setup starts at $500. A new line starts at $750."
    ),
    "customer_retention": (
        "How do you follow up when a customer is due to book again?",
        "I can set up one rebooking follow-up around the tool and customer permissions you already have.",
        "Setup starts at $500 with an existing system or $750 from scratch."
    ),
    "event_promotion": (
        "Who’s handling promotion and signups for that event?",
        "I can build one page guests can open from your social posts, with the event details and the signup route you already use.",
        "A single event page starts at $1,000."
    ),
}


def find_owner(row, page, get_page, same_host, normalized_name):
    if row["identity_check"] != "website_match":
        return "", "", ""
    owner_pages = [page]
    about = next((url for url in page["links"] if same_host(url, page["url"])
                  and re.search(r"/(?:about(?:-us)?|our-story|meet-the-owner)/?$", urlsplit(url).path, re.I)), "")
    if about:
        detail = get_page(about)
        if detail["status"] == "200" and same_host(detail["url"], page["url"]):
            owner_pages.append(detail)
    identity = normalized_name(row["business_name"])
    for source in owner_pages:
        text = " ".join(source["text"].split())
        if identity not in normalized_name(text):
            continue
        matches = [m for m in BIO.finditer(text) if identity in normalized_name(m["business"])]
        # A bare owner label can refer to a guest or a different listing.
        people = {(m["name"], m["role"].lower()) for m in matches
                  if m["role"].lower() in {"owner","co-owner"}}
        if not people and source is not page:
            labels = {(m["name"], m["role"].lower()) for m in OWNER_LABEL.finditer(text)}
            if not labels:
                labels = {(m["name"], m["role"].lower()) for m in LEADERSHIP.finditer(text)
                          if normalized_name(m["name"]) != identity}
            people = {(person, role) for person, role in labels
                      if role in {"owner","co-owner"} and not re.search(
                          rf"history.{{0,30}}{re.escape(person)}|{re.escape(person)}.{{0,45}}established .{{0,30}} in 19[0-9]{{2}}",
                          text, re.I)}
        people = {(person, role) for person, role in people
                  if not re.search(r"\b(?:Master|Barber|Salon|Team|Company|Staff|Manager|History)\b", person)}
        if len(people) == 1:
            person, role = next(iter(people))
            return person, role, source["url"]
    return "", "", ""


def compose(row, owner):
    question, offer, price = FOLLOWUP[row["offer"]]
    biz = row["business_name"]
    greeting = (f"Hi, is {owner.split()[0]} available? I'm Andrew. Is this {biz} in {row['city']}?"
                if owner else f"Hi, I'm Andrew. Is this {biz} in {row['city']}?")
    signal = " ".join(row["need_1_quote"].split())[:100]
    fact = (f"I saw your listing for {row['event_name']} on {row['event_date']}."
            if row["offer"] == "event_promotion" else f"I saw “{signal}” on your business page.")
    qualifier = ""
    voicemail_topic = "your customer follow-up"
    if row["offer"] == "missed_call_recovery":
        terms = ("hvac", "plumbing", "roofing", "electrical", "auto repair", "carpet cleaning", "locksmith")
        service = next((t for t in terms if t in signal.lower() or t in row.get("category","").lower()), "service")
        qualifier = f"On a busy {service} day, how would you know if a first-time caller was still waiting?"
    elif row["offer"] == "customer_retention":
        qualifier = f"For someone who books {signal.lower()}, when would it feel natural to invite them back?"
        if len(signal.split()) == 1:
            qualifier = "Which repeat service would you most want customers to book again?"
    else:
        voicemail_topic = f"how guests find and sign up for {row['event_name']}"
        qualifier = {
            "DM-only registration": "Are you still taking reservations through Instagram messages?",
            "Broken ticket link": "Is there a replacement for the ticket link?",
            "Phone reservations": "How does your team keep track of event reservations that come in by phone?",
            "Email reservations": "How does your team track event RSVPs that come in by email?",
            "In-person signup": "Would guests need to sign up before arriving?",
            "Downloadable registration form": "Would it help to put the form and the event information at one link?",
            "Sponsor or vendor details by request": "Would it help to give prospective partners one link for event details and the packet?",
            "Event details pending": "Who will update the public schedule once the remaining details are set?",
        }.get(row["need_2"], "What would make the event easier for guests to register for?")
    return "\n".join([
        f"Open: {greeting} {fact} Do you have 30 seconds?",
        f"Ask: {question}",
        f"Follow-up: {qualifier}",
        f"If there is a gap: {offer} {price}",
        "Close: Would a ten-minute demo today or tomorrow help? What time works?",
        "If they already have it covered: Got it. Thanks for taking the call.",
        f"Voicemail: Hi, it's Andrew calling for {biz}. I had a quick question about {voicemail_topic}. You can reach me at [your callback number].",
    ])
