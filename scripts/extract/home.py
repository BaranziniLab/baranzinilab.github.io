"""Extract the original homepage (legacy "/") into src/data/home.json.

Also downloads the site-wide brand assets (favicon, UCSF top-bar logo) and checks
every text string in src/data/site.json against the original homepage.

Run from the repo root:
    <venv>/bin/python -I scripts/extract/home.py [--crawl DIR] [--routes FILE] [--repo DIR]
"""
import argparse
import json
import os
import re
import subprocess
import sys
import urllib.parse
import urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *  # noqa: E402,F401
from common import BASE, UA, Ctx, clean_text, slugify, write_json  # noqa: E402
from bs4 import BeautifulSoup  # noqa: E402

SCRATCH = "/private/tmp/claude-501/-Users-wgu--claude-spares-spare-v2y7D7/64022a66-167b-431a-8ff6-87681c86330f/scratchpad"
HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, "..", ".."))

GROUP = "home"
DONATION_HOSTS = ("giving.ucsf.edu", "makeagift.ucsf.edu")

# Brand assets. The homepage <head> has no <link rel="icon">, and /favicon.ico on the
# original host is a 404, so the site's favicon is the theme's favicon.ico. The UCSF
# logo in the top bar is a CSS background on the first top-bar link
# (header:not(:has(#logo)) .ucsf-top-header .first a { background: url(.../ucsf-logo-banner.svg) }).
BRAND_ASSETS = [
    (BASE + "/themes/custom/sb_nine/favicon.ico", "public/favicon.ico"),
    (BASE + "/themes/custom/sb_nine/img/ucsf-logo-banner.svg", "public/images/brand/ucsf-logo.svg"),
]
# Optional extras: kept only if the original host actually serves them.
OPTIONAL_ASSETS = [
    (BASE + "/apple-touch-icon.png", "public/apple-touch-icon.png"),
    (BASE + "/themes/custom/sb_nine/apple-touch-icon.png", "public/apple-touch-icon.png"),
]

PATHAUTO_STOPWORDS = {"a", "an", "as", "at", "before", "but", "by", "for", "from", "is", "in",
                      "into", "like", "of", "off", "on", "onto", "per", "since", "than", "the",
                      "this", "that", "to", "up", "via", "with"}


def is_donation(href):
    host = urllib.parse.urlparse(href or "").netloc.lower()
    return any(host == h or host.endswith("." + h) for h in DONATION_HOSTS)


def resolve_href(ctx, href):
    """ctx.map_href plus a fallback for old Drupal aliases that now 404: match the alias
    words against node titles (pathauto drops stopwords and truncates) and accept a
    single unambiguous match."""
    new = ctx.map_href(href)
    if not (new and new.startswith(BASE)):
        return new
    path = urllib.parse.urlparse(new).path
    if ctx.index.get(BASE + path, {}).get("status") == 200:
        return new  # a live page that simply has no route on the new site
    m = re.match(r"^/([a-z0-9-]+)/([a-z0-9-]+)/?$", path)
    if not m:
        return new
    section, alias = m.groups()
    alias_words = alias.split("-")
    hits = []
    for r in ctx.routes:
        if not r.get("route") or r.get("type") != section:
            continue
        words = [w for w in slugify(r["title"], 200).split("-") if w not in PATHAUTO_STOPWORDS]
        if words[:len(alias_words)] == alias_words:
            hits.append(r["route"])
    if len(set(hits)) == 1:
        return hits[0]
    print("WARN unresolved internal link", href, "candidates:", hits)
    return new


def fix_webp_derivative(url):
    """Drupal's .webp image-style derivatives append '.webp' to the original filename
    (wysiwyg/baranzini.jpg -> .../wysiwyg/baranzini.jpg.webp). common.original_image_url
    keeps that suffix, which points at a file that does not exist; strip it."""
    return re.sub(r"\.(jpe?g|png|gif)\.webp$", r".\1", url, flags=re.I)


def download_image(ctx, src, group=GROUP):
    url = fix_webp_derivative(ctx.original_image_url(src))
    local = ctx.download(url, group)
    if not local:  # fall back to the derivative the page actually used
        local = ctx.download(urllib.parse.urljoin(BASE + "/", src), group, prefer_original=False)
    return local


def image_size(local):
    path = os.path.join(ctx_repo, "public", local.lstrip("/"))
    try:
        out = subprocess.run(["sips", "-g", "pixelWidth", "-g", "pixelHeight", path],
                             capture_output=True, text=True).stdout
        w = int(re.search(r"pixelWidth:\s*(\d+)", out).group(1))
        h = int(re.search(r"pixelHeight:\s*(\d+)", out).group(1))
        return w, h
    except Exception:
        return None, None


