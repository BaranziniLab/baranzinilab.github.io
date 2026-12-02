"""Merge staged publication entries into the site data (standard library only).

    python3 -I scripts/publications/add_publications.py STAGED.json --dry-run      # report only, writes nothing
    python3 -I scripts/publications/add_publications.py STAGED.json                # merge into src/data
    python3 -I scripts/publications/add_publications.py STAGED.json --data-dir DIR # work on copies instead

STAGED.json is a list of entries in exactly the shape of src/data/publications.json (resolve_publications.py
writes one). The script:

1. checks every staged entry has the same keys, in the same order, as the existing entries;
2. drops duplicates, matching each staged entry against the site and against the other staged entries by
   PMID, then DOI (case-insensitive), then normalised title. A title that contains, or is contained in, an
   existing title (6+ words, e.g. "The Barancik award lecture: X" vs "X") counts as a probable duplicate and
   is skipped unless --allow-similar is given;
3. makes each slug unique (adds -2, -3, ...) and sets route = /publications/<slug>;
4. inserts each new entry newest first without reordering existing entries: inside its "year" group (the
   /publications page groups consecutive entries by "year"), before the first entry with an older date;
5. updates journals.json: +1 count per entry, fills a missing abbreviation, adds new journals
   (legacy null, route /publications?journal=<key>) and keeps the list sorted by name;
6. updates people.json. The PI (--pi, default sergio-baranzini-phd) gets every new entry. Another member
   listed in an entry's "people" gets it only if that member already shows a publication list. In each
   person's "publicationList" ({slug, title, href, journal, authors}) an existing item for the same work
   (PMID or DOI in its href, or the same title) gets its missing slug filled in; otherwise a new item is
   inserted by date. "publications" (slug list) is kept in step with "publicationList".
   A linked item also gets the record's title, journal and authors, as every other linked item has;
7. prints a summary and a consistency check (journal counts, unique slugs, contiguous year groups,
   person lists pointing at existing entries).
"""
import argparse
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pubcommon import (DATA_DIR, check_data, doi_from_href, insert_index, load_json, norm_doi,  # noqa: E402
                       norm_title, pmid_from_href, sort_key, title_contains, write_json)


