"""Extract the lab alumni into src/data/alumni.json.

Order follows the original listing: /alumni?page=0 then /alumni?page=1. Each list row
gives name, years, position, current location and the iPQB rotation field; the detail
node (/node/N) adds its labeled fields (e.g. "Institution") and any body text, photo
or links. Alumni nodes that the list does not link to are appended with "unlisted": true.

Run from the repo root:
    <venv>/bin/python -I scripts/extract/alumni.py [--crawl DIR] [--routes routes.json] [--repo ROOT]
"""
import argparse
import os
import sys
import urllib.parse

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import BASE, Ctx, clean_text, write_json  # noqa: E402

SCRATCH = "/private/tmp/claude-501/-Users-wgu--claude-spares-spare-v2y7D7/64022a66-167b-431a-8ff6-87681c86330f/scratchpad"
REPO = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

LIST_PAGES = ["/alumni?page=0", "/alumni?page=1"]
LIST_FIELDS = {
    "views-field-field-date": "years",
    "views-field-field-position": "position",
    "views-field-field-current-location": "location",
    "views-field-field-ipqb-rotation-program-only": "rotation",
}
# detail-page field machine names that correspond to the list columns
DETAIL_TO_KEY = {
    "field--name-field-date": "years",
    "field--name-field-position": "position",
    "field--name-field-current-location": "location",
    "field--name-field-ipqb-rotation-program-only": "rotation",
}
SKIP_LINK_HOSTS = ("giving.ucsf.edu", "makeagift.ucsf.edu")


def or_none(s):
    s = clean_text(s)
    return s or None


def field_name(el):
    return next((c for c in el.get("class", []) if c.startswith("field--name-")), None)


def is_donation(href):
    host = urllib.parse.urlparse(href or "").netloc.lower()
    return any(host == h or host.endswith("." + h) for h in SKIP_LINK_HOSTS)


def parse_list(ctx, warnings):
    rows = []
    for page in LIST_PAGES:
        soup = ctx.soup(page)
        region = ctx.main_region(soup)
        for row in region.select(".view-content .views-row"):
            a = row.select_one(".views-field-title a")
            if a is None:
                warnings.append(f"{page}: list row without a title link skipped")
                continue
            item = {"name": clean_text(a.get_text(" ")), "href": a.get("href", "")}
            for cls, key in LIST_FIELDS.items():
                el = row.select_one("." + cls + " .field-content") or row.select_one("." + cls)
                item[key] = or_none(el.get_text(" ")) if el else None
            rows.append(item)
    return rows


def resolve_legacy(ctx, href, name, alumni_by_legacy, alumni_by_title):
    """Map a list link to the legacy node path of an alumni route entry."""
    u = urllib.parse.urlparse(urllib.parse.urljoin(BASE + "/", href))
    path = u.path
    if path in alumni_by_legacy:
        return path
    new = ctx.legacy.get(path)  # an alias of a node: find the node with the same new route
    if new:
        for leg, r in alumni_by_legacy.items():
            if r["route"] == new:
                return leg
    cands = alumni_by_title.get(name, [])
    if len(cands) == 1:
        return cands[0]["legacy"]
    return None


