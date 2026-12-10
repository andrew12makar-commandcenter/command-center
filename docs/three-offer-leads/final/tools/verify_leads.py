#!/usr/bin/env python3
"""Check saved Grok CSVs against their supplied slices and public evidence.

Run from the packet folder: python3 -I tools/verify_leads.py outputs/*.csv
Writes a reviewed CSV per input and a single morning-call-sheet.csv.
"""
import csv
import datetime as dt
import functools
import importlib.util
import re
import sys
import unicodedata
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import urlsplit

from zoneinfo import ZoneInfo

def load_local(module_name):
    file = Path(__file__).resolve().with_name(module_name + ".py")
    spec = importlib.util.spec_from_file_location(module_name, file)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


SCRIPTS = load_local("call_scripts")
EVENT = load_local("event_signals")
HERE = Path(__file__).resolve().parent
SPEC = importlib.util.spec_from_file_location("public_pages", HERE / "public_pages.py")
PUBLIC = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(PUBLIC)
GLOBAL_BLOCK = {
    "yelp.com", "angi.com", "yellowpages.com", "bbb.org", "google.com", "facebook.com",
    "instagram.com", "tiktok.com", "pages.dev", "vercel.app", "wixsite.com", "weebly.com",
    "blogspot.com", "wordpress.com", "godaddysites.com", "carrd.co", "lovable.app",
    "webflow.io", "business.site",
}
DIRECTORY = {"checkbook.org", "bestprosintown.com", "loc8nearme.com",
             "reviews.birdeye.com", "experience.com"}
TICKETS = {"eventbrite.com", "axs.com", "ticketmaster.com", "ticketweb.com",
           "tixr.com", "dice.fm", "etix.com"}
ALIASES = {"avenue": "ave", "street": "st", "road": "rd", "drive": "dr", "place": "pl",
           "square": "sq", "parkway": "pkwy", "north": "n", "south": "s", "east": "e",
           "west": "w", "mount": "mt"}
IDENTITY_FIELDS = ("lead_id", "offer", "business_name", "street", "city", "state",
                   "postcode", "phone", "timezone", "source_type", "source_url",
                   "overture_id", "overture_confidence", "overture_updated", "location_count",
                   "checked_at", "website", "facebook", "government_record")
EXAMPLE = re.compile(r"\.test\b|555-01\d{2}", re.I)
TRADE = re.compile(r"\b(plumb(?:er|ing)|hvac|heating|electric(?:ian|al)?|auto repair|auto body|roofing|locksmith|appliance repair|garage door|carpet cleaning)\b", re.I)
REPEAT = re.compile(r"\b(barber(?:shop)?|haircuts?|hair cut|hair salon|nail salon|manicure|pedicure|lashes|waxing|massage|pet grooming|dog grooming|detailing)\b", re.I)
PHONE = re.compile(r"(?<!\d)(?:\+?1[ .()-]*)?\(?[2-9]\d{2}\)?[ .-]*\d{3}[ .-]*\d{4}(?!\d)")
FETCH = functools.lru_cache(maxsize=700)(PUBLIC.fetch)


def norm(s):
    ascii_text = unicodedata.normalize("NFKD", s.lower()).encode("ascii", "ignore").decode()
    return " ".join(re.findall(r"[a-z0-9]+", ascii_text.replace("&", " and ")))


def name(s):
    return re.sub(r"\b(inc|llc|co|corp|ltd)$", "", norm(s)).strip()


def street(s):
    return " ".join(ALIASES.get(w, w) for w in norm(s).split())


def contains(phrase, text):
    return bool(phrase) and f" {phrase} " in f" {text} "


def host(url):
    return (urlsplit(url).hostname or "").lower().removeprefix("www.")


def domain_matches(a, b):
    return bool(b) and (a == b or a.endswith("." + b))


