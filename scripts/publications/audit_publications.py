"""Check every site entry that has a PMID against PubMed and write a DRAFT corrections file for
apply_corrections.py (standard library only; reads src/data, writes only the --out file).

    python3 -I scripts/publications/audit_publications.py -o $STAGE/corrections-draft.json [--data-dir src/data]

It flags:
- remove  PubMed "Preprint" records (redirect to the published version when PubMed's "Update in" link points
          to an entry on the site, else to /publications) and "Published Erratum" records (redirect to the
          corrected article when it is on the site, else to /publications);
- update  entries whose date (ignoring format: "2022 09" = "2022 Sep") or volume(issue):pages no longer
          match PubMed. These are usually papers
          scraped while ahead of print. If PubMed gives no pages, Crossref's article number is used. The
          title is updated only when PubMed's title contains the site's title (a prefix was added after
          publication). Other title differences are listed as notes;
- notes   issue year differs from the site's "year" (the scraped "year" is the e-pub year, so this is
          normal; change "year" by hand only when the owner asks), and titles that differ.

The draft is a starting point. Review every item, delete what should not change, and add hand corrections
(for example "personLists" fixes). Then run apply_corrections.py with --dry-run.
"""
import argparse
import os
import sys
import xml.etree.ElementTree as ET

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import resolve_publications as rp  # noqa: E402
from pubcommon import DATA_DIR, date_key, load_json, norm_title, write_json  # noqa: E402


def pubmed_records(pmids):
    out = {}
    for i in range(0, len(pmids), 100):
        root = ET.fromstring(rp.eutils("efetch.fcgi", db="pubmed", retmode="xml", id=",".join(pmids[i:i + 100])))
        for art in root.findall("PubmedArticle"):
            mc = art.find("MedlineCitation")
            a = mc.find("Article")
            ji = a.find("Journal/JournalIssue")
            pd = ji.find("PubDate")
            date = pd.findtext("MedlineDate") or " ".join(
                x for x in (pd.findtext("Year"), pd.findtext("Season") or pd.findtext("Month"), pd.findtext("Day")) if x)
            ids = {x.get("IdType"): (x.text or "").strip() for x in art.findall("PubmedData/ArticleIdList/ArticleId")}
            refs = {}
            for c in mc.findall("CommentsCorrectionsList/CommentsCorrections"):
                if c.findtext("PMID"):
                    refs.setdefault(c.get("RefType"), []).append(c.findtext("PMID"))
            out[mc.findtext("PMID")] = {
                "title": rp.end_title(rp.text_of(a.find("ArticleTitle"))),
                "date": date,
                "volume": ji.findtext("Volume"), "issue": ji.findtext("Issue"),
                "pages": a.findtext("Pagination/MedlinePgn") or a.findtext("Pagination/StartPage"),
                "doi": ids.get("doi"),
                "ptypes": [p.text for p in a.findall("PublicationTypeList/PublicationType")],
                "refs": refs,
            }
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--data-dir", default=DATA_DIR)
    ap.add_argument("-o", "--out", required=True)
    ap.add_argument("--date", default="", help="date of the audit, recorded in the draft")
    args = ap.parse_args()

    pubs = load_json(os.path.join(args.data_dir, "publications.json"))
    by_pmid = {p["pmid"]: p for p in pubs if p.get("pmid")}
    recs = pubmed_records(list(by_pmid))
    remove, update, notes = [], [], []

    for pmid, p in by_pmid.items():
        r = recs.get(pmid)
        if r is None:
            notes.append("PMID %s (%s) not returned by PubMed" % (pmid, p["slug"]))
            continue
        if "Preprint" in r["ptypes"] or "Published Erratum" in r["ptypes"]:
            preprint = "Preprint" in r["ptypes"]
            target = next((by_pmid[x] for x in r["refs"].get("UpdateIn" if preprint else "ErratumFor", []) if x in by_pmid), None)
            if preprint:
                reason = ("%s preprint; published version PMID %s is on the site" % (p["journalAbbrev"], target["pmid"])
                          if target else "%s preprint with no published version on PubMed" % p["journalAbbrev"])
            else:
                reason = ("published erratum for PMID %s (on the site)" % target["pmid"] if target
                          else "published erratum")
            remove.append({"pmid": pmid, "slug": p["slug"], "title": p["title"], "reason": reason,
                           "replacedBy": target["pmid"] if target else None,
                           "redirectTo": target["route"] if target else "/publications"})
            continue

        pages = r["pages"]
        if not pages and r["doi"] and (r["volume"] or r["issue"]):
            cr = rp.crossref(r["doi"])
            pages = rp.article_number(cr)
        cit = rp.build_citation(r["volume"], r["issue"], pages)
        changes = {}
        if r["date"] and date_key(r["date"]) != date_key(p["date"]):  # "2022 09" and "2022 Sep" are the same date
            changes["date"] = r["date"]
        if cit and cit != p["citation"]:
            changes["citation"] = cit
        if r["title"] != p["title"] and norm_title(r["title"]) != norm_title(p["title"]):
            if (" " + norm_title(p["title"]) + " ") in (" " + norm_title(r["title"]) + " "):
                changes["title"] = r["title"]
            else:
                notes.append("PMID %s title differs (not changed): site %r / PubMed %r" % (pmid, p["title"], r["title"]))
        issue_year = int(r["date"][:4]) if r["date"][:4].isdigit() else None
        if issue_year and p.get("year") and issue_year != p["year"]:
            notes.append("PMID %s issue year %s, site year %s (%s)" % (pmid, issue_year, p["year"], p["slug"][:60]))
        if changes:
            update.append({"pmid": pmid, "slug": p["slug"],
                           "reason": "PubMed now: %s" % ", ".join("%s %r (was %r)" % (k, v, p.get(k)) for k, v in changes.items()),
                           "set": changes})

    draft = {"date": args.date, "remove": remove, "update": update, "personLists": [],
             "syncPersonListJournals": False, "notes": notes}
    write_json(args.out, draft)
    print("%d to remove, %d to update, %d notes -> %s" % (len(remove), len(update), len(notes), args.out))
    for x in remove:
        print("  remove %s %s -> %s (%s)" % (x["pmid"], x["slug"][:60], x["redirectTo"], x["reason"]))
    for x in update:
        print("  update %s %s: %s" % (x["pmid"], x["slug"][:50], x["reason"]))
    for n in notes:
        print("  note", n)


if __name__ == "__main__":
    main()
