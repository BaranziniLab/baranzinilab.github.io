"""Extract the basic content pages of the old Drupal site into src/data/pages.json and the
two job postings into src/data/jobs.json. Images land in public/images/pages/.

Run from the repo root:
    <venv>/bin/python -I scripts/extract/pages.py [--crawl DIR] [--routes FILE] [--repo DIR]
"""
import argparse
import os
import re
import subprocess
import sys
import unicodedata
import urllib.parse

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import BASE, FILES_PREFIX, Ctx, clean_text, write_json  # noqa: E402
from bs4 import BeautifulSoup, NavigableString, Tag  # noqa: E402

SCRATCH = "/private/tmp/claude-501/-Users-wgu--claude-spares-spare-v2y7D7/64022a66-167b-431a-8ff6-87681c86330f/scratchpad"
GROUP = "pages"

PAGES = [  # legacy path -> new route (checked against routes.json at run time)
    ("/node/36", "/about"),
    ("/node/51", "/lab-photos"),
    ("/node/56", "/research"),
    ("/node/61", "/research/genetics"),
    ("/node/66", "/research/immunology"),
    ("/data-science", "/research/data-science"),
    ("/node/81", "/collaborators"),
    ("/resources", "/resources"),
    ("/node/1321", "/openings"),
    ("/content/contact-us", "/contact"),
    ("/node/1231", "/news-events"),
]
JOBS = ["/node/1306", "/node/1311"]

DONATION_HOSTS = ("giving.ucsf.edu", "makeagift.ucsf.edu")
OWN_HOSTS = ("baranzinilab.ucsf.edu", "www.baranzinilab.ucsf.edu")
# pathauto drops these words when it builds an alias from a title
STOP = set("a an as at before but by for from is in into like of off on onto per since than the this that to up via with".split())
ALIAS_TYPES = {"publications": {"ucsf-publication"}, "news": {"news"}, "people": {"ucsf-person", "alumni"},
               "alumni": {"alumni"}}

WARNINGS = []


def warn(msg):
    if msg not in WARNINGS:
        WARNINGS.append(msg)
        print("WARN", msg)


def tokens(s):
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()
    s = s.replace("'", "")
    return [w for w in re.findall(r"[a-z0-9]+", s) if w not in STOP]


BLOCK = "p|li|h2|h3|h4|h5|figure|figcaption|td|th|dt|dd|blockquote"


def tidy(html):
    """Whitespace only: move spaces that sat inside a link's edges (from &nbsp; padding) outside it and
    trim spaces just inside block tags."""
    html = re.sub(r"(<a\b[^>]*>)(\s+)", r"\2\1", html)
    html = re.sub(r"(\s+)</a>", r"</a>\1", html)
    html = re.sub(r"(<(?:%s)>)\s+" % BLOCK, r"\1", html)
    html = re.sub(r"\s+(</(?:%s)>)" % BLOCK, r"\1", html)
    return html.strip()