def source_kind(url):
    h = host(url)
    path = urlsplit(url).path.lower()
    if ig_handle(url):
        return "instagram_profile_match"
    if not h or any(domain_matches(h, b) for b in GLOBAL_BLOCK):
        return ""
    if h in {"maps.apple.com","waze.com","cityseekr.com","linktr.ee","tripadvisor.com","mapquest.com"}:
        return ""
    if h == "fresha.com":
        return "booking_profile_match" if re.fullmatch(r"/a/[^/]+/?", path) else ""
    if h == "booksy.com":
        return "booking_profile_match" if re.match(r"^/en-us/\d+_", path) else ""
    if re.fullmatch(r"[^.]+\.setmore\.com", h):
        return "booking_profile_match"
    if h == "reviews.birdeye.com":
        return "directory_match" if re.fullmatch(r"/[^/]+-\d+/?", path) else ""
    if h in DIRECTORY:
        if len(path.strip("/").split("/")) < 2 or re.search(r"/(?:search|category|results)(?:/|$)", path):
            return ""
        return "directory_match"
    if h in TICKETS:
        return ""
    return "website_match"


def digits(value):
    return re.sub(r"\D", "", value)[-10:]


def phone_seen(value, text):
    return bool(value) and any(digits(match.group()) == value for match in PHONE.finditer(text))


def same_contact(row, text):
    address = street(row["street"])
    number = digits(row["phone"])
    if not address or len(number) != 10:
        return False
    # Keep the street and phone together. Global matches can be two different branches.
    normalized = street(text)
    pattern = r"(?<!\d)" + r"\s*".join([number[:3], number[3:6], number[6:]]) + r"(?!\d)"
    for m in re.finditer(r"\b" + re.escape(address) + r"\b", normalized):
        nearby = normalized[max(0, m.start()-180):m.end()+180]
        declared_locality = [x for x in (norm(row.get("city","")), norm(row.get("postcode",""))) if x]
        location_ok = not declared_locality or any(contains(value, nearby) for value in declared_locality)
        locality_numbers = {digits(match.group()) for match in PHONE.finditer(nearby)}
        if location_ok and locality_numbers == {number} and re.search(pattern, nearby) and phone_seen(number, text):
            return True
    return False


def ig_handle(url):
    match = re.fullmatch(r"/([A-Za-z0-9_.]{1,30})/?", urlsplit(url).path)
    if host(url) == "instagram.com" and match and match[1].lower() not in {"p","reel","explore","accounts","stories"}:
        return match[1].lower()
    return ""


def instagram_post_key(url):
    if host(url) != "instagram.com":
        return None
    parts = urlsplit(url).path.strip("/").split("/")
    if len(parts) not in {2,3} or parts[-2] not in {"p","reel"} or not re.fullmatch(r"[A-Za-z0-9_-]+", parts[-1]):
        return None
    return parts[-2], parts[-1]


def instagram_caption(post, url, profile):
    metadata = post.get("metadata", {})
    canonical = metadata.get("og:url", "")
    if not instagram_post_key(url) or instagram_post_key(canonical) != instagram_post_key(url):
        return ""
    parts = urlsplit(canonical).path.strip("/").split("/")
    canon_owner = parts[0].lower() if len(parts) == 3 else ""
    if canon_owner != profile and profile not in post.get("authors", []):
        return ""
    if canon_owner and canon_owner != profile:
        return ""
    return metadata.get("og:description", "")


def date_is_visible(date, text):
    month = r"(?:" + date.strftime("%B") + "|" + date.strftime("%b") + r"\.?)"
    written = r"\b" + month + r"\s+0?" + str(date.day) + r"(?:st|nd|rd|th)?[,]?\s+" + str(date.year) + r"\b"
    return bool(re.search(written, text, re.I) or date.isoformat() in text)


