"""Extract every news item of the old Drupal site into src/data/news.json.

Run from the repo root with the scratchpad venv in isolated mode:
    <venv>/bin/python -I scripts/extract/news.py [--crawl DIR] [--routes FILE] [--repo DIR]

For each news node (type "news" in routes.json) the list teaser on /news?page=0 and
/news?page=1 (title, date, author, teaser text, thumbnail) is combined with the full
detail page (byline and body). Output order follows the list pages; news nodes that
are missing from the lists go at the end, sorted by date, flagged "unlisted": true.
Images land in public/images/news/.
"""
import argparse
import hashlib
import os
import re
import subprocess
import sys
import urllib.error
import urllib.parse
import urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *  # noqa: E402,F401,F403
from common import BASE, UA, Ctx, clean_text, slugify, write_json  # noqa: E402
from bs4 import BeautifulSoup, NavigableString, Tag  # noqa: E402

SCRATCH = "/private/tmp/claude-501/-Users-wgu--claude-spares-spare-v2y7D7/64022a66-167b-431a-8ff6-87681c86330f/scratchpad"
REPO_DEFAULT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))

GROUP = "news"
LIST_PAGES = ["/news?page=0", "/news?page=1"]
DOC_EXTS = (".pdf", ".doc", ".docx", ".xls", ".xlsx", ".ppt", ".pptx", ".zip", ".txt", ".csv")
DONATION_HOSTS = ("giving.ucsf.edu", "makeagift.ucsf.edu")
TRACKING_HOSTS = ("r20.rs6.net",)  # Constant Contact click-tracking redirects
GENERIC_LABELS = {"here", "ref", "link", "this", "paper", "click here", "read more", "more", "website"}

WARNINGS = []


def warn(msg):
    if msg not in WARNINGS:
        WARNINGS.append(msg)
        print("WARN", msg)


# --------------------------------------------------------------------------------------
# link helpers
# --------------------------------------------------------------------------------------
def decode_urldefense(href):
    """Proofpoint URL Defense v2 wrapper -> the real URL (deterministic, no network)."""
    u = urllib.parse.urlparse(href)
    if u.netloc != "urldefense.proofpoint.com" or not u.path.startswith("/v2/"):
        return None
    q = urllib.parse.parse_qs(u.query).get("u")
    if not q:
        return None
    s = q[0].replace("_", "/")
    return re.sub(r"-([0-9A-Fa-f]{2})", lambda m: chr(int(m.group(1), 16)), s)


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k):
        return None


_resolved = {}


def resolve_tracking(href):
    """Follow one redirect of a mail-campaign tracking link to find the real destination."""
    if href in _resolved:
        return _resolved[href]
    dest = None
    try:
        opener = urllib.request.build_opener(_NoRedirect)
        opener.open(urllib.request.Request(href, headers={"User-Agent": UA}), timeout=30)
    except urllib.error.HTTPError as e:
        if e.code in (301, 302, 303, 307, 308):
            dest = e.headers.get("Location")
    except Exception as e:  # network trouble: keep the original link
        warn(f"could not resolve tracking link {href[:60]}...: {e}")
    _resolved[href] = dest
    return dest


