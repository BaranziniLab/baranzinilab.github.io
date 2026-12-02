"""Build staged publication entries (the exact shape of src/data/publications.json) from PMIDs and DOIs.

Standard library only. Network: NCBI E-utilities (PubMed, NLM Catalog) and the Crossref REST API.

    python3 -I scripts/publications/resolve_publications.py pmid:40749525 doi:10.1016/j.premed.2025.100010 \
        --source "Google Scholar cross-reference, 2026-12-01" -o STAGING/new-publications.json

    # or one identifier per line in a file (blank lines and "# comments" ignored)
    python3 -I scripts/publications/resolve_publications.py --ids ids.txt --source "..." -o STAGING/new.json

How each identifier is resolved
- pmid:N    PubMed efetch XML: authors as "Surname AB" (collective names kept), NLM journal title, MedlineTA
            abbreviation, PubDate as printed by PubMed ("2024 Apr 16", "2025 Aug"), volume(issue):pages,
            PMID, PMCID, DOI. If PubMed has no page or article number, Crossref's article-number is used.
- doi:X     looked up in PubMed first ([doi] search); if PubMed has it, resolved as a pmid. Otherwise Crossref:
            journal articles get the journal's NLM Catalog title and MedlineTA (found by ISSN) when NLM lists
            the journal; book chapters are cited NLM-style ("In: Book. Publisher; 2024. p. 355-386.").
Fields no source gives stay null. "abstract" is left null like every existing entry.

Inclusion rule guard: PubMed records typed "Preprint" and Crossref "posted-content" are skipped with a
message (see README.md). Pass --allow-preprint only if the site owner changes the rule.

Nothing is written under src/: review the output, then merge it with add_publications.py.
"""
import argparse
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pubcommon import DATA_DIR, MONTH_NAMES, date_key, load_json, norm_doi, slugify, write_json  # noqa: E402

EUTILS = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/"
CROSSREF = "https://api.crossref.org/works/"
TOOL = "baranzini-lab-website"  # NCBI asks for a tool name; no e-mail or other personal data is sent
UA = "baranzini-lab-website/1.0 (publication update script)"
NCBI_GAP = 0.4  # seconds between NCBI calls (NCBI allows 3/s without an API key)
_last_ncbi = [0.0]

ENTRY_KEYS = ["slug", "route", "legacy", "title", "authors", "journal", "journalSlug", "journalKey", "journalAbbrev",
              "year", "date", "citation", "fullCitation", "pmid", "pmcid", "doi", "links", "abstract", "people", "extra"]


# ---------------------------------------------------------------- HTTP
def http_get(url, params=None, ncbi=False):
    if params:
        url += "?" + urllib.parse.urlencode(params)
    if ncbi:
        wait = NCBI_GAP - (time.time() - _last_ncbi[0])
        if wait > 0:
            time.sleep(wait)
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return r.read()
    finally:
        if ncbi:
            _last_ncbi[0] = time.time()


def eutils(endpoint, **params):
    params.update({"tool": TOOL})
    return http_get(EUTILS + endpoint, params, ncbi=True)


def pubmed_search(term):
    d = json.loads(eutils("esearch.fcgi", db="pubmed", retmode="json", retmax="5", term=term))
    return d["esearchresult"].get("idlist", [])


def crossref(doi):
    try:
        return json.loads(http_get(CROSSREF + urllib.parse.quote(doi, safe="/:;()")))["message"]
    except Exception as e:  # noqa: BLE001
        print("WARN Crossref lookup failed for %s: %s" % (doi, e))
        return None


def article_number(cr):
    """Crossref's article number, unless it is really a DOI or a URL (some publishers put those there)."""
    n = ((cr or {}).get("article-number") or "").strip()
    return n if n and "/" not in n and not n.lower().startswith("10.") else None