def describe(pubs, i):
    def short(p):
        return "%s (%s)" % (p["slug"][:50], p.get("date") or p.get("year"))
    before = short(pubs[i - 1]) if i > 0 else "-- top --"
    after = short(pubs[i + 1]) if i + 1 < len(pubs) else "-- end --"
    return "after %s / before %s" % (before, after)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("staged")
    ap.add_argument("--data-dir", default=DATA_DIR, help="folder holding publications.json, journals.json, people.json")
    ap.add_argument("--dry-run", action="store_true", help="print what would change; write nothing")
    ap.add_argument("--pi", default="sergio-baranzini-phd", help="person who gets every new entry")
    ap.add_argument("--allow-similar", action="store_true", help="add entries whose title only resembles an existing one")
    args = ap.parse_args()

    paths = {n: os.path.join(args.data_dir, n + ".json") for n in ("publications", "journals", "people")}
    pubs = load_json(paths["publications"])
    journals = load_json(paths["journals"])
    people = load_json(paths["people"])
    staged = load_json(args.staged)
    keys = list(pubs[0].keys())
    errors, skipped, notes = [], [], []

    # ---- 1. shape
    for n, e in enumerate(staged):
        if list(e.keys()) != keys:
            errors.append("staged #%d (%s): keys %s differ from the site's %s" % (n, e.get("title", "?")[:50], list(e.keys()), keys))
        for f in ("slug", "title", "year", "date", "journal", "journalKey"):
            if not e.get(f):
                errors.append("staged #%d (%s): %s is empty" % (n, e.get("title", "?")[:50], f))
        if e.get("journalSlug") and not any(j["slug"] == e["journalSlug"] and j.get("legacy") for j in journals):
            errors.append("staged #%d: journalSlug %r is not a legacy journal term in journals.json" % (n, e["journalSlug"]))
    if errors:
        for m in errors:
            print("ERROR", m)
        sys.exit(1)

    # ---- 2. duplicates
    by_pmid = {p["pmid"]: p for p in pubs if p.get("pmid")}
    by_doi = {norm_doi(p["doi"]): p for p in pubs if p.get("doi")}
    by_title = {norm_title(p["title"]): p for p in pubs}
    accepted = []
    for e in staged:
        hit, why = None, None
        if e.get("pmid") and e["pmid"] in by_pmid:
            hit, why = by_pmid[e["pmid"]], "same PMID %s" % e["pmid"]
        elif e.get("doi") and norm_doi(e["doi"]) in by_doi:
            hit, why = by_doi[norm_doi(e["doi"])], "same DOI %s" % e["doi"]
        elif norm_title(e["title"]) in by_title:
            hit, why = by_title[norm_title(e["title"])], "same title"
        else:
            similar = [p for p in pubs if title_contains(e["title"], p["title"])]
            if similar and not args.allow_similar:
                hit, why = similar[0], "title contains/is contained in an existing title (probable duplicate; --allow-similar to add)"
        if hit:
            skipped.append("%s -- %s as %s" % (e["title"][:80], why, hit["slug"]))
            continue
        accepted.append(e)
        # later staged entries are also checked against this one
        if e.get("pmid"):
            by_pmid[e["pmid"]] = e
        if e.get("doi"):
            by_doi[norm_doi(e["doi"])] = e
        by_title[norm_title(e["title"])] = e

    # ---- 3. unique slugs
    taken = {p["slug"] for p in pubs}
    for e in accepted:
        base, n = e["slug"], 2
        while e["slug"] in taken:
            e["slug"], n = "%s-%d" % (base, n), n + 1
        if e["slug"] != base:
            notes.append("slug %s already used; renamed %s" % (base, e["slug"]))
        e["route"] = "/publications/" + e["slug"]
        taken.add(e["slug"])

    # ---- 4. insert newest first
    added = []
    for e in sorted(accepted, key=sort_key, reverse=True):
        i = insert_index(pubs, e)
        pubs.insert(i, e)
        added.append(e)
    positions = {e["slug"]: pubs.index(e) for e in added}

    # ---- 5. journals
    jmap = {j["slug"]: j for j in journals}
    jchanges = []
    for e in added:
        j = jmap.get(e["journalKey"])
        if j is None:
            j = {"slug": e["journalKey"], "name": e["journal"], "count": 0, "abbrev": e["journalAbbrev"],
                 "legacy": None, "route": "/publications?journal=" + e["journalKey"]}
            j = {k: j[k] for k in journals[0].keys()}
            journals.append(j)
            jmap[j["slug"]] = j
            jchanges.append("new journal %s (%r)" % (j["slug"], j["name"]))
        elif j["name"] != e["journal"]:
            notes.append("%s: journal %r differs from journals.json name %r for key %s" % (e["slug"], e["journal"], j["name"], j["slug"]))
        j["count"] += 1
        if not j.get("abbrev") and e.get("journalAbbrev"):
            j["abbrev"] = e["journalAbbrev"]
            jchanges.append("%s: abbrev set to %r" % (j["slug"], j["abbrev"]))
        jchanges.append("%s: count %d -> %d" % (j["slug"], j["count"] - 1, j["count"]))
    journals.sort(key=lambda j: j["name"].lower())

    # ---- 6. people
    pub_by_slug = {p["slug"]: p for p in pubs}
    person_by_slug = {p["slug"]: p for p in people}
    pchanges = []
    for e in added:
        for s in e.get("people") or []:
            if s not in person_by_slug:
                notes.append("%s: people slug %r is not in people.json" % (e["slug"], s))
    if args.pi not in person_by_slug:
        notes.append("PI %r is not in people.json; no person lists updated for the PI" % args.pi)

    def list_key(item):
        rec = pub_by_slug.get(item.get("slug"))
        return sort_key(rec) if rec else None

    for person in people:
        targets = [e for e in added if person["slug"] == args.pi or person["slug"] in (e.get("people") or [])]
        if not targets:
            continue
        plist = person.get("publicationList") or []
        slugs = person.get("publications") or []
        if person["slug"] != args.pi and not plist and not slugs:
            notes.append("%s is an author of %d new entr%s but has no publication list on the site; left as is" % (
                person["slug"], len(targets), "y" if len(targets) == 1 else "ies"))
            continue
        in_step = slugs == [it["slug"] for it in plist if it.get("slug")]
        for e in sorted(targets, key=sort_key, reverse=True):
            match = None
            for it in plist:
                if (e.get("pmid") and pmid_from_href(it.get("href")) == e["pmid"]) or \
                   (e.get("doi") and doi_from_href(it.get("href")) == norm_doi(e["doi"])) or \
                   norm_title(it.get("title")) == norm_title(e["title"]):
                    match = it
                    break
            if match is not None:
                if not match.get("slug"):
                    # an item from the old profile that had no page: link it, and give it the record's title,
                    # journal and authors like every other linked item (the profile's journal is often wrong)
                    match["slug"] = e["slug"]
                    for f in ("title", "journal", "authors"):
                        if f in match:
                            match[f] = e[f]
                    pchanges.append("%s: linked existing list item #%d to %s" % (person["slug"], plist.index(match), e["slug"]))
                elif match["slug"] != e["slug"]:
                    notes.append("%s: list item for %s already points to %s" % (person["slug"], e["title"][:50], match["slug"]))
            else:
                item = {"slug": e["slug"], "title": e["title"],
                        "href": ("https://pubmed.ncbi.nlm.nih.gov/%s/" % e["pmid"]) if e.get("pmid")
                        else ("https://doi.org/%s" % e["doi"] if e.get("doi") else e["route"]),
                        "journal": e["journal"], "authors": e["authors"]}
                if plist:
                    item = {k: item.get(k) for k in plist[0].keys()}
                k = sort_key(e)
                at = next((i for i, it in enumerate(plist) if list_key(it) is not None and list_key(it) < k), len(plist))
                plist.insert(at, item)
                pchanges.append("%s: inserted %s at list position %d" % (person["slug"], e["slug"], at))
            if not in_step and e["slug"] not in slugs:
                k = sort_key(e)
                at = next((i for i, s in enumerate(slugs) if s in pub_by_slug and sort_key(pub_by_slug[s]) < k), len(slugs))
                slugs.insert(at, e["slug"])
        if in_step:
            slugs = [it["slug"] for it in plist if it.get("slug")]
        person["publicationList"] = plist
        person["publications"] = slugs

    # ---- 7. report
    print("%s: %d staged, %d added, %d skipped" % ("DRY RUN" if args.dry_run else "MERGE", len(staged), len(added), len(skipped)))
    for e in sorted(added, key=lambda x: positions[x["slug"]]):
        i = pubs.index(e)
        print("  + [%d] %s | %s | %s | PMID %s | DOI %s" % (i, e["date"], e["journalAbbrev"] or e["journal"], e["title"][:70], e["pmid"], e["doi"]))
        print("        %s" % describe(pubs, i))
    for s in skipped:
        print("  - skipped:", s)
    for c in jchanges:
        print("  journals:", c)
    for c in pchanges:
        print("  people:", c)
    for n in notes:
        print("  NOTE", n)

    for c in check_data(pubs, journals, people):
        print("  CHECK", c)
    print("  totals: %d publications, %d journals" % (len(pubs), len(journals)))

    if args.dry_run:
        print("dry run: nothing written")
        return
    if added or pchanges:
        write_json(paths["publications"], pubs)
        write_json(paths["journals"], journals)
        write_json(paths["people"], people)
        print("wrote", ", ".join(paths.values()))
    else:
        print("nothing to write")


if __name__ == "__main__":
    main()