# --------------------------------------------------------------------------------------
# context with workarounds for common.py
# --------------------------------------------------------------------------------------
class NewsCtx(Ctx):
    """Ctx with two workarounds for common.Ctx.download:
    1. Drupal's webp derivatives ('styles/large/public/wysiwyg/fig5.jpg.webp') map to an
       original that does not exist ('wysiwyg/fig5.jpg.webp'); the real upload is 'fig5.jpg'.
       common.download then returns None and clean_html silently drops the <img>.
    2. Files with the same basename in different upload folders ('fig5.jpg' and
       'wysiwyg/fig5.jpg') would share one local file; identical bytes are de-duplicated,
       different bytes get a numbered name.
    Documents (PDFs etc.) and every other group still go through common.Ctx.download."""

    def __init__(self, *a, **k):
        super().__init__(*a, **k)
        self.news_by_md5 = {}   # md5 of bytes -> site path
        self.news_names = {}    # local filename -> md5
        self.news_cache = {}    # candidate url -> site path or None
        self.alias_cache = {}

    def download(self, url, group, prefer_original=True, max_width=1800):
        if not url:
            return None
        path = urllib.parse.urlparse(urllib.parse.urljoin(BASE + "/", url)).path
        if group != GROUP or path.lower().endswith(DOC_EXTS):
            return super().download(url, group, prefer_original, max_width)
        absolute = urllib.parse.urljoin(BASE + "/", url)
        candidates = []
        if prefer_original:
            orig = self.original_image_url(url)
            m = re.match(r"^(.+\.(?:jpe?g|png|gif))\.webp$", orig, re.I)
            if m:
                candidates.append(m.group(1))
            candidates.append(orig)
        candidates.append(absolute)
        for cand in candidates:
            got = self._fetch_image(cand, max_width)
            if got:
                if cand != candidates[0]:
                    warn(f"image {url[:90]}: original not available, used {cand[:90]}")
                return got
        warn(f"image could not be downloaded (broken on the original site too): {url}")
        return None

    def _fetch_image(self, url, max_width):
        if url in self.news_cache:
            return self.news_cache[url]
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=60) as r:
                ctype = r.headers.get("Content-Type", "")
                data = r.read()
        except Exception:
            self.news_cache[url] = None
            return None
        if not ctype.startswith("image/"):
            self.news_cache[url] = None
            return None
        md5 = hashlib.md5(data).hexdigest()
        if md5 in self.news_by_md5:
            self.news_cache[url] = self.news_by_md5[md5]
            return self.news_by_md5[md5]
        name = urllib.parse.unquote(os.path.basename(urllib.parse.urlparse(url).path))
        stem, ext = os.path.splitext(name)
        ext = ext.lower() or ".bin"
        stem = slugify(stem, 10) or md5[:10]
        fname, n = stem + ext, 2
        while fname in self.news_names and self.news_names[fname] != md5:
            fname, n = f"{stem}-{n}{ext}", n + 1
        self.news_names[fname] = md5
        outdir = os.path.join(self.repo, "public", "images", GROUP)
        os.makedirs(outdir, exist_ok=True)
        out = os.path.join(outdir, fname)
        with open(out, "wb") as f:
            f.write(data)
        if ext in (".jpg", ".jpeg", ".png", ".webp"):
            try:  # same width cap as common.download
                w = int(subprocess.run(["sips", "-g", "pixelWidth", out], capture_output=True, text=True).stdout.split()[-1])
                if w > max_width:
                    subprocess.run(["sips", "--resampleWidth", str(max_width), out], capture_output=True)
            except Exception:
                pass
        rel = f"/images/{GROUP}/{fname}"
        self.news_by_md5[md5] = rel
        self.news_cache[url] = rel
        return rel

    def map_href(self, href):
        out = super().map_href(href)
        # a dead pathauto alias of a news node (e.g. the Nature paper story): match by title
        if isinstance(out, str) and out.startswith(BASE + "/news/"):
            alias = urllib.parse.urlparse(out).path.rsplit("/", 1)[-1]
            hit = self.match_news_alias(alias)
            if hit:
                warn(f"dead alias {out} mapped to {hit}")
                return hit
        return out

    def match_news_alias(self, alias):
        """Pathauto drops stop words and truncates; the alias tokens must be an in-order
        subsequence of exactly one news title's tokens, starting at its first token."""
        if alias in self.alias_cache:
            return self.alias_cache[alias]
        toks = [t for t in alias.split("-") if t]
        hits = []
        for r in self.routes:
            if r.get("type") != "news" or not r.get("route"):
                continue
            title_toks = slugify(r["title"], 200).split("-")
            if not toks or not title_toks or toks[0] != title_toks[0]:
                continue
            it = iter(title_toks)
            if all(any(t == x for x in it) for t in toks):
                hits.append(r["route"])
        res = hits[0] if len(set(hits)) == 1 else None
        self.alias_cache[alias] = res
        return res


# --------------------------------------------------------------------------------------
# body preparation
# --------------------------------------------------------------------------------------
URL_RE = re.compile(r"https?://[^\s<>\"')\]]+[^\s<>\"')\].,;:!?]")


