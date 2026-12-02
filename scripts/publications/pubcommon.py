"""Helpers shared by the publication-update scripts in this folder (standard library only).

The scripts put this folder on sys.path themselves, so they also work under `python3 -I`.
"""
import html as htmllib
import json
import os
import re
import unicodedata

REPO = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DATA_DIR = os.path.join(REPO, "src", "data")

MONTHS = {m: i for i, m in enumerate(
    ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"], 1)}
MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]


_STYLE = {}  # path -> (indent, trailing newline) of the file as it was read


def load_json(path):
    with open(path, encoding="utf-8") as f:
        raw = f.read()
    m = re.search(r"\n( +)\S", raw)
    _STYLE[os.path.abspath(path)] = (len(m.group(1)) if m else 2, raw.endswith("\n"))
    return json.loads(raw)


def write_json(path, data):
    """Write UTF-8 JSON in the layout the file had when it was read: 2-space indent and a trailing newline for
    the files scripts/extract/common.py writes, 1-space indent and no newline for legacy-redirects.json."""
    indent, newline = _STYLE.get(os.path.abspath(path), (2, True))
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=indent, ensure_ascii=False)
        if newline:
            f.write("\n")


def slugify(s, maxw=12):
    """Identical to scripts/extract/common.slugify: ASCII-folded, lower-case, hyphenated, at most 12 words."""
    s = unicodedata.normalize("NFKD", htmllib.unescape(s)).encode("ascii", "ignore").decode()
    s = re.sub(r"[^a-zA-Z0-9]+", "-", s.lower()).strip("-")
    return "-".join(s.split("-")[:maxw])


def norm_title(s):
    """Title key for duplicate checks: punctuation (any script: em dashes, curly quotes, U+2010 hyphens) turned
    into spaces first, then accents folded away; lower case, single spaces."""
    s = re.sub(r"[\W_]+", " ", htmllib.unescape(s or ""))
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", " ", s.lower()).strip()


def norm_doi(s):
    if not s:
        return None
    s = s.strip().lower()
    s = re.sub(r"^(https?://(dx\.)?doi\.org/|doi:\s*)", "", s)
    return s or None


def pmid_from_href(href):
    m = re.search(r"(?:pubmed(?:\.ncbi\.nlm\.nih\.gov)?/|/pubmed/)(\d+)", href or "")
    return m.group(1) if m else None


def doi_from_href(href):
    m = re.search(r"doi\.org/(10\.\S+)", href or "")
    return norm_doi(m.group(1)) if m else None


def date_key(date, year=None):
    """Sortable (year, month, day) from the site's date strings: "2026 Oct 26", "2022 09 15", "2026 Jun 01",
    "2018 Nov-Dec", "2026 Nov", "2026". Missing parts are 0, so "2025 Aug" sorts after "2025 Jul 31"
    and before "2025 Aug 20"."""
    parts = (date or "").replace("-", " ").split()
    y = int(parts[0]) if parts and parts[0].isdigit() else (int(year) if year else 0)
    m = d = 0
    if len(parts) > 1:
        p = parts[1].lower()[:3]
        m = MONTHS.get(p, int(p) if p.isdigit() else 0)
    if len(parts) > 2 and parts[2].isdigit():
        d = int(parts[2])
    return (y, m, d)


def tokens(s):
    return set(norm_title(s).split())


def title_similarity(a, b):
    """Jaccard similarity of the two titles' word sets."""
    ta, tb = tokens(a), tokens(b)
    return len(ta & tb) / len(ta | tb) if ta and tb else 0.0


def title_contains(a, b, min_words=6):
    """True when one normalised title is a run of words inside the other (e.g. a title with a prefix such as
    "The Barancik award lecture: ..." or "Commentary: ...") and the shorter one has at least min_words words."""
    na, nb = norm_title(a), norm_title(b)
    short, long_ = (na, nb) if len(na) <= len(nb) else (nb, na)
    return len(short.split()) >= min_words and (" " + short + " ") in (" " + long_ + " ")


# ---------------------------------------------------------------- ordering and citations
def sort_key(p):
    """Order of the site's list: "year" first (the /publications page groups consecutive entries by year),
    then the date."""
    return (p.get("year") or 0,) + date_key(p.get("date"), p.get("year"))


def insert_index(pubs, new):
    """Index that keeps "year" groups contiguous and puts `new` before the first older-dated entry of its year.
    Existing entries are never reordered."""
    y, k = new.get("year") or 0, sort_key(new)
    for i, p in enumerate(pubs):
        py = p.get("year") or 0
        if py < y or (py == y and sort_key(p) < k):
            return i
    return len(pubs)


def full_citation(p):
    """The scraped entries' fullCitation pattern: "Authors. Title. Abbrev. Date; citation." (all 207 follow it)."""
    return "%s. %s %s. %s%s." % (p["authors"], p["title"], p["journalAbbrev"] or p["journal"], p["date"],
                                 "; " + p["citation"] if p.get("citation") else "")


def check_data(pubs, journals, people, redirects=None):
    """Consistency problems in merged data, as printable strings."""
    from collections import Counter
    out = []
    counts = Counter(p["journalKey"] for p in pubs if p.get("journalKey"))
    keys = {j["slug"] for j in journals}
    for j in journals:
        if j["count"] != counts.get(j["slug"], 0):
            out.append("journal %s count %d but %d publications use it" % (j["slug"], j["count"], counts.get(j["slug"], 0)))
    out += ["journalKey %s has no journals.json entry" % k for k in counts if k not in keys]
    out += ["duplicate slug %s" % s for s, c in Counter(p["slug"] for p in pubs).items() if c > 1]
    years = [p.get("year") or 0 for p in pubs]
    if any(b > a for a, b in zip(years, years[1:])):
        out.append("year groups are not contiguous / newest first")
    slugs = {p["slug"] for p in pubs}
    for person in people:
        for s in person.get("publications") or []:
            if s not in slugs:
                out.append("%s: publications lists unknown slug %s" % (person["slug"], s))
        for it in person.get("publicationList") or []:
            if it.get("slug") and it["slug"] not in slugs:
                out.append("%s: publicationList item points to unknown slug %s" % (person["slug"], it["slug"]))
    if redirects is not None:
        routes = {p["route"] for p in pubs}
        for k, v in redirects.items():
            if v.startswith("/publications/") and v not in routes and v not in redirects:
                out.append("redirect %s -> %s points to no publication" % (k, v))
            if k in routes:
                out.append("redirect source %s is also a live publication route (the redirect wins)" % k)
    return out
