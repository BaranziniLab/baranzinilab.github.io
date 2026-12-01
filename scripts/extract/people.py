"""Extract the current lab members into src/data/people.json.

Sources (all from the crawl of https://baranzinilab.ucsf.edu):
  /lab-team-view          order, teaser text, portraits (the "Current Team" view)
  /people                 directory view; anyone listed here but not on the team page gets onTeamPage=false
  /people/<slug>, /node/1986   each person's full profile (title, department, bio, e-mail, publications)
  publication nodes       PubMed IDs, used to turn the profile's PubMed links into publication slugs

Run from the repo root:
  <venv>/bin/python -I scripts/extract/people.py [--crawl DIR] [--routes FILE] [--repo DIR]
"""
import argparse
import copy
import html as htmllib
import os
import re
import shutil
import subprocess
import sys
import tempfile
import urllib.parse
import urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import (BASE, UA, BeautifulSoup, Ctx, NavigableString, clean_text,  # noqa: E402
                    decode_cfemail, write_json)

SCRATCH = "/private/tmp/claude-501/-Users-wgu--claude-spares-spare-v2y7D7/64022a66-167b-431a-8ff6-87681c86330f/scratchpad"
REPO = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))

TEAM_VIEW = "/lab-team-view"
DIRECTORY = "/people"

# A line that ends like this finishes a sentence; a <br> after it is a real line break.
SENTENCE_END = re.compile(r"[.!?:]['\"’”)]*\s*$")
BLOCK_TAGS = ("p", "ul", "ol", "h2", "h3", "h4", "h5", "blockquote", "table", "figure", "dl", "pre", "hr")

warnings = []


def warn(msg):
    print("WARN", msg)
    warnings.append(msg)


# ---------------------------------------------------------------- rich text helpers
def join_pdf_breaks(node):
    """Work on a copy of a rich-text node: drop <br> at the start/end of a block and
    replace every <br> that splits a sentence (text pasted from a PDF) with a space.
    common.clean_html only joins breaks followed by a lowercase letter, which misses
    'University of California San<br>Francisco' and similar, so this runs first."""
    node = copy.copy(node)
    for br in list(node.find_all("br")):
        prev, nxt = br.previous_sibling, br.next_sibling
        prev_txt = str(prev) if isinstance(prev, NavigableString) else None
        next_txt = str(nxt) if isinstance(nxt, NavigableString) else None
        at_start = prev is None or (prev_txt is not None and not prev_txt.strip() and prev.previous_sibling is None)
        at_end = nxt is None or (next_txt is not None and not next_txt.strip() and nxt.next_sibling is None)
        if at_start or at_end:
            br.decompose()
            continue
        if prev_txt is None or next_txt is None or not prev_txt.strip() or not next_txt.strip():
            continue  # a break next to markup: leave it alone
        if SENTENCE_END.search(prev_txt):
            continue  # ends a sentence: an intended line break
        if re.match(r"^\s*[\w(‘“\"']", next_txt):
            prev.replace_with(NavigableString(prev_txt.rstrip() + " "))
            nxt.replace_with(NavigableString(next_txt.lstrip()))
            br.decompose()
    return node


BLOCK_RE = r"(?:p|ul|ol|li|h2|h3|h4|h5|blockquote|table|thead|tbody|tr|th|td|figure|figcaption|dl|dt|dd|pre|hr)"


