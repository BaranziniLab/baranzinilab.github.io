"""Compare rows copied from Google Scholar with src/data/publications.json (offline; standard library only).

Input: a text file with one Scholar row per line, "year | title | venue" (copy the rows from the profile
sorted by date; see README.md). Each row is classified by the inclusion rule and matched against the site.

    python3 -I scripts/publications/check_scholar.py ROWS.txt [--data-dir src/data]

Row types (heuristics; always confirm by looking the work up):
    article    journal article, review, commentary, letter, award lecture, book chapter  -> include
    preprint   arXiv, bioRxiv, medRxiv, Research Square, SSRN                           -> exclude
    abstract   meeting / congress / supplement abstracts                                -> exclude
    patent     patents and patent applications                                          -> exclude
    workshop   workshop or assembly abstracts (COSPAR, HRP IWS)                         -> exclude
    unknown    no venue on Scholar: include only if a journal or book version is found

Match status against the site:
    present    same normalised title as a site entry
    variant    a site title that contains / is contained in this title, or shares >= 80% of its words
    missing    nothing similar on the site
"""
import argparse
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pubcommon import DATA_DIR, load_json, norm_title, title_contains, title_similarity  # noqa: E402

PREPRINT = re.compile(r"arxiv|biorxiv|medrxiv|research square|researchsquare|ssrn|preprint|doi\.\s*org/10\.21203", re.I)
PATENT = re.compile(r"\bpatent\b", re.I)
WORKSHOP = re.compile(r"workshop|cospar|assembly|\bHRP IWS\b", re.I)
ABSTRACT_VENUE = re.compile(r"suppl|supplement|\(\d+S\)", re.I)  # "104 (7_Supplement_1)", "31 (2_ SUPPL)", "54 (3S)"
ABSTRACT_VENUE_CASED = re.compile(r"^MULTIPLE SCLEROSIS JOURNAL\b")  # Scholar's upper-case MSJ = ECTRIMS/ACTRIMS abstracts
ABSTRACT_TITLE = re.compile(r"^(P?\d+|[A-Z]{1,3}\d+(\.\d+)?):\s|\((S|P)\d+[-.]?\d*\.?\d*\)\s*$")


def classify(title, venue):
    v = venue.strip(" ,")
    if not v or re.fullmatch(r"\d{4}", v):
        return "unknown"
    if PATENT.search(v):
        return "patent"
    if PREPRINT.search(v):
        return "preprint"
    if WORKSHOP.search(v):
        return "workshop"
    if ABSTRACT_TITLE.search(title) or ABSTRACT_VENUE_CASED.search(v) or ABSTRACT_VENUE.search(v):
        return "abstract"
    return "article"


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("rows")
    ap.add_argument("--data-dir", default=DATA_DIR)
    args = ap.parse_args()

    pubs = load_json(os.path.join(args.data_dir, "publications.json"))
    by_norm = {}
    for p in pubs:
        by_norm.setdefault(norm_title(p["title"]), []).append(p)

    todo = []
    for line in open(args.rows, encoding="utf-8"):
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        parts = [x.strip() for x in line.split("|")]
        if len(parts) < 3:
            print("SKIP unparsable line:", line)
            continue
        year, title, venue = parts[0], parts[1], " | ".join(parts[2:])
        kind = classify(title, venue)
        hit = by_norm.get(norm_title(title))
        status, match = "missing", None
        if hit:
            status, match = "present", hit[0]
            if len(hit) > 1:  # e.g. two letters with the same title
                print("         note: %d site entries share this title: %s" % (
                    len(hit), ", ".join("PMID %s (%s)" % (p["pmid"], p["date"]) for p in hit)))
        else:
            best = max(pubs, key=lambda p: title_similarity(title, p["title"]))
            if title_contains(title, best["title"]) or title_similarity(title, best["title"]) >= 0.8:
                status, match = "variant", best
            else:
                for p in pubs:
                    if title_contains(title, p["title"]):
                        status, match = "variant", p
                        break
        where = ""
        if match:
            where = "  -> site: %s (PMID %s, %s, %s)" % (match["slug"], match["pmid"], match["journalAbbrev"] or match["journal"], match["date"])
        flag = ""
        if kind in ("article", "unknown") and status != "present":
            flag = "  <== look up and stage" if status == "missing" else "  <== check: same work?"
        elif kind not in ("article", "unknown") and status != "missing":
            flag = "  <== on site but excluded by the inclusion rule (report)"
        print("%-8s %-8s %s | %s | %s%s%s" % (kind, status, year, title[:90], venue[:60], where, flag))
        if flag:
            todo.append((kind, status, title))

    print("\n%d rows need attention." % len(todo))


if __name__ == "__main__":
    main()