def event_check(row, identity_page, today):
    try:
        date = dt.date.fromisoformat(row["event_date"])
    except ValueError:
        return "FAIL", "Invalid event date"
    if (date < today or not dt.date(2026,12,15) <= date <= dt.date(2027,3,15)
            or date.strftime("%A").lower() != row["event_weekday"].lower()):
        return "FAIL", "Invalid campaign date or weekday"
    url = row["event_url"]
    if not row["event_name"].strip() or url != row["need_1_url"] or url not in row["pages_opened"].split(" | "):
        return "FAIL", "Missing event identity or opened source"
    instagram = host(url) == "instagram.com"
    if instagram:
        if not re.fullmatch(r"/(?:p|reel)/[A-Za-z0-9_-]+/?", urlsplit(url).path):
            return "FAIL", "Instagram evidence needs a permanent post or reel"
        profile = ig_handle(row["contact_source_url"])
        owner_linked = profile and (profile == ig_handle(identity_page["url"]) or any(ig_handle(link) == profile for link in identity_page["links"]))
        if not owner_linked:
            return "CHECK", "Human must corroborate the venue account against independent location evidence"
    elif host(url) != host(identity_page["url"]) or row["identity_check"] != "website_match":
        return "FAIL", "Unlinked event publisher"
    quote = row["need_1_quote"]
    gap = row["need_2"]
    tier = EVENT.tier_for(gap)
    if row["need_1"] not in {"Confirmed upcoming event", "Confirmed upcoming paid event"} or not quote.strip() or not tier:
        return "FAIL", "Upcoming event or supported promotion signal missing"
    ep = read(url)
    text = ep["text"]
    caption = ""
    if instagram:
        caption = instagram_caption(ep, url, profile)
        if caption:
            text = caption
    if ep["status"] != "200" or host(ep["url"]) != host(url):
        return "CHECK", "Event evidence unavailable or image-only; inspect the cited post"
    if instagram and not caption and profile not in ep.get("authors", []):
        return "CHECK", "Public post author could not be reproduced"
    # Nearby text with a second event date cannot establish which listing owns the signal.
    local = re.search(re.escape(row["event_name"]), text, re.I)
    if not local:
        return "CHECK", "Event title could not be reproduced"
    context = text[max(0,local.start()-100):local.end()+500]
    dates = re.findall(r"\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z.]*\s+\d{1,2}(?:st|nd|rd|th)?[,]?\s+20\d{2}\b|\b20\d{2}-\d{2}-\d{2}\b", context, re.I)
    if (not date_is_visible(date, context) or not contains(norm(quote), norm(context))
            or any(not date_is_visible(date, candidate) for candidate in dates)):
        return "CHECK", "Explicit event date and quoted evidence were not reproduced together"
    if not instagram and urlsplit(url).path.rstrip("/") in {"", "/events", "/calendar", "/shows"}:
        return "CHECK", "Open the individual event listing to confirm the signal"
    if EVENT.CLOSED.search(context):
        return "CHECK", "Event may be private, closed, cancelled or sold out"
    if gap == "Broken ticket link":
        ticket = row["ticket_url"]
        allowed = TICKETS | {host(identity_page["url"])}
        if ticket not in ep["links"] or row["need_2_url"] != ticket or host(ticket) not in allowed:
            return "CHECK", "Ticket link not independently bound to listing"
        target = read(ticket)
        if (target["status"] not in {"404","410"} or row["need_2_quote"] != "observed: HTTP " + target["status"]
                or host(target["url"]) not in allowed):
            return "CHECK", "Broken ticket link unconfirmed"
    else:
        evidence = row["need_2_quote"]
        if row["need_2_url"] != url or not EVENT.match_signal(gap, evidence) or not contains(norm(evidence), norm(context)):
            return "CHECK", "Promotion signal not reproduced within the named event"
        if (row["ticket_url"] or EVENT.ONLINE.search(context)
                or any(host(link) in TICKETS for link in ep["links"])):
            return "CHECK", "Potential working registration route needs review"
        if not EVENT.PURPOSE.search(context) and gap == "Event details pending":
            return "CHECK", "No RSVP, revenue or sponsorship objective shown"
    if row["tier"] != tier:
        return "FAIL", "Tier does not match the evidence"
    return "PASS", "Publisher, upcoming event and specific promotion signal rechecked"