def rich_html(ctx, node):
    out = ctx.clean_html(join_pdf_breaks(node), "people", join_soft_breaks=False)
    out = re.sub(r"\s+", " ", out)  # source line wrapping is not content
    out = re.sub(r"<(i|em|strong|b|u)> ", r" <\1>", out)  # keep spaces outside inline tags
    out = re.sub(r" </(i|em|strong|b|u)>", r"</\1> ", out)
    out = re.sub(r"\s*(</?%s\b[^>]*>)\s*" % BLOCK_RE, r"\1", out)  # no padding around blocks
    out = re.sub(r"\s*<br/?>\s*", "<br/>", out)
    out = re.sub(r"<p>(<br/>)+", "<p>", out)
    out = re.sub(r"(<br/>)+</p>", "</p>", out)
    out = re.sub(r"<p>\s*</p>", "", out).strip()
    # text that sat in bare <div>s (e.g. pasted from Slack) ends up without a block: give it a <p>
    if out and not re.match(r"^<(%s)\b" % "|".join(BLOCK_TAGS), out):
        out = "<p>" + out + "</p>"
    out = re.sub(r"(</(?:p|ul|ol|h2|h3|h4|h5|blockquote|table|figure|dl|pre)>)(?=<)", r"\1\n", out)
    return out


def html_to_text(html):
    """Plain text of a cleaned fragment: paragraphs separated by a blank line, a hard <br> kept as '\\n'."""
    frag = BeautifulSoup("<div>" + html + "</div>", "lxml").div
    for br in frag.find_all("br"):
        br.replace_with(NavigableString(" "))  # placeholder that survives whitespace collapsing
    paras = []
    blocks = frag.find_all(["p", "li", "h2", "h3", "h4"]) or [frag]
    for b in blocks:
        lines = [clean_text(line) for line in b.get_text().split(" ")]
        txt = "\n".join(line for line in lines if line)
        if txt:
            paras.append(txt)
    return "\n\n".join(paras)


# ---------------------------------------------------------------- publications
def build_pub_index(ctx):
    """PubMed ID -> new route, and normalised title -> [routes], for every publication node."""
    by_pmid, by_title = {}, {}
    for r in ctx.routes:
        if r["type"] != "ucsf-publication" or not r["route"]:
            continue
        try:
            s = ctx.soup(r["legacy"])
        except KeyError:
            warn("publication page not in crawl: %s" % r["legacy"])
            continue
        f = s.select_one(".field--name-field-publication-pubmedid")
        pmid = clean_text(f.get_text()) if f else ""
        if pmid:
            if pmid in by_pmid and by_pmid[pmid] != r["route"]:
                warn("two publication nodes share PubMed ID %s" % pmid)
            by_pmid[pmid] = r["route"]
        by_title.setdefault(norm_title(r["title"]), []).append(r["route"])
    return by_pmid, by_title


def norm_title(t):
    return re.sub(r"[^a-z0-9]+", " ", clean_text(t).lower()).strip()


def route_slug(route):
    return route.rstrip("/").split("/")[-1] if route else None


def resolve_publication(ctx, href, title, by_pmid, by_title):
    """New route of a publication teaser on a profile page, or None."""
    if href:
        m = re.search(r"pubmed/(\d+)", href)
        if m and m.group(1) in by_pmid:
            return by_pmid[m.group(1)]
        mapped = ctx.map_href(href)
        if mapped and mapped.startswith("/publications/"):
            return mapped.split("#")[0]
    hits = by_title.get(norm_title(title), [])
    return hits[0] if len(hits) == 1 else None


def extract_publications(ctx, article, by_pmid, by_title, who):
    field = article.select_one(".field--name-field-person-publications-list")
    if not field:
        return [], []
    items = field.select(".field__items > .field__item")
    slugs, full = [], []
    for item in items:
        pub = item.select_one("article") or item
        a = pub.select_one("h2 a") or pub.select_one("a")
        title_el = pub.select_one("h2") or a
        title = clean_text(title_el.get_text(" ")) if title_el else ""
        href = a.get("href") if a else None
        journal_el = pub.select_one(".field--name-field-publication-name")
        authors_el = pub.select_one(".field--name-field-publication-authorlist")
        route = resolve_publication(ctx, href, title, by_pmid, by_title)
        slug = route_slug(route)
        if slug:
            slugs.append(slug)
        else:
            warn("%s: publication without a node in routes.json: %s (%s)" % (who, title, href))
        full.append({
            "slug": slug,
            "title": title,
            "href": ctx.map_href(href) if href and not href.startswith("http") else href,
            "journal": clean_text(journal_el.get_text(" ")) if journal_el else None,
            "authors": clean_text(authors_el.get_text(" ")) if authors_el else None,
        })
    return slugs, full


