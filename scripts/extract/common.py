"""Shared helpers for turning the crawled Drupal site into the React site's JSON data.

Every extractor imports this module so that rich text, links, images and e-mail
addresses are handled the same way everywhere.

Usage from an extractor (run with the venv python, isolated mode):
    import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    from common import *
    ctx = Ctx(crawl_dir, routes_json, repo_root)
"""
import hashlib
import html as htmllib
import json
import os
import re
import subprocess
import urllib.parse
import urllib.request

from bs4 import BeautifulSoup, Comment, NavigableString, Tag

BASE = "https://baranzinilab.ucsf.edu"
UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/120 Safari/537.36"
FILES_PREFIX = "/sites/g/files/tkssra18861/files/"

ALLOWED = {
    "p", "a", "ul", "ol", "li", "h2", "h3", "h4", "h5", "strong", "b", "em", "i", "u",
    "img", "figure", "figcaption", "blockquote", "table", "thead", "tbody", "tr", "th", "td",
    "br", "sup", "sub", "code", "pre", "hr", "span", "div", "iframe", "caption", "dl", "dt", "dd",
}
KEEP_ATTRS = {"a": {"href", "title"}, "img": {"src", "alt", "width", "height"},
              "iframe": {"src", "title", "width", "height", "allow", "allowfullscreen"},
              "td": {"colspan", "rowspan"}, "th": {"colspan", "rowspan", "scope"}}


def decode_cfemail(hexstr):
    """Cloudflare e-mail protection: first byte is the XOR key."""
    key = int(hexstr[:2], 16)
    return "".join(chr(int(hexstr[i:i + 2], 16) ^ key) for i in range(2, len(hexstr), 2))


def clean_text(s):
    s = htmllib.unescape(s or "").replace("\xa0", " ")
    return re.sub(r"\s+", " ", s).strip()


def slugify(s, maxw=12):
    import unicodedata
    s = unicodedata.normalize("NFKD", htmllib.unescape(s)).encode("ascii", "ignore").decode()
    s = re.sub(r"[^a-zA-Z0-9]+", "-", s.lower()).strip("-")
    return "-".join(s.split("-")[:maxw])


