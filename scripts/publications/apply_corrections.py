"""Apply a reviewed corrections file to the site data (standard library only).

    python3 -I scripts/publications/apply_corrections.py CORRECTIONS.json --dry-run         # report only
    python3 -I scripts/publications/apply_corrections.py CORRECTIONS.json                   # write src/data
    python3 -I scripts/publications/apply_corrections.py CORRECTIONS.json --data-dir DIR    # work on copies

Touches publications.json, journals.json, people.json and legacy-redirects.json. Running a file a second
time changes nothing. The corrections file (audit_publications.py writes a draft) looks like this:

{
  "date": "2026-12-01",
  "remove": [                       # works that are not publications under the inclusion rule
    {"pmid": "37205595", "slug": "...", "reason": "...",
     "replacedBy": "38641750",      # optional: the published version / corrected article on the site
     "redirectTo": "/publications/an-autoantibody-signature-predictive-for-multiple-sclerosis"}
  ],
  "update": [                       # field corrections; fullCitation is rebuilt unless it is set explicitly
    {"pmid": "37955284", "slug": "...", "reason": "...", "set": {"date": "2024 Jan", "citation": "11(1):169-184", "year": 2024}}
  ],
  "personLists": [                  # fixes to one item of a person's publicationList
    {"person": "braian-peetoom-md", "pmid": "39288310", "set": {"journal": "Bioinformatics"}, "reason": "..."}
  ],
  "syncPersonListJournals": false   # true: every linked list item whose journal is set but differs from the
}                                   # record's journal gets the record's journal (the old profile's is often wrong)

Removing an entry:
- deletes it from publications.json;
- lowers its journal's count in journals.json, and drops a journal with no term on the old site once its
  count is 0;
- deletes it from every person's "publications" and "publicationList";
- adds a redirect from its route (and legacy path) to the "replacedBy" entry's current route, else to
  "redirectTo";
- re-points redirects that led to the removed route.
Removals always leave a redirect.

Updating an entry:
- rewrites fullCitation in the site's pattern ("Authors. Title. Abbrev. Date; citation.");
- also renames the item in person lists when the title changes;
- moves the entry to its new year group, ordered by date, when "year" changes.
"""
import argparse
import glob
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pubcommon import (DATA_DIR, check_data, full_citation, insert_index, load_json,  # noqa: E402
                       pmid_from_href, write_json)