# ---------------------------------------------------------------- people
def teaser_rows(ctx, legacy):
    s = ctx.soup(legacy)
    rows = []
    for art in ctx.main_region(s).select("article.node--type-ucsf-person"):
        a = art.select_one("h2 a")
        ps = art.select(".person-teaser__content > p")
        dept_link = ps[1].select_one("a") if len(ps) > 1 else None
        img = art.select_one(".field--name-field-person-headshot-photo img")
        rows.append({
            "href": a.get("href"),
            "name": clean_text(a.get_text(" ")),
            "position": clean_text(ps[0].get_text(" ")) if ps else None,
            "departmentRaw": clean_text(dept_link.get_text(" ")) if dept_link else (clean_text(ps[1].get_text(" ")) if len(ps) > 1 else None) or None,
            "img": img,
            "teaserNode": art.select_one(".field--name-field-person-what-i-do-text"),
            "sticky": "node--sticky" in (art.get("class") or []),
        })
    return rows


def route_entry(ctx, href):
    """routes.json entry for a teaser link (alias or /node/<id>)."""
    for r in ctx.routes:
        if r["legacy"] == href:
            return r
    mapped = ctx.map_href(href)
    for r in ctx.routes:
        if r["route"] == mapped and r["type"] == "ucsf-person":
            return r
    return None


def save_portrait(ctx, src, slug):
    """Original upload of the headshot, saved as public/images/people/<slug>.<ext>."""
    original = ctx.original_image_url(src)
    ext = os.path.splitext(urllib.parse.unquote(urllib.parse.urlparse(original).path))[1].lower() or ".jpg"
    if ext == ".jpeg":
        ext = ".jpg"
    outdir = os.path.join(ctx.repo, "public", "images", "people")
    target = os.path.join(outdir, slug + ext)
    if not os.path.exists(target):
        rel = ctx.download(src, "people")
        if not rel:
            warn("%s: portrait download failed, keeping the 180x180 derivative" % slug)
            rel = ctx.download(BASE + src if src.startswith("/") else src, "people", prefer_original=False)
            if not rel:
                return None
        got = os.path.join(ctx.repo, "public", rel.lstrip("/"))
        if os.path.abspath(got) != os.path.abspath(target):
            shutil.move(got, target)
    return "/" + os.path.relpath(target, os.path.join(ctx.repo, "public")).replace(os.sep, "/")


def _gray(path, geometry):
    """8-bit grayscale pixels of an image resized with ImageMagick geometry; returns (w, h, bytes)."""
    magick = shutil.which("magick")
    if not magick:
        return None
    dims = subprocess.run([magick, path, "-resize", geometry, "-format", "%w %h", "info:"],
                          capture_output=True, text=True).stdout.split()
    raw = subprocess.run([magick, path, "-resize", geometry, "-colorspace", "gray", "-depth", "8", "gray:-"],
                         capture_output=True).stdout
    if len(dims) != 2:
        return None
    w, h = int(dims[0]), int(dims[1])
    return (w, h, raw) if len(raw) == w * h else None