def prepare_body(ctx, node, legacy):
    """Work on a copy of the body field before common.clean_html:
    unwrap donation links, unwrap URL-Defense / tracking wrappers, linkify bare URLs."""
    frag = BeautifulSoup(str(node), "lxml")
    root = frag.body or frag
    for a in root.find_all("a"):
        href = (a.get("href") or "").strip()
        host = urllib.parse.urlparse(href).netloc.lower()
        if any(host == h or host.endswith("." + h) for h in DONATION_HOSTS):
            warn(f"{legacy}: dropped donation link {href}")
            a.unwrap()
            continue
        real = decode_urldefense(href)
        if real:
            a["href"] = real
            warn(f"{legacy}: URL Defense wrapper decoded to {real}")
            continue
        if host in TRACKING_HOSTS:
            dest = resolve_tracking(href)
            if dest:
                a["href"] = dest
                warn(f"{legacy}: tracking link for '{clean_text(a.get_text())}' resolved to {dest}")
    # bare URLs typed as text (e.g. 'here: https://pubmed.ncbi.nlm.nih.gov/34915552/')
    for s in list(root.find_all(string=True)):
        if s.find_parent("a") or not URL_RE.search(s):
            continue
        parts, last = [], 0
        for m in URL_RE.finditer(s):
            parts.append(NavigableString(s[last:m.start()]))
            a = frag.new_tag("a", href=m.group(0))
            a.string = m.group(0)
            parts.append(a)
            last = m.end()
        parts.append(NavigableString(s[last:]))
        for p in parts:
            s.insert_before(p)
        s.extract()
        warn(f"{legacy}: linked bare URL(s) in text: {', '.join(m.group(0) for m in URL_RE.finditer(str(s)))}")
    return root


def tidy_html(html):
    html = re.sub(r"(?:\s*<br/?>)+\s*</p>", "</p>", html)        # trailing hard breaks in a paragraph
    html = re.sub(r"<p>(?:\s*<br/?>)+\s*", "<p>", html)          # leading ones
    html = re.sub(r"[ \t]+</(p|li|h2|h3|h4)>", r"</\1>", html)  # padding before a block's end
    html = re.sub(r"<p>\s*</p>", "", html)
    html = re.sub(r"\n{2,}", "\n", html)
    return html.strip()


# --------------------------------------------------------------------------------------
# text helpers
# --------------------------------------------------------------------------------------
ABBREV = re.compile(r"(?:\b(?:Dr|Mr|Mrs|Ms|Prof|St|vs|et al|e\.g|i\.e|No|Fig)|\b[A-Z])\.$")


def sentences(text):
    out, start = [], 0
    for m in re.finditer(r"[.!?][\"”’']?(?=\s+[\"“A-Z0-9])", text):
        chunk = text[start:m.end()]
        if ABBREV.search(chunk):
            continue
        out.append(chunk.strip())
        start = m.end()
    tail = text[start:].strip()
    if tail:
        out.append(tail)
    return [s for s in out if s]


def blocks_text(html):
    """Plain text of a cleaned html fragment, one entry per block (p/li/h*), <br> as break."""
    soup = BeautifulSoup(html, "lxml")
    for br in soup.find_all("br"):
        br.replace_with("\n")
    res = []
    for el in soup.find_all(["p", "li", "h2", "h3", "h4", "blockquote"]):
        if el.find(["p", "li"]):
            continue
        t = el.get_text()
        for line in t.split("\n"):
            line = clean_text(line)
            if line:
                res.append(line)
    return res


def teaser_text(item):
    """Plain teaser text that follows the date line in a list item; blank lines are paragraph breaks."""
    date = item.select_one(".date")
    start = date if date else item.select_one("h3")
    raw = []
    for sib in (start.next_siblings if start else []):
        if isinstance(sib, Tag):
            if "ucsf-news-image" in (sib.get("class") or []):
                continue
            raw.append(sib.get_text())
        elif isinstance(sib, NavigableString):
            raw.append(str(sib))
    text = "".join(raw).replace("\xa0", " ")
    paras = [clean_text(p) for p in re.split(r"\n\s*\n", text)]
    return "\n\n".join(p for p in paras if p)


def author_from(text):
    m = re.match(r"^\s*By\s+(.+?)(?:\s+on\b.*)?$", clean_text(text or ""))
    return m.group(1).strip() if m else None


# --------------------------------------------------------------------------------------
# links
# --------------------------------------------------------------------------------------
def is_url_like(s):
    return bool(re.match(r"^(https?://|www\.)", s.strip(), re.I))


def block_of(a):
    return a.find_parent(["p", "li", "h2", "h3", "h4", "blockquote"])


