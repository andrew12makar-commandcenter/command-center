"""Read public HTTP evidence without credentials. Unreadable pages stay unverified."""

import http.client
import ipaddress
import re
import socket
import urllib.error
import urllib.parse
import urllib.request
from html.parser import HTMLParser

HIDDEN_TAGS = {"script", "style", "noscript", "template", "head"}
BLOCK_TAGS = {"div", "p", "br", "li", "section", "h1", "h2", "h3", "tr", "footer", "header"}


class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.parts = []
        self.links = []
        self.hidden = []
        self.authors = []
        self.metadata = {}

    def handle_starttag(self, tag, attrs):
        fields = dict(attrs)
        if tag == "meta":
            key = fields.get("property", "").lower()
            if key in {"og:title", "og:description", "og:url"} and fields.get("content"):
                self.metadata[key] = fields["content"]
        if tag == "meta" and fields.get("property","").lower() in {"instapp:owner_user_name","instagram:owner_user_name"}:
            self.authors.append(fields.get("content","").lower().lstrip("@"))
        if tag == "a" and "author" in fields.get("rel","").split():
            handle = urllib.parse.urlsplit(fields.get("href","")).path.strip("/")
            if re.fullmatch(r"[A-Za-z0-9_.]{1,30}", handle):
                self.authors.append(handle.lower())
        if tag in HIDDEN_TAGS:
            self.hidden.append(tag)
        if self.hidden:
            return
        if tag == "a":
            self.links.append(dict(attrs).get("href", ""))
        if tag in BLOCK_TAGS:
            self.parts.append("\n")

    def handle_endtag(self, tag):
        if self.hidden and self.hidden[-1] == tag:
            self.hidden.pop()

    def handle_data(self, data):
        if not self.hidden:
            self.parts.append(data)


def require_public(url):
    parsed = urllib.parse.urlsplit(url)
    if (parsed.scheme not in {"http", "https"} or not parsed.hostname
            or parsed.username or parsed.password or parsed.port not in {None, 80, 443}):
        raise ValueError("unsupported URL")
    addresses = socket.getaddrinfo(parsed.hostname, None)
    if not addresses or any(not ipaddress.ip_address(entry[4][0].split("%")[0]).is_global
                            for entry in addresses):
        raise ValueError("non-public address")


class PublicRedirects(urllib.request.HTTPRedirectHandler):
    http_error_308 = urllib.request.HTTPRedirectHandler.http_error_302

    def redirect_request(self, req, fp, code, msg, headers, newurl):
        require_public(newurl)
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def fetch(url, page=None):
    try:
        require_public(url)
        opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), PublicRedirects)
        request = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
        with opener.open(request, timeout=9) as response:
            if page is None:
                page = Page()
            page.feed(response.read(3_000_000).decode("utf-8", "replace"))
            links = list(dict.fromkeys(urllib.parse.urljoin(response.url, v) for v in page.links
                                       if v and not v.startswith("#")))
            return {"url": response.url, "text": re.sub(r"[ \t\r]+", " ", " ".join(page.parts)),
                    "links": links, "authors": page.authors, "metadata": page.metadata, "status": str(response.status)}
    except urllib.error.HTTPError as error:
        return {"url": error.url, "text": "", "links": [], "status": str(error.code)}
    except (ValueError, OSError, http.client.HTTPException) as error:
        return {"url": url, "text": "", "links": [], "status": str(error)}