def photo_position(ctx, derivative_src, local_photo):
    """CSS object-position that reproduces the original site's square headshot crop.
    Drupal's 180x180 style scales the photo to cover 180x180 and crops around a focal point;
    find that crop by sliding the derivative along the scaled original's long side."""
    tmp = tempfile.mkdtemp(prefix="people-deriv-", dir=SCRATCH if os.path.isdir(SCRATCH) else None)
    try:
        url = urllib.parse.urljoin(BASE + "/", htmllib.unescape(derivative_src))
        deriv = os.path.join(tmp, "derivative")
        req = urllib.request.Request(url, headers={"User-Agent": UA})
        with urllib.request.urlopen(req, timeout=40) as r:
            open(deriv, "wb").write(r.read())
        d = _gray(deriv, "180x180!")
        o = _gray(os.path.join(ctx.repo, "public", local_photo.lstrip("/")), "180x180^")
        if not d or not o:
            return None
        dw, dh, dpx = d
        ow, oh, opx = o
        horizontal = ow > oh
        span = (ow - dw) if horizontal else (oh - dh)
        if span <= 0:
            return "50% 50%"
        best, best_off = None, 0
        for off in range(span + 1):
            ssd = 0
            for y in range(0, dh, 2):
                for x in range(0, dw, 2):
                    oy, ox = (y, x + off) if horizontal else (y + off, x)
                    diff = dpx[y * dw + x] - opx[oy * ow + ox]
                    ssd += diff * diff
                if best is not None and ssd >= best:
                    break
            if best is None or ssd < best:
                best, best_off = ssd, off
        pct = round(100.0 * best_off / span)
        return ("%d%% 50%%" % pct) if horizontal else ("50%% %d%%" % pct)
    except Exception as e:  # the position is a nicety; never fail the extraction over it
        warn("photo position for %s not computed: %s" % (local_photo, e))
        return None
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def field_text(article, name):
    el = article.select_one(".field--name-%s" % name)
    if not el:
        return None
    items = el.select(".field__item") or [el]
    vals = [clean_text(i.get_text(" ")) for i in items]
    return ", ".join(v for v in vals if v) or None