CITATION_FIELDS = ("authors", "title", "journal", "journalAbbrev", "date", "citation")
FROZEN = ("slug", "route", "legacy")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("corrections")
    ap.add_argument("--data-dir", default=DATA_DIR)
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()

    names = ("publications", "journals", "people", "legacy-redirects")
    paths = {n: os.path.join(args.data_dir, n + ".json") for n in names}
    pubs = load_json(paths["publications"])
    journals = load_json(paths["journals"])
    people = load_json(paths["people"])
    redirects = load_json(paths["legacy-redirects"])
    corr = load_json(args.corrections)
    changed, log, notes = set(), [], []

    def find(pmid=None, slug=None):
        for p in pubs:
            if (pmid and p.get("pmid") == pmid) or (not pmid and slug and p["slug"] == slug):
                if pmid and slug and p["slug"] != slug:
                    notes.append("PMID %s is %s on the site, not %s" % (pmid, p["slug"], slug))
                return p
        return None

    # ---- remove
    removed = []
    for item in corr.get("remove", []):
        p = find(item.get("pmid"), item.get("slug"))
        if p is None:
            log.append("remove %s: not on the site (already removed)" % (item.get("pmid") or item.get("slug")))
            continue
        pubs.remove(p)
        removed.append((item, p))
        changed.add("publications")
        j = next((j for j in journals if j["slug"] == p.get("journalKey")), None)
        if j:
            j["count"] -= 1
            changed.add("journals")
            if j["count"] <= 0 and not j.get("legacy"):
                journals.remove(j)
                log.append("journal %s removed (no publications left)" % j["slug"])
            else:
                log.append("journal %s count %d -> %d" % (j["slug"], j["count"] + 1, j["count"]))
        for person in people:
            before = (list(person.get("publications") or []), len(person.get("publicationList") or []))
            person["publications"] = [s for s in person.get("publications") or [] if s != p["slug"]]
            person["publicationList"] = [it for it in person.get("publicationList") or []
                                         if it.get("slug") != p["slug"] and not (p.get("pmid") and pmid_from_href(it.get("href")) == p["pmid"] and not it.get("slug"))]
            if before != (person["publications"], len(person["publicationList"])):
                changed.add("people")
                log.append("%s: removed %s from the publication lists" % (person["slug"], p["slug"]))
        log.append("removed PMID %s %s (%s)" % (p.get("pmid"), p["slug"], item.get("reason", "")))

    # redirects for removals, resolved once every removal is done
    routes = {p["route"] for p in pubs}
    for item, p in removed:
        target = None
        if item.get("replacedBy"):
            t = find(item["replacedBy"])
            target = t["route"] if t else None
            if not t:
                notes.append("replacedBy PMID %s is not on the site; using redirectTo" % item["replacedBy"])
        target = target or item.get("redirectTo") or "/publications"
        if target.startswith("/publications/") and target not in routes:
            notes.append("redirect target %s for %s is not a live publication; using /publications" % (target, p["slug"]))
            target = "/publications"
        for src in {p["route"], p.get("legacy")} - {None}:
            if redirects.get(src) != target:
                redirects[src] = target
                changed.add("legacy-redirects")
                log.append("redirect %s -> %s" % (src, target))
        for k, v in list(redirects.items()):
            if v in (p["route"], p.get("legacy")) and k not in (p["route"], p.get("legacy")):
                redirects[k] = target
                changed.add("legacy-redirects")
                log.append("redirect %s re-pointed %s -> %s" % (k, v, target))
        for f in glob.glob(os.path.join(args.data_dir, "*.json")):
            if os.path.basename(f)[:-5] in names:
                continue
            if p["route"] in open(f, encoding="utf-8").read():
                notes.append("%s still links to %s (the redirect covers it)" % (os.path.basename(f), p["route"]))

    # ---- update
    for item in corr.get("update", []):
        p = find(item.get("pmid"), item.get("slug"))
        if p is None:
            notes.append("update %s: not on the site" % (item.get("pmid") or item.get("slug")))
            continue
        sets = item.get("set", {})
        bad = [k for k in sets if k in FROZEN or k not in p]
        if bad:
            notes.append("update %s: fields %s cannot be set (frozen or unknown); item skipped" % (p["slug"], bad))
            continue
        diff = {k: v for k, v in sets.items() if p[k] != v}
        if not diff:
            log.append("update %s: already up to date" % p["slug"])
            continue
        pattern_ok = p.get("fullCitation") == full_citation(p)
        old_title, old_year = p["title"], p.get("year")
        for k, v in diff.items():
            log.append("update %s: %s %r -> %r" % (p["slug"][:60], k, p[k], v))
            p[k] = v
        if "fullCitation" not in sets and any(k in diff for k in CITATION_FIELDS):
            if pattern_ok:
                p["fullCitation"] = full_citation(p)
            else:
                notes.append("%s: fullCitation does not follow the usual pattern; left unchanged" % p["slug"])
        changed.add("publications")
        if p["title"] != old_title:
            for person in people:
                for it in person.get("publicationList") or []:
                    if it.get("slug") == p["slug"] and it.get("title") != p["title"]:
                        it["title"] = p["title"]
                        changed.add("people")
                        log.append("%s: list item title updated for %s" % (person["slug"], p["slug"]))
        if p.get("year") != old_year:
            pubs.remove(p)
            i = insert_index(pubs, p)
            pubs.insert(i, p)
            log.append("moved %s to position %d (year %s -> %s; after %s, before %s)" % (
                p["slug"][:50], i, old_year, p["year"], pubs[i - 1]["slug"][:40] if i else "-- top --",
                pubs[i + 1]["slug"][:40] if i + 1 < len(pubs) else "-- end --"))

    # ---- person lists
    by_slug = {p["slug"]: p for p in pubs}
    for item in corr.get("personLists", []):
        person = next((x for x in people if x["slug"] == item.get("person")), None)
        if person is None:
            notes.append("personLists: unknown person %r" % item.get("person"))
            continue
        target = by_slug.get(item.get("slug")) or find(item.get("pmid"))
        hits = [it for it in person.get("publicationList") or []
                if (target and it.get("slug") == target["slug"]) or (item.get("pmid") and pmid_from_href(it.get("href")) == item["pmid"])]
        if not hits:
            notes.append("personLists: %s has no list item for %s" % (person["slug"], item.get("pmid") or item.get("slug")))
        for it in hits:
            for k, v in item.get("set", {}).items():
                if it.get(k) != v:
                    log.append("%s: list item %s %s %r -> %r" % (person["slug"], it.get("slug") or it.get("href"), k, it.get(k), v))
                    it[k] = v
                    changed.add("people")
    if corr.get("syncPersonListJournals"):
        n = 0
        for person in people:
            for it in person.get("publicationList") or []:
                rec = by_slug.get(it.get("slug"))
                if rec and it.get("journal") is not None and it["journal"] != rec["journal"]:
                    it["journal"] = rec["journal"]
                    n += 1
        if n:
            changed.add("people")
            log.append("syncPersonListJournals: %d list items given their record's journal" % n)

    # ---- report
    print("%s %s" % ("DRY RUN" if args.dry_run else "APPLY", args.corrections))
    for line in log:
        print("  " + line)
    for n in notes:
        print("  NOTE", n)
    for c in check_data(pubs, journals, people, redirects):
        print("  CHECK", c)
    print("  totals: %d publications, %d journals, %d redirects" % (len(pubs), len(journals), len(redirects)))
    if args.dry_run:
        print("dry run: nothing written")
        return
    data = {"publications": pubs, "journals": journals, "people": people, "legacy-redirects": redirects}
    for n in names:
        if n in changed:
            write_json(paths[n], data[n])
            print("wrote", paths[n])
    if not changed:
        print("nothing to write")


if __name__ == "__main__":
    main()