def text_with_breaks(el):
    parts = []
    for d in el.descendants:
        if isinstance(d, NavigableString):
            parts.append(str(d))
        elif isinstance(d, Tag) and d.name == "br":
            parts.append("\n")
    return "".join(parts)


def label_for(a):
    """A verbatim label for an external link: its own text when that is descriptive;
    else the lead-in right before it ('NSF Website: <url>'); else the short sentence it
    sits in ('Read the paper!'); else a short preceding paragraph ('Read the full release
    notes here!' above a bare release URL). None when nothing short and verbatim fits."""
    own = clean_text(a.get_text(" "))
    if own and not is_url_like(own) and own.lower().strip(".!:") not in GENERIC_LABELS:
        return own.rstrip(":")
    blk = block_of(a)
    if blk is not None:
        marker = ""
        tmp = BeautifulSoup(str(blk), "lxml")
        # locate the same anchor inside the copy by position
        idx = blk.find_all("a").index(a)
        t_a = tmp.find_all("a")[idx]
        t_a.replace_with(marker + (own or "") + marker)
        text = text_with_breaks(tmp.body or tmp)
        line = next((ln for ln in text.split("\n") if marker in ln), text)
        before, mid, after = line.split(marker)[0], line.split(marker)[1], marker.join(line.split(marker)[2:])
        lead = clean_text(sentences(clean_text(before))[-1]) if clean_text(before) else ""
        if lead.endswith(":") and 2 <= len(lead) <= 60 and not clean_text(after).strip(".!"):
            return lead.rstrip(":").strip()
        sent_list = sentences(clean_text(before + mid + after))
        whole = clean_text(before + mid + after)
        cur = None
        pos = len(clean_text(before))
        acc = 0
        for s in sent_list:
            i = whole.find(s, acc)
            if i <= pos <= i + len(s):
                cur = s
                break
            acc = i + len(s)
        if cur and len(cur) <= 90 and not is_url_like(cur):
            return cur
        if not clean_text(before) and not clean_text(after):
            prev = blk.find_previous_sibling(["p", "li"])
            if prev is not None:
                pt = clean_text(prev.get_text(" "))
                if pt and len(pt) <= 90:
                    return pt
    return None


def extract_links(html):
    soup = BeautifulSoup(html, "lxml")
    out, seen = [], {}
    for a in soup.find_all("a"):
        href = a.get("href") or ""
        if not href.startswith(("http://", "https://")) or "baranzinilab.ucsf.edu" in href:
            continue
        lab = label_for(a)
        if href in seen:
            if out[seen[href]]["label"] is None and lab:
                out[seen[href]]["label"] = lab
            continue
        seen[href] = len(out)
        out.append({"label": lab, "href": href})
    return [l for l in out if l["label"]]


# --------------------------------------------------------------------------------------
# main
# --------------------------------------------------------------------------------------
def legacy_of(ctx, href):
    path = urllib.parse.urlparse(urllib.parse.urljoin(BASE + "/", href)).path
    if path in ctx.legacy:
        return path
    for r in ctx.routes:  # the list may use the new-style alias of a node
        if r.get("route") == path:
            return r["legacy"]
    return path


def parse_list(ctx):
    items, seen_pages = [], set()
    for page in LIST_PAGES:
        try:
            soup = ctx.soup(page)
        except KeyError:
            warn(f"list page {page} missing from crawl, fetching it")
            soup = ctx.fetch_soup(BASE + page)
        region = ctx.main_region(soup)
        for it in region.select(".view-content .ucsf-news"):
            a = it.select_one("h3 a")
            if not a:
                continue
            leg = legacy_of(ctx, a.get("href"))
            if leg in seen_pages:
                continue
            seen_pages.add(leg)
            t = it.select_one("time")
            img = it.select_one(".ucsf-news-image img")
            date_div = it.select_one(".date")
            items.append({
                "legacy": leg,
                "title": clean_text(a.get_text(" ")),
                "date": (t.get("datetime") or "")[:10] if t else None,
                "dateDisplay": clean_text(t.get_text()) if t else None,
                "author": author_from(date_div.get_text(" ")) if date_div else None,
                "teaser": teaser_text(it),
                "imgSrc": img.get("src") if img else None,
                "imgAlt": clean_text(img.get("alt", "")) if img else "",
            })
    return items