def extract_person(ctx, row, by_pmid, by_title, on_team_page):
    entry = route_entry(ctx, row["href"])
    if not entry:
        warn("no routes.json entry for %s (%s)" % (row["name"], row["href"]))
        return None
    legacy, route = entry["legacy"], entry["route"]
    slug = route_slug(route)
    s = ctx.soup(legacy)
    art = ctx.main_region(s).select_one("article.node--type-ucsf-person")

    name = ctx.page_title(s) or row["name"]
    if name != row["name"]:
        warn("%s: name differs between team page (%r) and profile (%r); using the team page" % (slug, row["name"], name))
        name = row["name"]

    position = field_text(art, "field-person-title-override") or field_text(art, "field-person-working-title")
    if row["position"] and position != row["position"]:
        warn("%s: position differs (team page %r, profile %r)" % (slug, row["position"], position))
    position = row["position"] or position

    dept_raw = field_text(art, "field-person-primary-dept") or row["departmentRaw"]
    if row["departmentRaw"] and dept_raw != row["departmentRaw"]:
        warn("%s: department differs (team page %r, profile %r)" % (slug, row["departmentRaw"], dept_raw))
    if not dept_raw:
        warn("%s: the original site shows no department for this person; department is null" % slug)
    department = re.sub(r"^[A-Z]_", "", dept_raw) if dept_raw else None

    img = art.select_one(".field--name-field-person-headshot-photo img") or row["img"]
    photo = save_portrait(ctx, img["src"], slug) if img is not None and img.get("src") else None
    photo_alt = clean_text(img.get("alt", "")) if img is not None else ""
    photo_pos = photo_position(ctx, img["src"], photo) if photo else None

    bio_node = art.select_one(".field--name-field-person-what-i-do-text")
    bio_html = rich_html(ctx, bio_node) if bio_node else ""
    teaser = html_to_text(rich_html(ctx, row["teaserNode"])) if row["teaserNode"] is not None else ""

    contact = {}
    email_el = art.select_one(".field--name-field-person-email")
    if email_el:
        cf = email_el.select_one("[data-cfemail]")
        if cf:
            contact["email"] = decode_cfemail(cf["data-cfemail"])
        else:
            a = email_el.select_one("a[href]")
            href = ctx.map_href(a["href"]) if a else ""
            contact["email"] = href[7:] if href.startswith("mailto:") else clean_text(email_el.get_text(" "))
    for fname, key in (("field-person-phone", "phone"), ("field-person-phone-number", "phone"),
                       ("field-person-office", "office"), ("field-person-office-location", "office"),
                       ("field-person-address", "office")):
        v = field_text(art, fname)
        if v and key not in contact:
            contact[key] = v

    # websites / profiles: any link-type field on the profile itself (none exist in the crawl today)
    links = []
    own = art.find("div", class_="node__content", recursive=False) or art
    link_fields = [f for f in own.find_all(class_="field", recursive=False)
                   if {"field--type-link", "field--name-field-person-website", "field--name-field-person-links",
                       "field--name-field-person-cv"} & set(f.get("class", []))]
    for a in [a for f in link_fields for a in f.select("a[href]")]:
        href = ctx.map_href(a["href"])
        if "giving.ucsf.edu" in href or "makeagift.ucsf.edu" in href:
            continue
        links.append({"label": clean_text(a.get_text(" ")) or href, "href": href})

    known = {"field-person-headshot-photo", "field-person-working-title", "field-person-title-override",
             "field-person-primary-dept", "field-person-email", "comment-node-ucsf-person",
             "field-person-what-i-do-text", "field-person-publications-list"}
    own = art.find("div", class_="node__content", recursive=False) or art
    for f in own.find_all(class_="field", recursive=False):
        fname = next((c[len("field--name-"):] for c in f.get("class", []) if c.startswith("field--name-")), None)
        if fname and fname not in known and clean_text(f.get_text(" ")):
            warn("%s: profile field %s not mapped: %s" % (slug, fname, clean_text(f.get_text(" "))[:120]))

    pubs, pub_list = extract_publications(ctx, art, by_pmid, by_title, slug)

    # sanity: the full bio must contain the teaser text (the teaser is a trimmed copy)
    bio_txt = clean_text(html_to_text(bio_html))
    teaser_cmp = clean_text(teaser)
    if teaser_cmp and not bio_txt.startswith(teaser_cmp[: max(20, len(teaser_cmp) - 5)]):
        warn("%s: team-page teaser is not a prefix of the profile bio" % slug)
    if len(bio_txt) < len(teaser_cmp):
        warn("%s: profile bio shorter than the teaser" % slug)

    return {
        "slug": slug,
        "route": route,
        "legacy": legacy,
        "name": name,
        "position": position,
        "department": department,
        "departmentRaw": dept_raw,
        "photo": photo,
        "photoAlt": photo_alt,
        "photoPosition": photo_pos,
        "teaser": teaser,
        "bioHtml": bio_html,
        "contact": contact,
        "links": links,
        "publications": pubs,
        "publicationList": pub_list,
        "sticky": row["sticky"],
        "onTeamPage": on_team_page,
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--crawl", default=os.path.join(SCRATCH, "crawl"))
    ap.add_argument("--routes", default=os.path.join(SCRATCH, "routes.json"))
    ap.add_argument("--repo", default=REPO)
    args = ap.parse_args()
    ctx = Ctx(args.crawl, args.routes, args.repo)

    by_pmid, by_title = build_pub_index(ctx)
    team = teaser_rows(ctx, TEAM_VIEW)
    directory = teaser_rows(ctx, DIRECTORY)

    def key(row):
        e = route_entry(ctx, row["href"])
        return e["route"] if e else row["href"]

    team_keys = [key(r) for r in team]
    extra = [r for r in directory if key(r) not in team_keys]
    missing = [r["name"] for r in team if key(r) not in [key(d) for d in directory]]
    if missing:
        warn("on the team page but not in the /people directory: %s" % ", ".join(missing))

    people = []
    for row in team:
        p = extract_person(ctx, row, by_pmid, by_title, True)
        if p:
            people.append(p)
    for row in extra:
        p = extract_person(ctx, row, by_pmid, by_title, False)
        if p:
            people.append(p)

    out = os.path.join(ctx.repo, "src", "data", "people.json")
    write_json(out, people)
    print("wrote %s: %d people (%d only in the directory), %d publication links"
          % (out, len(people), len(extra), sum(len(p["publications"]) for p in people)))
    for w in warnings:
        print("  -", w)


if __name__ == "__main__":
    main()