def nlm_journal_by_issn(issns):
    """(full title, MedlineTA) from the NLM Catalog for the first ISSN it knows, else (None, None)."""
    for issn in issns or []:
        ids = json.loads(eutils("esearch.fcgi", db="nlmcatalog", retmode="json", term="%s[issn]" % issn))
        ids = ids["esearchresult"].get("idlist", [])
        if not ids:
            continue
        r = json.loads(eutils("esummary.fcgi", db="nlmcatalog", retmode="json", id=ids[0]))["result"][ids[0]]
        title = (r.get("titlemainlist") or [{}])[0].get("title") or None
        return (title.rstrip(" .") if title else None), (r.get("medlineta") or None)
    return None, None


# ---------------------------------------------------------------- helpers
def text_of(el):
    return re.sub(r"\s+", " ", "".join(el.itertext())).strip() if el is not None else None


def initials(given):
    """'Gary D.' -> 'GD', 'Chun Jimmie' -> 'CJ', 'Jean-Pierre' -> 'JP'."""
    return "".join(p[0].upper() for p in re.split(r"[\s.\-]+", given or "") if p and p[0].isalpha())


def end_title(t):
    t = re.sub(r"\s+", " ", t or "").strip()
    return t if re.search(r"[.?!]$", t) else t + "."


def build_citation(volume, issue, pages):
    if not volume and not issue:
        return pages or None
    c = (volume or "") + ("(%s)" % issue if issue else "")
    return c + (":" + pages if pages else "")


def journal_fields(full_title, abbrev, journals):
    """(journal, journalSlug, journalKey) following the site's conventions:
    - a journal that has a legacy term on the old site (journals.json "legacy" set) keeps that term's name and slug;
    - a journal the site already lists without a term keeps its listed name (the abbreviation) and key;
    - a new journal uses the NLM full title and slugify(title) as key."""
    def same(a, b):
        return bool(a and b) and a.lower().rstrip(" .") == b.lower().rstrip(" .")
    for j in journals:
        if j.get("legacy") and (same(j["name"], full_title) or (abbrev and same(j.get("abbrev"), abbrev))):
            return j["name"], j["slug"], j["slug"]
    for j in journals:
        if not j.get("legacy") and abbrev and (same(j["name"], abbrev) or same(j.get("abbrev"), abbrev)):
            return j["name"], None, j["slug"]
    name = full_title or abbrev
    key = slugify(name) if name else None
    for j in journals:  # a key collision with a different journal would merge the two in the filter
        if key and j["slug"] == key and not same(j["name"], name):
            print("WARN journal key %s already used by %r; check journalKey of %r" % (key, j["name"], name))
    return name, None, key


def people_for(names, members):
    found, confirm = [], []
    for n in names:
        if n in members["authors"] and members["authors"][n] not in found:
            found.append(members["authors"][n])
        if n in members.get("confirm", {}):
            confirm.append((n, members["confirm"][n]))
    return found, confirm


