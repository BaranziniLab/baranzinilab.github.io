"""Extract every publication of the old Drupal site into src/data/publications.json
and the journal taxonomy into src/data/journals.json.

Run from the repo root:
    <venv>/bin/python -I scripts/extract/publications.py [--crawl DIR] [--routes FILE] [--repo DIR]

Sources
- /publication-list?page=0..20 gives the order (newest first) and the list fields
  (title link, author list, journal tag, year).
- Each detail page (a `ucsf-publication` node) has these Drupal fields, all with hidden labels:
    field-publication-name        journal taxonomy-term reference (link to /publications/<journal>)
    field-publication-title       the full formatted citation ("Authors. Title. Journal. Date; vol(issue):pages.")
    field-publication-year        year
    field-publication-id          UCSF Profiles publication URI (https://researcherprofiles.org/profile/<n>)
    field-publication-pubmedid    PMID
    field-publication-authorlist  author list
  There is no abstract, DOI, PMCID, keyword, image or related-people field on any page.

Journal tags
- The journal term reference is broken on many older nodes: Drupal re-used the term ids, so the
  tag shows a person-type term ("member", "student", "affiliate") or an unrelated journal (a 2006
  Hum Mol Genet paper tagged "Cell reports. Medicine"). A tag is only trusted when it agrees with
  the journal abbreviation printed in the node's own citation. When the tag is missing or wrong,
  the journal is taken from the citation; if that abbreviation is unambiguously the abbreviation
  of one of the site's journal terms (e.g. "Ann Neurol" -> "Annals of neurology"), the
  publication is attached to that term.
"""
import argparse
import os
import re
import sys
from collections import Counter, OrderedDict

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *  # noqa: E402,F401,F403

SCRATCH = "/private/tmp/claude-501/-Users-wgu--claude-spares-spare-v2y7D7/64022a66-167b-431a-8ff6-87681c86330f/scratchpad"
REPO = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
N_LIST_PAGES = 21  # /publication-list?page=0 .. ?page=20
FIELD = ".field--name-field-publication-"
STOPWORDS = {"the", "of", "in", "and", "for", "on", "a", "an"}


# ---------------------------------------------------------------- text helpers
def node_text(node):
    """Plain text of a field: Cloudflare-protected e-mails decoded, &nbsp; and whitespace cleaned.
    Several <p> are kept as paragraphs separated by a blank line."""
    if node is None:
        return None
    frag = BeautifulSoup(str(node), "lxml")
    for el in frag.select("[data-cfemail]"):
        el.replace_with(NavigableString(decode_cfemail(el["data-cfemail"])))
    paras = frag.find_all("p") or [frag]
    out = []
    for p in paras:
        t = re.sub(r"\s+", " ", p.get_text().replace("\xa0", " ")).strip()  # inline-only content
        if t:
            out.append(t)
    return "\n\n".join(out) or None


def words(s):
    return [w for w in re.findall(r"[a-z0-9]+", s.lower())]


def journal_core_words(name):
    """Significant words of a full journal name: parenthetical place/® notes and ' : subtitle' dropped."""
    name = re.sub(r"\([^)]*\)", " ", name)
    name = name.split(" : ")[0]
    return [w for w in words(name) if w not in STOPWORDS]


def abbrev_matches(abbrev, full_name):
    """True when an NLM journal abbreviation ("Ann Neurol") abbreviates a full journal name
    ("Annals of neurology"): same number of significant words, each a prefix of the full word."""
    if not abbrev:
        return False
    a = [w for w in words(abbrev) if w not in STOPWORDS]
    f = journal_core_words(full_name)
    return bool(a) and len(a) == len(f) and all(fw.startswith(aw) for aw, fw in zip(a, f))


CITE_TAIL = re.compile(
    r"^(?P<journal>.+?)\.\s+(?P<date>\d{4}\b[^;]*?)\s*(?:;\s*(?P<cit>.*?))?\.?\s*$")