def read(url):
    try:
        p = urlsplit(url)
        if p.scheme not in {"https", "http"} or not p.hostname or p.username or p.password:
            return {"status": "invalid", "url": url, "text": "", "links": []}
        return FETCH(url)
    except ValueError:
        return {"status": "invalid", "url": url, "text": "", "links": []}


def check(row, original, today):
    if not original or any(row[k] != original[k] for k in IDENTITY_FIELDS):
        return "FAIL", "Unknown lead ID or changed candidate identity"
    if row["verify_status"] != "kept":
        return "FAIL", "Bot rejection or unchecked row: " + row["reject_reason"]
    if EXAMPLE.search(" ".join(row.values())) or row["reject_reason"] or row["phone_conflict"] == "yes":
        return "FAIL", "Example values, phone conflict, or rejection"
    identity = row["identity_url"]
    opened = set(row["pages_opened"].split(" | "))
    ident = row["identity_check"]
    if (identity not in opened or identity != row["phone_source_url"]
            or ident not in {"website_match", "booking_profile_match", "directory_match","instagram_profile_match"}
            or source_kind(identity) != ident):
        return "FAIL", "Identity and phone must share an eligible opened source"
    if (row["next_action"] != "call" or row["best_call_window_et"] != original["best_call_window_et"]
            or not re.fullmatch(r"\d{2}:\d{2}-\d{2}:\d{2}", row["best_call_window_et"])):
        return "CHECK", "Held or outside assigned call window"
    p = read(identity)
    if p["status"] != "200":
        return "CHECK", "Identity page unavailable: " + p["status"]
    if source_kind(p["url"]) != ident:
        return "FAIL", "Identity redirected to a disallowed source"
    if ident == "website_match":
        root = host(original["website"])
        slug = name(row["business_name"]).replace(" ", "")
        h = host(p["url"])
        if not (domain_matches(h, root) or slug in h.replace("-", "")):
            return "CHECK", "Confirm the business owns this domain"
    text = p["text"]
    if (not contains(name(row["business_name"]), norm(text))
            or not contains(street(row["street"]), street(text))
            or not phone_seen(digits(row["phone"]), text)):
        return "CHECK", "Name, street and exact phone did not all appear in readable text"
    if not same_contact(row, text):
        return "CHECK", "Phone ambiguous or missing beside the exact location"
    if re.search(r"permanently closed|we have permanently closed", text, re.I):
        return "CHECK", "Possible closure"
    if ident == "instagram_profile_match" and row["offer"] != "event_promotion":
        return "FAIL", "Instagram route is for event offers"
    if row["offer"] == "event_promotion":
        return event_check(row, p, today)
    if ident == "booking_profile_match" and not re.search(r"\b(book|schedule)\b", text, re.I):
        return "CHECK", "Direct booking control needs manual confirmation"
    if row["offer"] != "event_promotion":
        labels = {"customer_retention": ("Repeat-visit discovery signal", "Published booking limitation"),
                  "missed_call_recovery": ("Phone follow-up discovery signal", "Voicemail follow-up")}
        if row["offer"] not in labels or row["need_1"] != labels[row["offer"]][0]:
            return "FAIL", "Missing the required offer signal"
        first = norm(row["need_1_quote"])
        second = norm(row["need_2_quote"])
        recovery = row["offer"] == "missed_call_recovery"
        call_phrases = {"call to schedule", "call for a free estimate", "call us", "call now"}
        valid = (TRADE.search(first) or (ident == "website_match" and first in call_phrases)) if recovery else REPEAT.search(first)
        if not valid:
            return "FAIL", "Quoted evidence does not support the required offer signal"
        allowed_second = ({"leave a message", "leave us a message"} if recovery
                          else {"walk ins only", "appointments by phone only"})
        if row["need_2"] and (row["need_2"] != labels[row["offer"]][1]
                              or second not in allowed_second or ident == "directory_match"):
            return "FAIL", "Unrecognized second signal"
    for i in (1, 2):
        label, quote, u = (row[f"need_{i}{suffix}"] for suffix in ("", "_quote", "_url"))
        if not label and i == 2 and not quote and not u and row["offer"] != "event_promotion":
            continue
        if not label or not quote or u not in opened or len(quote.split()) > 12:
            return "FAIL", f"Need {i} lacks short, opened evidence"
        if row["offer"] == "event_promotion" and i == 2:
            continue
        if quote.lower().startswith(("data:", "observed:")):
            return "FAIL", f"Need {i} uses unsupported inference"
        if u != identity and not domain_matches(host(u), host(p["url"])):
            return "CHECK", f"Need {i} uses a separate evidence host"
        evidence = p if u == identity else read(u)
        if host(evidence["url"]) != host(p["url"]) or evidence["status"] != "200" or not contains(norm(quote), norm(evidence["text"])):
            return "CHECK", f"Need {i} quote could not be reproduced"
    if ident == "directory_match":
        return "CHECK", "Confirm the single listing contains name, street and phone together"
    expected = "A" if row["need_2"] else "B"
    if row["tier"] != expected or not row["opener"]:
        return "FAIL", "Tier or opener does not match the evidence"
    return "PASS", "Readable first-party identity and quoted signal rechecked"