class Ctx:
    def __init__(self, crawl_dir, routes_json, repo_root):
        self.crawl_dir = crawl_dir  # the folder that holds index.json and pages/
        self.repo = repo_root
        self.routes = json.load(open(routes_json))
        self.index = json.load(open(os.path.join(crawl_dir, "index.json")))
        self.legacy = {r["legacy"]: r["route"] for r in self.routes if r["route"]}
        self.downloaded = {}

    # ---- pages -----------------------------------------------------------
    def soup(self, legacy_path):
        """BeautifulSoup of a crawled page by its legacy path (e.g. '/node/36' or '/alumni?page=1')."""
        key = BASE + legacy_path
        if key not in self.index:
            raise KeyError(legacy_path)
        path = os.path.join(self.crawl_dir, "pages", self.index[key]["file"])
        return BeautifulSoup(open(path, encoding="utf-8").read(), "lxml")

    def fetch_soup(self, url):
        req = urllib.request.Request(url, headers={"User-Agent": UA})
        with urllib.request.urlopen(req, timeout=40) as r:
            return BeautifulSoup(r.read().decode("utf-8", "replace"), "lxml")

    @staticmethod
    def main_region(soup):
        """The page's main content region (excludes the right-hand sidebar blocks)."""
        return soup.select_one(".region-content") or soup.select_one("main") or soup

    @staticmethod
    def page_title(soup):
        h1 = soup.select_one("h1.page-title, h1")
        if h1 and clean_text(h1.get_text(" ")):
            return clean_text(h1.get_text(" "))
        t = soup.select_one("title")
        return re.sub(r"\s*\|\s*Baranzini Lab\s*$", "", clean_text(t.get_text())) if t else ""

    # ---- links -----------------------------------------------------------
    def map_href(self, href):
        """Rewrite a link from the old site to the new site's route; leave external links alone."""
        if not href:
            return href
        href = href.strip()
        if href.startswith("/cdn-cgi/l/email-protection#"):
            return "mailto:" + decode_cfemail(href.split("#", 1)[1])
        if href.startswith(("mailto:", "tel:", "#")):
            return href
        u = urllib.parse.urlparse(urllib.parse.urljoin(BASE + "/", href))
        if u.netloc and u.netloc not in ("baranzinilab.ucsf.edu", "www.baranzinilab.ucsf.edu"):
            return href if href.startswith("http") else urllib.parse.urlunparse(u)
        path = u.path or "/"
        if path.startswith(FILES_PREFIX):  # a document or image hosted on the old site
            return self.download(BASE + path, "files")
        if path in self.legacy:
            return self.legacy[path] + (("#" + u.fragment) if u.fragment else "")
        if path in self.legacy.values():
            return path
        return BASE + path + (("?" + u.query) if u.query else "")  # unknown: keep pointing at the original

    # ---- assets ----------------------------------------------------------
    def original_image_url(self, src):
        """Turn a Drupal image-style derivative into the original upload's URL."""
        src = htmllib.unescape(src)
        u = urllib.parse.urlparse(urllib.parse.urljoin(BASE + "/", src))
        path = urllib.parse.unquote(u.path)
        m = re.match(r"^(/sites/g/files/[^/]+/files/)styles/[^/]+/public/(.+)$", path)
        if m:
            path = m.group(1) + m.group(2)
        if u.netloc and u.netloc != "baranzinilab.ucsf.edu":
            return urllib.parse.urlunparse(u)
        return BASE + urllib.parse.quote(path)

    def download(self, url, group, prefer_original=True, max_width=1800):
        """Download an asset into public/images/<group>/ (or public/files/ for documents).
        Returns the site-root path to use in JSON (e.g. '/images/people/sergio.jpg')."""
        if prefer_original:
            url = self.original_image_url(url)
        if url in self.downloaded:
            return self.downloaded[url]
        name = urllib.parse.unquote(os.path.basename(urllib.parse.urlparse(url).path))
        stem, ext = os.path.splitext(name)
        ext = ext.lower() or ".bin"
        stem = slugify(stem, 10) or hashlib.md5(url.encode()).hexdigest()[:10]
        is_doc = ext in (".pdf", ".doc", ".docx", ".xls", ".xlsx", ".ppt", ".pptx", ".zip", ".txt", ".csv")
        sub = "files" if is_doc else os.path.join("images", group)
        outdir = os.path.join(self.repo, "public", sub)
        os.makedirs(outdir, exist_ok=True)
        out = os.path.join(outdir, stem + ext)
        if not os.path.exists(out):
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            try:
                with urllib.request.urlopen(req, timeout=60) as r:
                    data = r.read()
            except Exception as e:  # fall back to the derivative the page used
                print("WARN download failed", url, e)
                self.downloaded[url] = None
                return None
            open(out, "wb").write(data)
            if not is_doc and ext in (".jpg", ".jpeg", ".png", ".webp"):
                try:  # keep the repo light: cap very wide photos with macOS sips
                    w = int(subprocess.run(["sips", "-g", "pixelWidth", out], capture_output=True, text=True).stdout.split()[-1])
                    if w > max_width:
                        subprocess.run(["sips", "--resampleWidth", str(max_width), out], capture_output=True)
                except Exception:
                    pass
        rel = "/" + os.path.relpath(out, os.path.join(self.repo, "public")).replace(os.sep, "/")
        self.downloaded[url] = rel
        return rel

    # ---- rich text -------------------------------------------------------
    def clean_html(self, node, group, join_soft_breaks=True):
        """Sanitize a Drupal rich-text fragment into minimal semantic HTML for the React site.
        - drops classes, styles, Drupal wrappers, scripts, empty paragraphs and &nbsp; padding
        - rewrites internal links to new routes, decodes Cloudflare-protected e-mails
        - downloads images into public/images/<group>/ and points <img> at them
        - demotes <h1> to <h2>
        - joins hard <br> breaks that split a sentence mid-line (pasted from PDFs)
        """
        if node is None:
            return ""
        frag = BeautifulSoup(str(node), "lxml")
        root = frag.body or frag
        for c in root.find_all(string=lambda t: isinstance(t, Comment)):
            c.extract()
        for t in root.find_all(["script", "style", "noscript", "form", "input", "button", "svg"]):
            t.decompose()
        for el in root.select("[data-cfemail]"):
            el.replace_with(NavigableString(decode_cfemail(el["data-cfemail"])))
        for t in root.find_all("h1"):
            t.name = "h2"
        for img in root.find_all("img"):
            src = img.get("src") or img.get("data-src")
            local = self.download(src, group) if src else None
            if not local:
                img.decompose()
                continue
            img["src"] = local
            if not img.get("alt"):
                img["alt"] = ""
        for a in root.find_all("a"):
            a["href"] = self.map_href(a.get("href", ""))
        # strip attributes and unwrap disallowed/wrapper tags
        for t in list(root.find_all(True)):
            if t.name not in ALLOWED:
                t.unwrap()
                continue
            keep = KEEP_ATTRS.get(t.name, set())
            t.attrs = {k: v for k, v in t.attrs.items() if k in keep}
        for t in list(root.find_all(["span", "div"])):
            t.unwrap()
        if join_soft_breaks:
            for br in list(root.find_all("br")):
                prev = br.previous_sibling
                nxt = br.next_sibling
                ptxt = prev if isinstance(prev, NavigableString) else ""
                ntxt = nxt if isinstance(nxt, NavigableString) else ""
                # a break between two lowercase/comma-continued fragments is a soft wrap
                if ptxt and ntxt and re.search(r"[a-z,;(\-]\s*$", ptxt) and re.match(r"^\s*[a-z(]", ntxt):
                    br.replace_with(NavigableString(" "))
        out = "".join(str(c) for c in root.contents)
        out = out.replace("\xa0", " ").replace("&nbsp;", " ")
        out = re.sub(r"<(p|li|h2|h3|h4|strong|em)>\s*</\1>", "", out)
        out = re.sub(r"(<br/?>\s*){3,}", "<br/><br/>", out)
        out = re.sub(r"[ \t]+", " ", out)
        out = re.sub(r"\s*\n\s*", "\n", out).strip()
        return out


def write_json(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)
        f.write("\n")