# ---------------------------------------------------------------- PubMed
def from_pubmed(pmid, ctx):
    root = ET.fromstring(eutils("efetch.fcgi", db="pubmed", retmode="xml", id=pmid))
    art = root.find("PubmedArticle")
    if art is None:
        print("SKIP pmid:%s: not a PubMed journal article record" % pmid)
        return None
    mc = art.find("MedlineCitation")
    a = mc.find("Article")
    ptypes = [p.text for p in a.findall("PublicationTypeList/PublicationType")]
    if "Preprint" in ptypes and not ctx["allow_preprint"]:
        print("SKIP pmid:%s: PubMed marks it as a preprint (excluded by the inclusion rule)" % pmid)
        return None
    if "Published Erratum" in ptypes:
        print("SKIP pmid:%s: a published erratum, not a separate publication" % pmid)
        return None

    title = end_title(text_of(a.find("ArticleTitle")))
    names = []
    for au in a.findall("AuthorList/Author"):
        if au.get("ValidYN") == "N":
            continue
        if au.find("CollectiveName") is not None:
            names.append(text_of(au.find("CollectiveName")))
        elif au.findtext("LastName"):
            n = au.findtext("LastName") + (" " + au.findtext("Initials") if au.findtext("Initials") else "")
            names.append(n + (" " + au.findtext("Suffix") if au.findtext("Suffix") else ""))
    investigators = []
    for inv in mc.findall("InvestigatorList/Investigator"):
        if inv.findtext("LastName"):
            investigators.append(inv.findtext("LastName") + (" " + inv.findtext("Initials") if inv.findtext("Initials") else ""))

    j = a.find("Journal")
    full = (j.findtext("Title") or "").rstrip(" .") or None
    abbrev = mc.findtext("MedlineJournalInfo/MedlineTA") or j.findtext("ISOAbbreviation")
    ji = j.find("JournalIssue")
    pd = ji.find("PubDate")
    if pd.findtext("MedlineDate"):
        date = pd.findtext("MedlineDate")
    else:
        date = " ".join(x for x in (pd.findtext("Year"), pd.findtext("Season") or pd.findtext("Month"), pd.findtext("Day")) if x)
    year = int(re.match(r"\d{4}", date).group(0)) if re.match(r"\d{4}", date) else None
    ids = {i.get("IdType"): (i.text or "").strip() for i in art.findall("PubmedData/ArticleIdList/ArticleId")}
    doi = ids.get("doi") or None  # stored as PubMed gives it; compared case-insensitively by the merge script
    pages = a.findtext("Pagination/MedlinePgn") or a.findtext("Pagination/StartPage")
    if not pages and doi:
        pages = article_number(crossref(doi))
    citation = build_citation(ji.findtext("Volume"), ji.findtext("Issue"), pages)

    journal, jslug, jkey = journal_fields(full, abbrev, ctx["journals"])
    people, confirm = people_for(names + investigators, ctx["members"])
    for n, slug in confirm:
        print("CHECK pmid:%s: %s is an author; add %r to people by hand only if this is a lab paper" % (pmid, n, slug))
    only_inv = [s for s in people if s not in people_for(names, ctx["members"])[0]]
    if only_inv:
        print("NOTE pmid:%s: %s listed only as collaborator/investigator (consortium team), kept in people"
              % (pmid, ", ".join(only_inv)))
    authors = ", ".join(names) or None
    return entry(title, authors, journal, jslug, jkey, abbrev, year, date, citation,
                 "%s. %s %s. %s%s." % (authors, title, abbrev or journal, date, "; " + citation if citation else ""),
                 pmid, ids.get("pmc") or None, doi, people, ctx)


# ---------------------------------------------------------------- Crossref
def from_crossref(doi, ctx):
    m = crossref(doi)
    if not m:
        return None
    kind = m.get("type")
    if (kind == "posted-content" or m.get("subtype") == "preprint") and not ctx["allow_preprint"]:
        print("SKIP doi:%s: Crossref type %s/%s is a preprint (excluded by the inclusion rule)" % (doi, kind, m.get("subtype")))
        return None
    title = end_title((m.get("title") or [""])[0])
    names = []
    for au in m.get("author", []):
        if au.get("family"):
            names.append((au["family"] + " " + initials(au.get("given"))).strip())
        elif au.get("name"):
            names.append(au["name"])
    authors = ", ".join(names) or None
    parts = (m.get("published-print") or m.get("published") or m.get("issued") or {}).get("date-parts", [[None]])[0]
    year = parts[0] if parts else None
    date = " ".join([str(year)] + ([MONTH_NAMES[parts[1] - 1]] if len(parts) > 1 else [])
                    + (["%02d" % parts[2]] if len(parts) > 2 else [])) if year else None
    container = (m.get("container-title") or [None])[0]
    pages = article_number(m) or m.get("page")
    people, confirm = people_for(names, ctx["members"])
    for n, slug in confirm:
        print("CHECK doi:%s: %s is an author; add %r to people by hand only if this is a lab paper" % (doi, n, slug))

    if kind == "book-chapter":
        journal, jslug, jkey = journal_fields(container, None, ctx["journals"])
        citation = "p. %s" % m["page"] if m.get("page") else None
        full = "%s. %s In: %s. %s%s%s." % (
            authors, title, container, (m.get("publisher") + "; ") if m.get("publisher") else "", year,
            ". " + citation if citation else "")
        return entry(title, authors, journal, jslug, jkey, None, year, date, citation, full,
                     None, None, m["DOI"], people, ctx)

    nlm_title, abbrev = nlm_journal_by_issn(m.get("ISSN"))
    journal, jslug, jkey = journal_fields(nlm_title or container, abbrev, ctx["journals"])
    citation = build_citation(m.get("volume"), m.get("issue"), pages)
    full = "%s. %s %s. %s%s." % (authors, title, abbrev or journal, date, "; " + citation if citation else "")
    return entry(title, authors, journal, jslug, jkey, abbrev, year, date, citation, full,
                 None, None, m["DOI"], people, ctx)