def main(args):
    root = HERE.parent
    inputs = {}
    for p in (root / "inputs").glob("*-slice.csv"):
        with p.open(newline="", encoding="utf-8-sig") as f:
            reader = csv.DictReader(f)
            inputs.update({r["lead_id"]: (reader.fieldnames, r) for r in reader})
    if not inputs:
        sys.exit("Run tools/build_prompts.py to create the three input slices.")
    prepared = {}
    sources = list((root/"bots").glob("*-slice.csv")) + list((root/"results/ready-baseline").glob("*.csv"))
    for file in sources:
        with file.open(newline="") as f:
            prepared.update((r["lead_id"], r) for r in csv.DictReader(f))
    rows_by_file = []
    for file in map(Path, args):
        with file.open(newline="", encoding="utf-8-sig") as f:
            reader = csv.DictReader(f, strict=True)
            header, rows = reader.fieldnames, list(reader)
        if not rows or not any(header == x[0] for x in inputs.values()):
            sys.exit(f"Empty file or unexpected header: {file}")
        if any(r.get(None) or any(v is None for v in r.values()) for r in rows):
            sys.exit(f"CSV column count does not match the header: {file}")
        rows_by_file.append((file, header, rows))
    with (root / "inputs/suppress-demo-clients.csv").open(newline="", encoding="utf-8-sig") as f:
        suppress = list(csv.DictReader(f))
    suppressed_names = {name(row["business_name"]) for row in suppress}
    suppressed_streets = {street(row["street"]) for row in suppress if row["street"]}
    now = dt.datetime.now(ZoneInfo("America/New_York"))
    today = now.date()
    # Repeated or contradictory outputs must be resolved before either copy can be called.
    ids = {}
    for _, _, rows in rows_by_file:
        for row in rows:
            ids[row["lead_id"]] = ids.get(row["lead_id"],0) + 1
    seen = set()
    ready = []
    reviews = []
    imports = {}
    for file, header, rows in rows_by_file:
        def verify(row):
            try:
                if ids[row["lead_id"]] != 1:
                    return "CHECK", "Duplicate output ID: submit one final row"
                if name(row["business_name"]) in suppressed_names or street(row["street"]) in suppressed_streets:
                    return "FAIL", "Business is suppressed"
                template = prepared.get(row["lead_id"])
                if template is None:
                    return "FAIL", "Outside assigned queue"
                if row["verify_status"] == "kept" and row["offer"] != "event_promotion":
                    if any(row[k] != v for k,v in template.items() if k not in {"verify_status","verified_at"}):
                        return "FAIL", "Prepared evidence or opener changed"
                if row["verify_status"] == "kept" and row["verified_at"] not in {"2026-11-30","2026-12-01"}:
                    return "FAIL", "Missing campaign verification date"
                baseline_header, baseline = inputs.get(row["lead_id"], (None, None))
                return check(row, baseline if header == baseline_header else None, today)
            except (ValueError, KeyError) as e:
                return "FAIL", f"Malformed evidence: {e}"

        def verify_and_script(row):
            result = verify(row)
            if result[0] != "PASS":
                return result, {}
            identity = read(row["identity_url"])
            owner, role, source = SCRIPTS.find_owner(
                row, identity, read, lambda a,b: host(a) == host(b), name
            )
            return result, {
                "public_owner_name": owner, "public_owner_role": role,
                "public_owner_source": source, "full_call_script": SCRIPTS.compose(row, owner),
                "phone_checked_at_et": now.isoformat(timespec="minutes"),
            }

        with ThreadPoolExecutor(max_workers=10) as ex:
            checks = list(ex.map(verify_and_script, rows))
        notes = []
        for row, ((status, detail), script) in zip(rows, checks):
            key = (name(row["business_name"]), street(row["street"]), norm(row["city"]))
            if status == "PASS" and (key in seen or digits(row["phone"]) in seen):
                status, detail = "CHECK", "Possible duplicate business or phone across files"
            notes.append({**row, "morning_check": status, "morning_notes": detail,
                          "morning_checked_at": today.isoformat()})
            window = row["best_call_window_et"]
            if status == "PASS" and row["next_action"] == "call" and re.fullmatch(r"\d\d:\d\d-\d\d:\d\d", window):
                seen.update((key, digits(row["phone"])))
                ready.append(dict(row, **script))
                imports.setdefault(row["offer"], []).append(dict(notes[-1], **script))
            elif status == "CHECK":
                reviews.append(dict(row, morning_notes=detail))
        write_csv(file.with_suffix(".checked.csv"), header + ["morning_check", "morning_notes", "morning_checked_at"], notes)
        print(file, {s: sum(r["morning_check"] == s for r in notes) for s in ("PASS", "CHECK", "FAIL")})
    script_fields = ["phone_checked_at_et","public_owner_name","public_owner_role","public_owner_source","full_call_script"]
    for offer in ("missed_call_recovery","customer_retention","event_promotion"):
        fields = next(h for h,r in inputs.values() if r["offer"] == offer)
        write_csv(Path(offer+"-import.csv"), fields+["morning_check","morning_notes","morning_checked_at"] + script_fields, imports.get(offer,[]))
    write_csv(Path("manual-review.csv"), ["lead_id","business_name","phone","street","identity_url","contact_source_url","event_url","need_2_url","morning_notes"], reviews)
    priority = {line["lead_id"] for _, line in inputs.values() if "On Andrew's lead-generator list" in line["notes"]}
    ready.sort(key=lambda r: (r["lead_id"] not in priority, r["tier"], r["best_call_window_et"], r["lead_id"]))
    cols = ["lead_id", "offer", "tier", "business_name", "city", "best_call_window_et",
            "phone", "identity_url", "opener", "owner_question", *script_fields]
    write_csv(Path("morning-call-sheet.csv"), ["call_order", *cols, "result", "demo_time", "cash_collected"],
              [{**r, "call_order": i} for i, r in enumerate(ready, 1)])
    print(f"morning-call-sheet.csv: {len(ready)} rows")


def write_csv(path, header, rows):
    with path.open("w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=header, extrasaction="ignore", quoting=csv.QUOTE_ALL, lineterminator="\n")
        w.writeheader()
        for row in rows:
            w.writerow({k: "'" + v if isinstance(v, str) and re.match(r"^[=+@\-\t\r]", v) else v
                        for k, v in row.items()})


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    main(sys.argv[1:])