def parse_detail(ctx, legacy):
    try:
        soup = ctx.soup(legacy)
    except KeyError:
        warn(f"detail page {legacy} missing from crawl, fetching it")
        soup = ctx.fetch_soup(BASE + legacy)
    region = ctx.main_region(soup)
    art = region.select_one("article.node") or region
    byline = art.select_one(".byline")
    t = byline.select_one("time") if byline else None
    auth = art.select_one(".byline-author")
    imgfield = art.select_one(".field--name-field-image img, .field--type-image img")
    return {
        "title": ctx.page_title(soup),
        "author": author_from(auth.get_text(" ")) if auth else None,
        "date": (t.get("datetime") or "")[:10] if t else None,
        "dateDisplay": clean_text(t.get_text()) if t else None,
        "body": art.select_one(".field--name-body"),
        "imgSrc": imgfield.get("src") if imgfield else None,
        "imgAlt": clean_text(imgfield.get("alt", "")) if imgfield else "",
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--crawl", default=os.path.join(SCRATCH, "crawl"))
    ap.add_argument("--routes", default=os.path.join(SCRATCH, "routes.json"))
    ap.add_argument("--repo", default=REPO_DEFAULT)
    args = ap.parse_args()

    ctx = NewsCtx(args.crawl, args.routes, args.repo)
    news_routes = [r for r in ctx.routes if r.get("type") == "news"]
    by_legacy = {r["legacy"]: r for r in news_routes}

    listed = parse_list(ctx)
    for li in listed:
        if li["legacy"] not in by_legacy:
            warn(f"list item {li['legacy']} ({li['title']}) is not a news node in routes.json; skipped")
    listed = [li for li in listed if li["legacy"] in by_legacy]
    listed_legacy = [li["legacy"] for li in listed]
    teasers = {li["legacy"]: li for li in listed}

    out = []
    for r in news_routes:
        leg = r["legacy"]
        li = teasers.get(leg, {})
        d = parse_detail(ctx, leg)
        route = r["route"]
        body = prepare_body(ctx, d["body"], leg) if d["body"] is not None else None
        html = tidy_html(ctx.clean_html(body, GROUP)) if body is not None else ""
        blocks = blocks_text(html)

        summary = li.get("teaser") or ""
        body_text = " ".join(blocks)
        if summary and len(summary) < 20 and body_text.startswith(summary) and not body_text.startswith(summary + " "):
            warn(f"{leg}: list teaser {summary!r} is a cut-off fragment of the body; using the body's first sentence")
            summary = ""
        if not summary:
            first = sentences(body_text)
            summary = first[0] if first else ""

        img_src = li.get("imgSrc") or d["imgSrc"]
        img_alt = li.get("imgAlt") or d["imgAlt"] or ""
        image = ctx.download(img_src, GROUP) if img_src else None

        title = li.get("title") or d["title"] or r["title"]
        if d["title"] and title != d["title"]:
            warn(f"{leg}: list title {title!r} differs from page title {d['title']!r}; using the page title")
            title = d["title"]

        item = {
            "slug": route.rstrip("/").rsplit("/", 1)[-1],
            "route": route,
            "legacy": leg,
            "title": title,
            "date": li.get("date") or d["date"],
            "dateDisplay": li.get("dateDisplay") or d["dateDisplay"],
            "author": li.get("author") or d["author"],
            "image": image,
            "imageAlt": img_alt,
            "summary": summary,
            "html": html,
            "links": extract_links(html),
        }
        # the old detail pages never showed the list thumbnail; flag when the body repeats it
        item["imageInBody"] = bool(image) and f'src="{image}"' in html
        if leg not in teasers:
            item["unlisted"] = True
        out.append(item)

    order = {leg: i for i, leg in enumerate(listed_legacy)}
    listed_items = sorted([o for o in out if o["legacy"] in order], key=lambda o: order[o["legacy"]])
    unlisted = sorted([o for o in out if o["legacy"] not in order], key=lambda o: o["date"] or "", reverse=True)
    result = listed_items + unlisted

    write_json(os.path.join(args.repo, "src", "data", "news.json"), result)
    print(f"wrote {len(result)} news items ({len(listed_items)} listed, {len(unlisted)} unlisted)")
    imgs = sorted(set(ctx.news_by_md5.values()))
    print(f"{len(imgs)} images in public/images/{GROUP}/")
    for w in WARNINGS:
        print("  -", w)


if __name__ == "__main__":
    main()