class PageExtractor:
    def __init__(self, ctx):
        self.ctx = ctx
        self.by_legacy = {r["legacy"]: r for r in ctx.routes}

    # ---- links ---------------------------------------------------------------
    def match_alias(self, path):
        """Map a dead Drupal alias (e.g. /publications/<slug>) to the node whose title it was built from."""
        segs = [s for s in path.split("/") if s]
        if not segs:
            return None
        alias = tokens(segs[-1].replace("-", " "))
        if not alias:
            return None
        types = ALIAS_TYPES.get(segs[0]) if len(segs) > 1 else None
        hits = []
        for r in self.ctx.routes:
            if not r.get("route") or (types and r["type"] not in types):
                continue
            t = tokens(r["title"])
            if t == alias or (len(alias) >= 4 and t[:len(alias)] == alias):
                hits.append(r)
        routes = {h["route"] for h in hits}
        if len(routes) == 1:
            return routes.pop()
        if len(routes) > 1:
            warn("ambiguous alias %s -> %s" % (path, sorted(routes)))
        return None

    def crawl_status(self, path):
        rec = self.ctx.index.get(BASE + path)
        return rec["status"] if rec else None

    def resolve_href(self, href, page_legacy):
        """Return (new_href, action) where action is 'keep', 'unwrap' (dead or donation link)."""
        if not href:
            return href, "keep"
        h = href.strip()
        if h.startswith(("mailto:", "tel:", "#", "/cdn-cgi/")):
            return h, "keep"
        absu = urllib.parse.urljoin(BASE + page_legacy, h)
        u = urllib.parse.urlparse(absu)
        host = (u.netloc or "").lower()
        if any(host == d or host.endswith("." + d) for d in DONATION_HOSTS):
            return None, "unwrap"
        if host and host not in OWN_HOSTS:
            return h, "keep"
        path = urllib.parse.unquote(u.path) or "/"
        frag = ("#" + u.fragment) if u.fragment else ""
        if path.startswith(FILES_PREFIX):
            return absu, "keep"
        if path in self.ctx.legacy:
            return self.ctx.legacy[path] + frag, "keep"
        if path in self.ctx.legacy.values():
            return path + (("?" + u.query) if u.query else "") + frag, "keep"
        new = self.match_alias(path)
        if new:
            warn("mapped dead link %s (on %s) to %s by title" % (h, page_legacy, new))
            return new + frag, "keep"
        if self.crawl_status(path) == 404:
            warn("unlinked dead internal link %s on %s (404 on the original site, no matching page); text kept" % (h, page_legacy))
            return None, "unwrap"
        warn("link %s on %s has no new route; it keeps pointing at the original site" % (h, page_legacy))
        return absu, "keep"

    # ---- images --------------------------------------------------------------
    def image_url(self, src):
        """Original upload for a Drupal derivative, also undoing the webp module's '.png.webp' suffix
        (common.original_image_url keeps that suffix, so the original download 404s)."""
        u = self.ctx.original_image_url(src)
        m = re.match(r"^(.*\.(?:png|jpe?g|gif))\.webp$", u, re.I)
        return m.group(1) if m else u

    def fetch_image(self, src):
        """Download the original (or the derivative as a fallback); returns the site path or None."""
        if not src:
            return None
        orig = self.image_url(src)
        local = self.ctx.download(orig, GROUP)
        if not local:
            deriv = urllib.parse.urljoin(BASE + "/", src)
            local = self.ctx.download(deriv, GROUP, prefer_original=False)
            if local:
                warn("original image %s failed; used the derivative %s" % (orig, deriv))
                # make clean_html's own download() of this src resolve to the fallback file
                self.ctx.downloaded[self.ctx.original_image_url(orig)] = local
        return local

    def dims(self, site_path):
        """(width, height) of a downloaded image, read with macOS sips; None when unknown."""
        if not site_path or not site_path.startswith("/images/"):
            return None
        path = os.path.join(self.ctx.repo, "public", site_path.lstrip("/"))
        try:
            out = subprocess.run(["sips", "-g", "pixelWidth", "-g", "pixelHeight", path],
                                 capture_output=True, text=True).stdout
            w, h = re.search(r"pixelWidth: (\d+)", out), re.search(r"pixelHeight: (\d+)", out)
            return (int(w.group(1)), int(h.group(1))) if w and h else None
        except Exception:
            return None

    def image_obj(self, src, alt, **extra):
        obj = {"src": src, "alt": alt or ""}
        d = self.dims(src)
        if d:
            obj["width"], obj["height"] = d
        obj.update({k: v for k, v in extra.items()})
        return obj

    def real_sizes(self, html):
        """The <img> width/height attributes came from Drupal's resized derivative; use the downloaded
        original's own pixel size instead (same aspect ratio, no implied upscaling)."""
        def fix(m):
            tag = m.group(0)
            src = re.search(r'src="([^"]+)"', tag)
            d = self.dims(src.group(1)) if src else None
            if not d:
                return tag
            tag = re.sub(r'\s(?:width|height)="[^"]*"', "", tag)
            return tag.replace("<img", '<img width="%d" height="%d"' % d, 1)
        return re.sub(r"<img\b[^>]*>", fix, html)

    # ---- rich text -------------------------------------------------------------
    def prep(self, node, page_legacy):
        """Fix images, links and figure wrappers in place before common.clean_html runs."""
        for img in node.find_all("img"):
            src = img.get("src") or img.get("data-src")
            local = self.fetch_image(src)
            if not local:
                warn("image %s on %s could not be downloaded; dropped" % (src, page_legacy))
                img.decompose()
                continue
            img["src"] = self.image_url(src)
        for a in node.find_all("a"):
            new, action = self.resolve_href(a.get("href"), page_legacy)
            if action == "unwrap":
                a.unwrap()
            else:
                a["href"] = new
        # an inline wrapper holding only whitespace (e.g. <strong>&nbsp;</strong>) is just a space;
        # clean_html would delete it together with the space and glue the words around it
        for t in node.find_all(["strong", "b", "em", "i", "u", "span"]):
            if t.parent is None or t.find(["img", "br", "iframe"]) is not None or t.get_text().strip():
                continue
            if t.get_text():
                t.replace_with(NavigableString(" "))
            else:
                t.decompose()
        # empty captions (only <br>/&nbsp;) are dropped
        for fc in node.find_all("figcaption"):
            if not clean_text(fc.get_text(" ")):
                fc.decompose()
        # a Drupal media embed without a caption: give it a <figure> wrapper too
        for div in node.find_all("div"):
            cls = div.get("class") or []
            if "media" in cls and div.find("img") and not div.find_parent("figure"):
                div.name = "figure"
                div.attrs = {}
        return node

    def clean(self, node, page_legacy):
        if node is None:
            return ""
        self.prep(node, page_legacy)
        html = self.ctx.clean_html(node, GROUP)
        return tidy(self.real_sizes(html))

    # ---- page parts ---------------------------------------------------------------
    def breadcrumbs(self, soup, page_legacy):
        out = []
        for li in soup.select("ol.breadcrumb > li"):
            a = li.find("a")
            label = clean_text(li.get_text(" "))
            if a and a.get("href"):
                href, _ = self.resolve_href(a["href"], page_legacy)
                out.append({"label": label, "href": href})
            else:
                out.append({"label": label})
        return out

    def slides(self, soup):
        out = []
        for slide in soup.select(".content-top .banner-block__slide"):
            bg = slide.select_one(".bg-slider-image[style]")
            m = re.search(r"url\(['\"]?([^'\")]+)['\"]?\)", bg["style"]) if bg else None
            if not m:
                continue
            t = slide.select_one(".field--name-field-pg-slider-title")
            b = slide.select_one(".field--name-field-pg-slider-body")
            out.append({"url": m.group(1), "title": clean_text(t.get_text(" ")) if t else None,
                        "body": clean_text(b.get_text(" ")) if b else None})
        return out

    @staticmethod
    def body_field(soup):
        nc = soup.select_one(".region-content .node__content")
        if nc is None:
            return None
        return nc.select_one(":scope > .field--name-field-body, :scope > .field--name-body, "
                             ":scope > .field--name-field-job-summary")

    @staticmethod
    def take_lead(body):
        """An <h4> that opens the body is the page's lead sentence."""
        first = next((c for c in body.children if isinstance(c, Tag)), None)
        if first is not None and first.name == "h4" and clean_text(first.get_text(" ")):
            lead = clean_text(first.get_text(" "))
            first.decompose()
            return lead
        return None

    @staticmethod
    def wrap(nodes):
        frag = BeautifulSoup("<div></div>", "lxml")
        box = frag.div
        for n in nodes:
            box.append(n.extract() if isinstance(n, Tag) else NavigableString(str(n)))
        return box

    # ---- page-specific block builders ------------------------------------------------
    def gallery_from_slides(self, slides):
        images = []
        for s in slides:
            src = self.ctx.download(s["url"], GROUP)
            if not src:
                warn("gallery image %s failed" % s["url"])
                continue
            images.append(self.image_obj(src, s["title"] or "", title=s["title"], caption=s["body"]))
        return {"type": "gallery", "images": images}

    def collaborator_items(self, body, legacy):
        items = []
        for ul in body.find_all(["ul", "ol"], recursive=False):
            for li in ul.find_all("li", recursive=False):
                a = li.find("a")
                title = clean_text(li.get_text(" "))
                link = None
                if a:
                    href, action = self.resolve_href(a.get("href"), legacy)
                    if action == "keep":
                        link = {"label": clean_text(a.get_text(" ")), "href": self.ctx.map_href(href)}
                items.append({"title": title, "html": "", "image": None, "link": link})
            ul.decompose()
        return {"type": "items", "items": items}

    def section_items(self, body, legacy, heading="h2"):
        """Split a body at its <hN> headings into items; returns (intro_nodes, items)."""
        children = [c for c in body.children if not (isinstance(c, NavigableString) and not c.strip())]
        intro, sections, cur = [], [], None
        for c in children:
            if isinstance(c, Tag) and c.name == heading:
                cur = {"head": c, "nodes": []}
                sections.append(cur)
            elif cur is None:
                intro.append(c)
            else:
                cur["nodes"].append(c)
        items = []
        for sec in sections:
            head = sec["head"]
            title = clean_text(head.get_text(" "))
            nodes = sec["nodes"]
            # image: the first media embed / figure / paragraph holding only an image
            image = None
            for n in list(nodes):
                if not isinstance(n, Tag):
                    continue
                img = n if n.name == "img" else n.find("img")
                only_img = img is not None and not clean_text(n.get_text(" "))
                if img is not None and only_img and n.name in ("figure", "div", "p", "img"):
                    src = self.fetch_image(img.get("src"))
                    if not src:
                        warn("%s: the image %s of item '%s' could not be downloaded (it is broken on the original "
                             "site too); omitted" % (legacy, img.get("src"), title))
                    else:
                        cap = n.find("figcaption")
                        image = self.image_obj(src, img.get("alt", ""))
                        if cap is not None and clean_text(cap.get_text(" ")):
                            image["caption"] = clean_text(cap.get_text(" "))
                    nodes.remove(n)
                    n.decompose()
                    break
            # link: a trailing paragraph that is just a button link
            link = None
            for n in reversed(list(nodes)):
                if not isinstance(n, Tag):
                    continue
                if n.name == "p" and not clean_text(n.get_text(" ")):
                    continue
                a = n.find("a") if n.name == "p" else None
                if a is not None and clean_text(a.get_text(" ")) == clean_text(n.get_text(" ")) \
                        and any("btn" in c for c in (a.get("class") or [])):
                    href, action = self.resolve_href(a.get("href"), legacy)
                    if action == "keep":
                        link = {"label": clean_text(a.get_text(" ")), "href": self.ctx.map_href(href)}
                    nodes.remove(n)
                    n.decompose()
                break
            html = self.clean(self.wrap(nodes), legacy)
            head_link = head.find("a")
            if link is None and head_link is not None and clean_text(head_link.get_text(" ")) == title:
                href, action = self.resolve_href(head_link.get("href"), legacy)
                if action == "keep":
                    link = {"label": title, "href": self.ctx.map_href(href)}
            items.append({"title": title, "html": html, "image": image, "link": link})
            head.decompose()
        return intro, items

    def ucsf_feed(self, block, feed):
        """The UCSF News / UCSF Calendar Events feed blocks (a snapshot taken at crawl time)."""
        h2 = block.find("h2")
        out = {"type": "items", "heading": clean_text(h2.get_text(" ")) if h2 else None, "feed": feed}
        more = block.select_one(".more-link a")
        if more:
            out["moreLink"] = {"label": clean_text(more.get_text(" ")), "href": more.get("href")}
        items = []
        for it in block.select(".ucsf-news, .event"):
            a = it.select_one("h3 a")
            item = {"title": clean_text(a.get_text(" ")) if a else clean_text(it.get_text(" ")), "html": "", "image": None,
                    "link": {"label": clean_text(a.get_text(" ")), "href": a.get("href")} if a else None}
            d = it.select_one(".date")
            if d is not None:
                t = d.find("time")
                item["date"] = clean_text((t or d).get_text(" "))
                if t is not None and t.get("datetime"):
                    item["dateTime"] = t["datetime"]
            tm = it.select_one(".time time") or it.select_one(".time")
            if tm is not None:
                item["time"] = clean_text(tm.get_text(" "))
            day = it.select_one(".event-image .day")
            if day is not None:
                item["day"] = clean_text(day.get_text(" "))
            items.append(item)
        out["items"] = items
        return out

    # ---- pages ----------------------------------------------------------------------
    def page(self, legacy, route):
        rec = self.by_legacy.get(legacy)
        if not rec or rec["route"] != route:
            warn("routes.json disagrees for %s: %s" % (legacy, rec and rec["route"]))
        soup = self.ctx.soup(legacy)
        title = self.ctx.page_title(soup)
        out = {"title": title, "legacy": legacy, "breadcrumbs": self.breadcrumbs(soup, legacy),
               "heroImage": None, "lead": None, "html": ""}
        slides = self.slides(soup)
        body = self.body_field(soup)
        if len(slides) == 1 and not slides[0]["title"] and not slides[0]["body"]:
            src = self.ctx.download(slides[0]["url"], GROUP)
            out["heroImage"] = self.image_obj(src, "") if src else None
        elif slides:
            out["blocks"] = [self.gallery_from_slides(slides)]
            out["blocksPosition"] = "after"
        if body is not None:
            out["lead"] = self.take_lead(body)

        if route == "/collaborators":
            out["blocks"] = [self.collaborator_items(body, legacy)]
            out["blocksPosition"] = "after"
        elif route == "/resources":
            intro, items = self.section_items(body, legacy, "h2")
            out["html"] = self.clean(self.wrap(intro), legacy)
            out["blocks"] = [{"type": "items", "items": items}]
            out["blocksPosition"] = "after"
            body = None
        elif route == "/openings":
            for hr in body.find_all("hr"):
                hr.decompose()
            intro, items = self.section_items(body, legacy, "h3")
            out["html"] = self.clean(self.wrap(intro), legacy)
            out["blocks"] = [{"type": "items", "items": items}]
            out["blocksPosition"] = "after"
            body = None
        elif route == "/news-events":
            blocks = []
            nb = soup.select_one(".region-content .block-startingpoint-xmlnews")
            if nb is not None:
                blocks.append(self.ucsf_feed(nb, "ucsf-news"))
            eb = soup.select_one(".region-sidebar .block-startingpoint-xmlevents")
            if eb is not None:
                ev = self.ucsf_feed(eb, "ucsf-events")
                ev["placement"] = "sidebar"
                blocks.append(ev)
            out["blocks"] = blocks
            out["blocksPosition"] = "after"
            warn("/news-events holds only the UCSF News and UCSF Calendar Events feeds (live feeds from ucsf.edu); "
                 "the items in pages.json are the snapshot from the crawl date")

        if body is not None:
            out["html"] = self.clean(body, legacy)

        if route == "/contact":
            out["form"] = None
            warn("/contact: the original webform node renders no form fields (the site's /form/contact webform says "
                 "'This form is closed to new submissions'), so form is null; the address/phone/e-mail are in html")
        return out

    def job(self, legacy, teasers):
        rec = self.by_legacy[legacy]
        soup = self.ctx.soup(legacy)
        body = self.body_field(soup)
        html = self.clean(body, legacy)
        mail = re.search(r'href="(mailto:[^"]+)"', html)
        job = {"slug": rec["route"].rstrip("/").split("/")[-1], "route": rec["route"], "legacy": legacy,
               "title": self.ctx.page_title(soup), "breadcrumbs": self.breadcrumbs(soup, legacy),
               "teaser": teasers.get(rec["route"]), "html": html, "meta": {}}
        # labeled fields (Drupal "field--label-inline/above") if the posting has any
        for f in soup.select(".region-content .node__content .field"):
            lab = f.select_one(".field__label")
            if lab is None:
                continue
            val = f.select_one(".field__item, .field__items")
            job["meta"][clean_text(lab.get_text(" ")).rstrip(":")] = clean_text(val.get_text(" ")) if val else ""
        if mail:
            job["contactEmail"] = mail.group(1)[len("mailto:"):]
        return job


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    here = os.path.dirname(os.path.abspath(__file__))
    ap.add_argument("--crawl", default=os.environ.get("CRAWL_DIR", os.path.join(SCRATCH, "crawl")))
    ap.add_argument("--routes", default=os.environ.get("ROUTES_JSON", os.path.join(SCRATCH, "routes.json")))
    ap.add_argument("--repo", default=os.path.abspath(os.path.join(here, "..", "..")))
    args = ap.parse_args()

    ctx = Ctx(args.crawl, args.routes, args.repo)
    ex = PageExtractor(ctx)
    pages = {}
    for legacy, route in PAGES:
        pages[route] = ex.page(legacy, route)
        print("page", route, len(pages[route]["html"]), "chars", len(pages[route].get("blocks", [])), "blocks")

    teasers = {}
    for item in pages["/openings"]["blocks"][0]["items"]:
        if item["link"]:
            teasers[item["link"]["href"]] = clean_text(BeautifulSoup(item["html"], "lxml").get_text(" "))
    jobs = [ex.job(lp, teasers) for lp in JOBS]

    write_json(os.path.join(args.repo, "src", "data", "pages.json"), pages)
    write_json(os.path.join(args.repo, "src", "data", "jobs.json"), jobs)
    print("wrote %d pages, %d jobs, %d images" % (len(pages), len(jobs),
          len([v for v in ctx.downloaded.values() if v and v.startswith("/images/" + GROUP)])))
    if WARNINGS:
        print("\n".join("WARNING: " + w for w in WARNINGS))


if __name__ == "__main__":
    main()