# ---------------------------------------------------------------- entry
def entry(title, authors, journal, jslug, jkey, abbrev, year, date, citation, full, pmid, pmcid, doi, people, ctx):
    base = slugify(title)
    slug, n = base, 2
    while slug in ctx["taken"]:
        slug, n = "%s-%d" % (base, n), n + 1
    ctx["taken"].add(slug)
    links = []
    if pmid:
        links.append({"label": "PubMed", "href": "https://pubmed.ncbi.nlm.nih.gov/%s/" % pmid})
    if doi:
        links.append({"label": "doi.org", "href": "https://doi.org/%s" % doi})
    e = {
        "slug": slug, "route": "/publications/" + slug, "legacy": None, "title": title, "authors": authors,
        "journal": journal, "journalSlug": jslug, "journalKey": jkey, "journalAbbrev": abbrev,
        "year": year, "date": date, "citation": citation, "fullCitation": full,
        "pmid": pmid, "pmcid": pmcid, "doi": doi, "links": links, "abstract": None,
        "people": people, "extra": {"Source": ctx["source"]} if ctx["source"] else {},
    }
    return {k: e[k] for k in ENTRY_KEYS}


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("ids", nargs="*", help="pmid:N or doi:10.x/y")
    ap.add_argument("--ids", dest="ids_file", help="file with one identifier per line")
    ap.add_argument("--source", default="", help='value of extra.Source, e.g. "Google Scholar cross-reference, 2026-12-01"')
    ap.add_argument("--data-dir", default=DATA_DIR, help="folder with publications.json, journals.json (read only)")
    ap.add_argument("--members", default=os.path.join(os.path.dirname(os.path.abspath(__file__)), "members.json"))
    ap.add_argument("--allow-preprint", action="store_true")
    ap.add_argument("-o", "--out", required=True)
    args = ap.parse_args()

    ids = list(args.ids)
    if args.ids_file:
        ids += [ln.split("#")[0].strip() for ln in open(args.ids_file, encoding="utf-8")]
    ids = [i for i in ids if i]
    pubs = load_json(os.path.join(args.data_dir, "publications.json"))
    ctx = {
        "journals": load_json(os.path.join(args.data_dir, "journals.json")),
        "members": load_json(args.members),
        "taken": {p["slug"] for p in pubs},
        "source": args.source,
        "allow_preprint": args.allow_preprint,
    }
    out = []
    for ident in ids:
        kind, _, value = ident.partition(":")
        kind, value = kind.lower().strip(), value.strip()
        if kind == "pmid":
            e = from_pubmed(value, ctx)
        elif kind == "doi":
            hits = pubmed_search('"%s"[doi]' % norm_doi(value))
            e = from_pubmed(hits[0], ctx) if len(hits) == 1 else from_crossref(re.sub(r"^(https?://(dx\.)?doi\.org/|doi:\s*)", "", value, flags=re.I), ctx)
        else:
            print("SKIP %r: use pmid:N or doi:10.x/y" % ident)
            continue
        if e:
            print("OK   %-28s %s | %s | %s" % (ident[:28], e["date"], e["journalAbbrev"] or e["journal"], e["title"][:80]))
            out.append(e)
    out.sort(key=lambda e: date_key(e["date"], e["year"]), reverse=True)
    write_json(args.out, out)
    print("wrote %d entries to %s" % (len(out), args.out))


if __name__ == "__main__":
    main()