def parse_detail(ctx, legacy, warnings):
    soup = ctx.soup(legacy)
    region = ctx.main_region(soup)
    art = region.select_one("article.node") or region
    content = art.select_one(".node__content") or art
    out = {"title": ctx.page_title(soup), "fields": {}, "values": {}, "photo": None, "photoAlt": "",
           "html": "", "links": []}
    body_parts = []
    for el in content.find_all(recursive=False):
        name = field_name(el)
        if el.name == "section" and "comment-wrapper" in el.get("class", []):
            if clean_text(el.get_text(" ")):
                warnings.append(f"{legacy}: comment section has content (ignored)")
            continue
        if name and ("field--name-field-image" in el.get("class", []) or "field--name-field-photo" in el.get("class", [])
                     or el.select_one("img") and not clean_text(el.get_text(" "))):
            img = el.select_one("img")
            if img and img.get("src"):
                out["photo"] = ctx.download(img["src"], "alumni")
                out["photoAlt"] = clean_text(img.get("alt", ""))
            continue
        if name == "field--name-body" or "text-formatted" in el.get("class", []):
            body_parts.append(el)
            continue
        label_el = el.select_one(".field__label")
        items = el.select(".field__item") or [el]
        if label_el is not None:
            label = clean_text(label_el.get_text(" "))
            links = [a for it in items for a in it.find_all("a")]
            if links:
                for a in links:
                    href = a.get("href", "")
                    if is_donation(href):
                        continue
                    out["links"].append({"label": clean_text(a.get_text(" ")) or label, "href": ctx.map_href(href)})
            vals = [clean_text(it.get_text(" ")) for it in items]
            vals = [v for v in vals if v]
            value = "; ".join(vals) if vals else None
            if links and len(links) == 1 and value == clean_text(links[0].get_text(" ")):
                value = ctx.map_href(links[0].get("href", ""))
            out["fields"][label] = value
            if name in DETAIL_TO_KEY:
                out["values"][DETAIL_TO_KEY[name]] = value
        else:
            body_parts.append(el)
    if body_parts:
        html = "\n".join(ctx.clean_html(p, "alumni") for p in body_parts)
        out["html"] = html.strip()
        for p in body_parts:
            for a in p.find_all("a"):
                href = a.get("href", "")
                if href and not is_donation(href):
                    out["links"].append({"label": clean_text(a.get_text(" ")), "href": ctx.map_href(href)})
                if is_donation(href):
                    warnings.append(f"{legacy}: dropped donation link {href}")
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--crawl", default=os.path.join(SCRATCH, "crawl"))
    ap.add_argument("--routes", default=os.path.join(SCRATCH, "routes.json"))
    ap.add_argument("--repo", default=REPO)
    args = ap.parse_args()
    ctx = Ctx(args.crawl, args.routes, args.repo)
    warnings = []

    alumni = [r for r in ctx.routes if r.get("type") == "alumni"]
    by_legacy = {r["legacy"]: r for r in alumni}
    by_title = {}
    for r in alumni:
        by_title.setdefault(clean_text(r["title"]), []).append(r)

    rows = parse_list(ctx, warnings)
    ordered, seen = [], set()
    for row in rows:
        leg = resolve_legacy(ctx, row["href"], row["name"], by_legacy, by_title)
        if leg is None:
            warnings.append(f"list row {row['name']!r} ({row['href']}) matches no alumni node")
            continue
        if leg in seen:
            warnings.append(f"list row {row['name']!r} ({leg}) appears twice in the listing; kept the first")
            continue
        seen.add(leg)
        ordered.append((leg, row))
    for r in alumni:
        if r["legacy"] not in seen:
            ordered.append((r["legacy"], None))
            warnings.append(f"{r['legacy']} ({r['title']}) is not linked from the alumni list; appended as unlisted")

    out = []
    for leg, row in ordered:
        r = by_legacy[leg]
        d = parse_detail(ctx, leg, warnings)
        name = row["name"] if row else (d["title"] or clean_text(r["title"]))
        if row and d["title"] and d["title"] != row["name"]:
            warnings.append(f"{leg}: list name {row['name']!r} differs from detail title {d['title']!r}")
        entry = {
            "slug": r["route"].rstrip("/").rsplit("/", 1)[-1],
            "route": r["route"],
            "legacy": leg,
            "name": name,
        }
        for key in ("years", "position", "location", "rotation"):
            lv = row.get(key) if row else None
            dv = d["values"].get(key)
            if row and lv != dv:
                warnings.append(f"{leg}: list {key} {lv!r} differs from detail {dv!r}; using the list value")
            entry[key] = lv if row else dv
        entry["years"] = entry["years"] or ""
        entry.update({
            "photo": d["photo"],
            "photoAlt": d["photoAlt"],
            "html": d["html"],
            "fields": d["fields"],
            "links": d["links"],
        })
        if row is None:
            entry["unlisted"] = True
        out.append(entry)

    assert len(out) == len(alumni) == len({e["legacy"] for e in out}), "every alumni node exactly once"
    dest = os.path.join(args.repo, "src", "data", "alumni.json")
    write_json(dest, out)
    print(f"wrote {len(out)} alumni -> {dest}")
    for w in warnings:
        print("WARN", w)


if __name__ == "__main__":
    main()