def extract_slides(ctx, soup):
    slides = []
    for slide in soup.select(".banner-block__slider .banner-block__slide"):
        title_el = slide.select_one(".field--name-field-pg-slider-title")
        body_el = slide.select_one(".field--name-field-pg-slider-body")
        link_el = slide.select_one(".field--name-field-pg-slider-link a[href]")
        bg = slide.select_one(".bg-slider-image")
        img_src = None
        if bg is not None:
            m = re.search(r"url\(\s*['\"]?([^'\")]+)['\"]?\s*\)", bg.get("style", ""))
            img_src = m.group(1) if m else None
        img = slide.select_one("img")
        if img_src is None and img is not None:
            img_src = img.get("src")
        link = None
        if link_el is not None and not is_donation(link_el["href"]):
            link = {"label": clean_text(link_el.get_text(" ")), "href": resolve_href(ctx, link_el["href"])}
        slides.append({
            "title": clean_text(title_el.get_text(" ")) if title_el else "",
            "text": clean_text(body_el.get_text(" ")) if body_el else "",
            "link": link,
            "image": download_image(ctx, img_src) if img_src else None,
            # The original renders slide images as CSS backgrounds with no alt text.
            "imageAlt": clean_text(img.get("alt", "")) if img is not None else "",
        })
    return slides


def extract_intro_and_figure(ctx, soup):
    body = ctx.main_region(soup).select_one(".node__content .field--name-field-body")
    frag = BeautifulSoup(str(body), "lxml").select_one(".field--name-field-body")
    head = frag.find(["h1", "h2"])
    headline = clean_text(head.get_text(" ")) if head else ""
    if head:
        head.decompose()
    figure = None
    for img in frag.find_all("img"):
        if figure is None:
            local = download_image(ctx, img.get("src") or img.get("data-src"))
            w, h = image_size(local) if local else (None, None)
            figure = {"src": local, "alt": clean_text(img.get("alt", "")), "width": w, "height": h}
        # the figure is rendered separately; drop it (and its media wrapper) from the text
        wrapper = img.find_parent(class_=re.compile(r"\bmedia\b")) or img
        wrapper.decompose()
    for a in frag.find_all("a", href=True):
        if is_donation(a["href"]):
            a.decompose()
        else:
            a["href"] = resolve_href(ctx, a["href"])
    html = ctx.clean_html(frag, GROUP)
    return {"headline": headline, "html": html}, figure


def download_brand_assets(repo):
    written = []

    def fetch(url, dest):
        out = os.path.join(repo, dest)
        req = urllib.request.Request(url, headers={"User-Agent": UA})
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                ctype = r.headers.get("Content-Type", "")
                data = r.read()
        except Exception as e:
            return None, str(e)
        if "text/html" in ctype:
            return None, "served HTML (" + ctype + ")"
        os.makedirs(os.path.dirname(out), exist_ok=True)
        with open(out, "wb") as f:
            f.write(data)
        return out, None

    for url, dest in BRAND_ASSETS:
        out, err = fetch(url, dest)
        if out:
            written.append(out)
        else:
            print("WARN brand asset failed", url, err)
    done = set()
    for url, dest in OPTIONAL_ASSETS:
        if dest in done:
            continue
        out, err = fetch(url, dest)
        if out:
            written.append(out)
            done.add(dest)
        else:
            print("info: optional asset not available", url, err)
    return written


def check_site_json(repo, soup):
    """Every text string in site.json must appear verbatim in the original homepage."""
    site = json.load(open(os.path.join(repo, "src", "data", "site.json"), encoding="utf-8"))
    page = BeautifulSoup(str(soup), "lxml")
    for t in page.find_all(["script", "style", "noscript"]):
        t.decompose()
    for br in page.find_all("br"):
        br.replace_with("\n")
    page_text = clean_text(page.get_text(" "))
    lines = {clean_text(x) for x in page.get_text("\n").split("\n") if clean_text(x)}
    problems = []

    def walk(node, path):
        if isinstance(node, dict):
            for k, v in node.items():
                if k == "href":
                    if isinstance(v, str) and is_donation(v):
                        problems.append((path + "." + k, v, "donation link"))
                    continue
                walk(v, path + "." + k)
        elif isinstance(node, list):
            for i, v in enumerate(node):
                walk(v, "%s[%d]" % (path, i))
        elif isinstance(node, str):
            s = clean_text(node)
            if s in lines or s in page_text:
                return
            problems.append((path, node, "not found verbatim on the homepage"))

    walk(site, "site")
    return problems


def main():
    global ctx_repo
    ap = argparse.ArgumentParser()
    ap.add_argument("--crawl", default=os.path.join(SCRATCH, "crawl"))
    ap.add_argument("--routes", default=os.path.join(SCRATCH, "routes.json"))
    ap.add_argument("--repo", default=REPO)
    args = ap.parse_args()
    ctx_repo = args.repo
    ctx = Ctx(args.crawl, args.routes, args.repo)
    soup = ctx.soup("/")

    slides = extract_slides(ctx, soup)
    intro, figure = extract_intro_and_figure(ctx, soup)
    # The homepage's sidebar News block (views-block news_block) lists this many items.
    news_items = soup.select("#block-views-block-news-news-block .ucsf-news")
    data = {
        "slides": slides,
        "intro": intro,
        "figure": figure,
        "newsCount": len(news_items) or 3,
    }
    out = os.path.join(args.repo, "src", "data", "home.json")
    write_json(out, data)
    print("wrote", out, "slides:", len(slides), "newsCount:", data["newsCount"])

    for p in download_brand_assets(args.repo):
        print("wrote", p)
    for path, val, why in check_site_json(args.repo, soup):
        print("SITE.JSON MISMATCH", path, repr(val), why)


ctx_repo = REPO

if __name__ == "__main__":
    main()