def parse_citation(full, authors, title):
    """Split the formatted citation into journal abbreviation, date and volume/issue/pages."""
    rest = None
    body = full
    if authors and body.startswith(authors):
        body = body[len(authors):].lstrip(". ").strip()
    if title:
        i = body.find(title)
        if i == -1:  # titles sometimes differ only by the final period
            i = body.find(title.rstrip("."))
            if i != -1:
                rest = body[i + len(title.rstrip(".")):].lstrip(".").strip()
        else:
            rest = body[i + len(title):].strip()
    if rest is None:  # fall back to the last "Journal. YYYY ..." segment of the citation
        m = re.search(r"(?:^|[.?!]\s+)([^.?!]+?\.\s+\d{4}\b[^.]*\.?)\s*$", full)
        rest = m.group(1) if m else ""
    m = CITE_TAIL.match(rest)
    if not m:
        return None, None, None, rest
    return m.group("journal").strip(), m.group("date").strip(), (m.group("cit") or "").strip() or None, rest


# ---------------------------------------------------------------- main
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--crawl", default=os.path.join(SCRATCH, "crawl"))
    ap.add_argument("--routes", default=os.path.join(SCRATCH, "routes.json"))
    ap.add_argument("--repo", default=REPO)
    args = ap.parse_args()
    ctx = Ctx(args.crawl, args.routes, args.repo)
    warnings = []

    by_legacy = {r["legacy"]: r for r in ctx.routes}
    pub_routes = [r for r in ctx.routes if r["type"] == "ucsf-publication"]
    by_title = {}
    for r in pub_routes:
        by_title.setdefault(clean_text(r["title"]).lower(), []).append(r)

    # journal taxonomy terms = the /publications/<journal> view pages
    terms = OrderedDict()
    for r in ctx.routes:
        if r["type"] == "view" and r["legacy"].startswith("/publications/"):
            slug = r["legacy"].rsplit("/", 1)[1]
            terms[slug] = {"slug": slug, "name": ctx.page_title(ctx.soup(r["legacy"])) or r["title"],
                           "legacy": r["legacy"], "route": r["route"]}

    def term_from_href(href):
        if not href:
            return None
        path = urllib.parse.urlparse(href).path
        if path.startswith("/publications/") and path.rsplit("/", 1)[1] in terms:
            return path.rsplit("/", 1)[1]
        return None

    # ---- 1. the list, in order
    # Page 0 is read from the canonical /publication-list. The site's cached copy of
    # /publication-list?page=0 breaks a tie between two "2026 Jun 01" papers the other way round;
    # the bare URL (and any freshly rendered page 0) has the order a visitor sees.
    def list_rows(soup):
        return soup.select(".view-publications-list .view-content .views-row")

    def list_hrefs(soup):
        return [r.select_one(".views-field-title a")["href"] for r in list_rows(soup)]

    rows = []
    for page in range(N_LIST_PAGES):
        paged = "/publication-list?page=%d" % page
        if page == 0 and BASE + "/publication-list" in ctx.index:
            soup = ctx.soup("/publication-list")
            if BASE + paged in ctx.index:
                alt = list_hrefs(ctx.soup(paged))
                if alt != list_hrefs(soup):
                    warnings.append("crawled %s orders its rows differently from /publication-list (a stale "
                                    "cached copy); the /publication-list order is used" % paged)
        else:
            soup = ctx.soup(paged)
        for row in list_rows(soup):
            a = row.select_one(".views-field-title a")
            jcell = row.select_one(".views-field-field-publication-name a")
            rows.append({
                "href": a["href"],
                "title": node_text(a),
                "authors": node_text(row.select_one(".views-field-field-publication-authorlist .field-content")),
                "tagName": node_text(jcell) if jcell else None,
                "tagHref": jcell["href"] if jcell else None,
                "year": node_text(row.select_one(".views-field-field-publication-year .field-content")),
            })

    # ---- 2. each detail page
    pubs, seen, mismatched, year_vs_date = [], set(), [], []
    for row in rows:
        path = urllib.parse.urlparse(row["href"]).path
        r = by_legacy.get(path)
        if r is None:  # alias that is not in the route map: match by exact title
            cands = by_title.get(clean_text(row["title"]).lower(), [])
            if len(cands) != 1:
                warnings.append("unresolved list link %s (%s)" % (row["href"], row["title"]))
                continue
            r = cands[0]
            warnings.append("list link %s mapped by title to %s" % (row["href"], r["legacy"]))
        if r["legacy"] in seen:
            warnings.append("duplicate list row %s" % r["legacy"])
            continue
        seen.add(r["legacy"])

        soup = ctx.soup(r["legacy"])
        art = soup.select_one("article.node--type-ucsf-publication") or ctx.main_region(soup)
        f = lambda name: art.select_one(FIELD + name)  # noqa: E731
        known = {"name", "title", "year", "id", "pubmedid", "authorlist"}
        for el in art.select(".field"):
            names = [c[len("field--name-field-publication-"):] for c in el.get("class", [])
                     if c.startswith("field--name-field-publication-")]
            if not names or names[0] not in known:
                warnings.append("%s has an unhandled field %s" % (r["legacy"], el.get("class")))

        title = row["title"]
        h1 = ctx.page_title(soup)
        if h1 != title:
            warnings.append("%s list title differs from page title: %r vs %r" % (r["legacy"], title, h1))
        authors = node_text(f("authorlist")) or row["authors"]
        if row["authors"] and authors != row["authors"]:
            warnings.append("%s list authors differ from detail authors" % r["legacy"])
        full = node_text(f("title"))
        year_s = node_text(f("year")) or row["year"]
        year = int(year_s) if year_s and year_s.isdigit() else None
        if row["year"] and year_s != row["year"]:
            warnings.append("%s list year %s differs from detail year %s" % (r["legacy"], row["year"], year_s))
        pmid = node_text(f("pubmedid"))
        pub_id = node_text(f("id"))

        abbrev, date, cit, rest = parse_citation(full or "", authors, title)
        if not abbrev:
            warnings.append("%s: could not parse journal/date from citation tail %r" % (r["legacy"], rest))
        if date and year and not date.startswith(str(year)):
            year_vs_date.append(r["legacy"])

        # journal: trust the taxonomy tag only when it agrees with the citation
        tag = f("name")
        tag_a = tag.select_one("a") if tag else None
        tag_name = node_text(tag_a or tag) if tag else None
        tag_href = tag_a.get("href") if tag_a else None
        if (tag_name or None) != (row["tagName"] or None):
            warnings.append("%s list journal tag %r differs from detail tag %r" % (r["legacy"], row["tagName"], tag_name))
        journal, journal_slug = None, None
        tslug = term_from_href(tag_href)
        if tslug and abbrev_matches(abbrev, terms[tslug]["name"]):
            journal, journal_slug = terms[tslug]["name"], tslug
        else:
            if tag_name:
                mismatched.append((r["legacy"], tag_name, abbrev))
            hits = [s for s, t in terms.items() if abbrev_matches(abbrev, t["name"])]
            if len(hits) == 1:
                journal, journal_slug = terms[hits[0]]["name"], hits[0]
            else:
                journal = abbrev
        if not journal:
            warnings.append("%s: no journal" % r["legacy"])

        links = []
        if pmid:
            links.append({"label": "PubMed", "href": "https://pubmed.ncbi.nlm.nih.gov/%s/" % pmid})
        for a in art.select("a[href]"):  # any other real link in the content (none expected)
            href = a["href"]
            if a.find_parent(class_="field--name-field-publication-name") or href.startswith("/cdn-cgi/"):
                continue
            if re.search(r"(giving|makeagift)\.ucsf\.edu", href):
                continue
            links.append({"label": node_text(a), "href": ctx.map_href(href)})

        extra = OrderedDict()
        if pub_id:
            extra["Publication ID"] = pub_id

        route = r["route"]
        pubs.append(OrderedDict([
            ("slug", route.rstrip("/").rsplit("/", 1)[1]),
            ("route", route),
            ("legacy", r["legacy"]),
            ("title", title),
            ("authors", authors),
            ("journal", journal),
            ("journalSlug", journal_slug),
            ("journalKey", journal_slug or (slugify(journal) if journal else None)),
            ("journalAbbrev", abbrev),
            ("year", year),
            ("date", date),
            ("citation", cit),
            ("fullCitation", full),
            ("pmid", pmid),
            ("pmcid", None),
            ("doi", None),
            ("links", links),
            ("abstract", None),
            ("people", []),
            ("extra", extra),
        ]))

    # ---- 3. checks
    missing = [r["legacy"] for r in pub_routes if r["legacy"] not in seen]
    if missing:
        warnings.append("publication nodes not in the list: %s" % ", ".join(missing))
    dup = [s for s, n in Counter(p["slug"] for p in pubs).items() if n > 1]
    if dup:
        warnings.append("duplicate slugs: %s" % ", ".join(dup))
    junk = re.compile(r"-\?|\w\?\w|\w\? [a-z]")  # a '?' standing in for a lost character (e.g. IFN-?)
    for p in pubs:
        if junk.search(p["title"] + " " + p["authors"]):
            warnings.append("%s: a '?' replaces a lost character in the original's own text, kept as is: %r" % (
                p["legacy"], p["title"]))
    if year_vs_date:
        warnings.append("%d publications have a year field that differs from the year in their citation date "
                        "(e-pub vs issue year); both kept as shown: %s" % (len(year_vs_date), ", ".join(year_vs_date)))
    if mismatched:
        warnings.append("%d journal tags on the original disagree with the node's own citation and were "
                        "replaced by the cited journal: %s" % (
                            len(mismatched), "; ".join("%s tag %r, cited %r" % m for m in mismatched)))

    # ---- 4. journals
    journals = {}
    for slug, t in terms.items():
        journals[slug] = OrderedDict([("slug", slug), ("name", t["name"]), ("count", 0),
                                      ("abbrev", None), ("legacy", t["legacy"]), ("route", t["route"])])
    abbrevs = {}
    for p in pubs:
        key = p["journalKey"]
        if not key:
            continue
        if key not in journals:
            journals[key] = OrderedDict([("slug", key), ("name", p["journal"]), ("count", 0),
                                         ("abbrev", p["journalAbbrev"]), ("legacy", None),
                                         ("route", "/publications?journal=" + key)])
        elif journals[key]["legacy"] is None and journals[key]["name"] != p["journal"]:
            warnings.append("journal slug collision %s: %r vs %r" % (key, journals[key]["name"], p["journal"]))
        journals[key]["count"] += 1
        if p["journalAbbrev"]:
            abbrevs.setdefault(key, Counter())[p["journalAbbrev"]] += 1
    empty = [k for k, j in journals.items() if j["legacy"] and not j["count"]]
    if empty:
        warnings.append("journal terms with no publication once mis-tagged nodes are corrected: %s" % ", ".join(empty))
    for key, c in abbrevs.items():
        journals[key]["abbrev"] = c.most_common(1)[0][0]
        if len(c) > 1:
            warnings.append("journal %s cited under several abbreviations: %s" % (key, dict(c)))
    journal_list = sorted(journals.values(), key=lambda j: j["name"].lower())

    write_json(os.path.join(args.repo, "src", "data", "publications.json"), pubs)
    write_json(os.path.join(args.repo, "src", "data", "journals.json"), journal_list)
    print("publications:", len(pubs), "unique slugs:", len({p["slug"] for p in pubs}))
    print("journals:", len(journal_list), "with view page:", len(terms))
    print("with journalSlug:", sum(1 for p in pubs if p["journalSlug"]),
          "pmid:", sum(1 for p in pubs if p["pmid"]),
          "citation:", sum(1 for p in pubs if p["citation"]),
          "date:", sum(1 for p in pubs if p["date"]))
    for w in warnings:
        print("WARN", w)


if __name__ == "__main__":
    main()
