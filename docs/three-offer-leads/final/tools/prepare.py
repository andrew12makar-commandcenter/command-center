"""Build pinned bot attachments and candidate dispositions from the supplied candidate slices."""
import csv
import json
import re
import sys
from pathlib import Path
from urllib.parse import urlencode, urlsplit

from verify_leads import (REPEAT, TRADE, contains, digits, host, ig_handle, name,
                          same_contact, source_kind, street, write_csv, norm)

ROOT = Path(__file__).resolve().parent.parent
MUTABLE = """tier score phone_source_url phone_verification need_1 need_1_quote need_1_url
need_2 need_2_quote need_2_url identity_check identity_url next_action opener owner_question
booking_tool booking_url price_path repeat_interval existing_tools_seen pages_opened
verify_status verified_at reject_reason contact_name contact_role contact_source_url""".split()


def instruction(row, pages, suppressed, suppress_streets):
    r = dict(row, **dict.fromkeys(MUTABLE, ""))
    r.update(verify_status="rejected", reject_reason="not_confirmed_online", next_action="hold")
    if name(r["business_name"]) in suppressed or street(r["street"]) in suppress_streets:
        r["reject_reason"] = "suppressed"
        return r
    if r["phone_conflict"] == "yes":
        r["reject_reason"] = "phone_conflict"
        return r
    if row["lead_id"] in {"RET-005","RET-039"}:
        r["reject_reason"]="closed_tuesday"
        return r
    for page in pages.values():
        url, body = page["url"], page["text"]
        kind = source_kind(url)
        if page["status"] != "200" or kind not in {"website_match","booking_profile_match"}:
            continue
        if not contains(name(r["business_name"]), norm(body)) or not same_contact(r,body):
            continue
        if re.search(r"permanently closed|only sell supplies|do not provide locksmith services|don't provide locksmith services",body,re.I):
            continue
        for ev in pages.values():
            if ev["status"] != "200" or host(url) != host(ev["url"]):
                continue
            recovery = r["offer"] == "missed_call_recovery"
            signal = TRADE.search(ev["text"]) if recovery else REPEAT.search(ev["text"])
            if not signal:
                continue
            phrase = signal[0]
            label = "Phone follow-up discovery signal" if recovery else "Repeat-visit discovery signal"
            question = ("When nobody can pick up, who handles the callback?" if recovery else
                        "How do you follow up with customers when they're due back?")
            r.update(identity_url=url, identity_check=kind, phone_source_url=url,
                     phone_verification="first_party_page",need_1=label,need_1_quote=phrase,
                     need_1_url=ev["url"],pages_opened=" | ".join(dict.fromkeys([url,ev["url"]])),
                     tier="B",verify_status="pending",reject_reason="",verified_at="2026-11-30",
                     next_action="call",opener=f"Hi, this is Andrew. Is this {r['business_name']}? {question}",
                     owner_question=question)
            return r
    return r


def main(cache):
    with (ROOT/"inputs/suppress-demo-clients.csv").open() as f:
        suppress = list(csv.DictReader(f))
    names = {name(r["business_name"]) for r in suppress}
    streets = {street(r["street"]) for r in suppress if r["street"]}
    ledger=[]
    for p in sorted((ROOT/"inputs").glob("*-slice.csv")):
        with p.open() as f:
            reader=csv.DictReader(f); fields=reader.fieldnames; rows=list(reader)
        jobs=[]; routes=[]
        for row in rows:
            ident=row["lead_id"]
            entry=Path(cache,ident+".json")
            pages=json.loads(entry.read_text()) if entry.exists() else {}
            if row["offer"]=="event_promotion":
                urls=list(dict.fromkeys(u for page in pages.values() for u in page["links"] if ig_handle(u)))
                posts = list(dict.fromkeys(u for page in pages.values() for u in page["links"]
                                            if host(u) == "instagram.com"
                                            and re.fullmatch(r"/(?:p|reel)/[A-Za-z0-9_-]+/?", urlsplit(u).path)))
                # Limit search to the source venue's name and location. No invented account paths.
                search="https://www.google.com/search?"+urlencode({"q":'site:instagram.com "'+row["business_name"]+'" "'+row["city"]+'" MA'})
                if name(row["business_name"]) in names or street(row["street"]) in streets:continue
                route={"lead_id":ident,"listed_website":row["website"],"instagram_link_to_check":urls[0] if urls else "",
                       "exact_lookup_if_no_handle":search,
                       "venue_site_post_1":posts[0] if posts else "",
                       "venue_site_post_2":posts[1] if len(posts) > 1 else ""}
                routes.append(route)
                jobs.append(dict(row, notes=(row["notes"]+" [three-offer-v5]").strip()))
                ledger.append((ident,"event route prepared"))
            else:
                prepared=instruction(row,pages,names,streets)
                ledger.append((ident,prepared["reject_reason"] or "ready for bot check"))
                if prepared["verify_status"]=="pending": jobs.append(prepared)
        if routes:
            # Queue link-backed accounts first, then venues with no listed site.
            order = sorted(routes, key=lambda r: (not bool(r["instagram_link_to_check"]),
                                                  bool(r["listed_website"]), r["lead_id"]))
            by_id = {row["lead_id"]: row for row in jobs}
            jobs = [by_id[r["lead_id"]] for r in order]
            routes = order
            write_csv(ROOT/"bots/event-routes.csv",list(routes[0]),routes)
        write_csv(ROOT/"bots"/p.name,fields,jobs)
        print(p.name,len(rows),"screened,",len(jobs),"attached")
    write_csv(ROOT/"results/screening-ledger.csv",["lead_id","result"],[dict(lead_id=i,result=s) for i,s in ledger])


if __name__=="__main__":
    main(sys.argv[1])
