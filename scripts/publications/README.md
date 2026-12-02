# Updating the publication list

The site's publication list is `src/data/publications.json`, newest first. It was scraped from the old site
(`scripts/extract/publications.py`), and new work is added with the scripts in this folder. The reference is
Sergio Baranzini's Google Scholar profile, sorted by date:
<https://scholar.google.com/citations?hl=en&user=x6KRAE4AAAAJ&view_op=list_works&sortby=pubdate>

All scripts use only the Python standard library (Python 3.8 or later), so run them with `python3 -I`.

| File | What it does | Network |
| --- | --- | --- |
| `check_scholar.py` | Sorts rows copied from Scholar by the inclusion rule and matches them against the site | none |
| `resolve_publications.py` | Turns PMIDs and DOIs into staged entries in the site's exact shape | PubMed, NLM Catalog, Crossref |
| `add_publications.py` | Merges staged entries into `publications.json`, `journals.json` and `people.json` | none |
| `audit_publications.py` | Checks every site PMID against PubMed and drafts a corrections file (preprints, errata, stale citations) | PubMed, Crossref |
| `apply_corrections.py` | Applies a reviewed corrections file: removals with redirects, field updates, person-list fixes | none |
| `members.json` | PubMed author names of current lab members, mapped to `people.json` slugs | |
| `pubcommon.py` | Shared helpers (slugify, title normalisation, date ordering, citation pattern, checks) | |

`add_publications.py` and `apply_corrections.py` take `--dry-run` (report only) and `--data-dir DIR` (work on
copies). Both can be run twice safely: the second run changes nothing.

## Inclusion rule

Set by the site owner on 2026-12-01. **The list holds only actual published, peer-reviewed work.**

- **Include:** journal articles, reviews, commentaries, editorials, letters and award lectures published in a
  journal, and book chapters.
- **Exclude:**
  - all preprints (arXiv, bioRxiv, medRxiv, Research Square, SSRN), even when no published version exists yet;
  - unpublished documents;
  - meeting, congress and supplement abstracts. On Scholar these include the upper-case "MULTIPLE SCLEROSIS
    JOURNAL" ECTRIMS/ACTRIMS issues, supplement issues such as Neurology `7_Supplement_1` or Critical Care
    Medicine `54 (3S)`, and numbered titles such as "484:", "P720:", "(S17.005)" or "(P8-1.006)";
  - patents and patent applications;
  - workshop and assembly abstracts (COSPAR, HRP IWS);
  - published errata and corrections. They are not separate publications.
- **No venue on Scholar:** include the work only if PubMed or Crossref has a journal-article (or
  book-chapter) record for it. A Research Square record alone is a preprint.
- **Duplicates:** the same work is listed once. Match on PMID, then DOI, then the normalised title. Scholar
  titles often differ slightly from PubMed's: a prefix such as "The Barancik award lecture:" or "Commentary:",
  curly quotes, dashes, or "∗" in allele names.
- **Collaborator credit:** a paper that credits Sergio only through a consortium (for example "UCSF MS-EPIC
  Team", where PubMed lists him as an investigator) is included when Scholar or his old profile lists it.
  Ask the owner before adding consortium papers that appear in neither.
- **Periodic cleanup:** the list is regularly cleaned of preprints and errata. When a preprint is published,
  the published version replaces it.
- **Redirects:** a removal always leaves a redirect in `src/data/legacy-redirects.json`:
  - a preprint whose published version is on the site redirects to that version's page;
  - an erratum redirects to the article it corrects;
  - anything else redirects to `/publications`.

  Never delete an entry by hand. Use `apply_corrections.py`, which writes the redirect.

## Procedure

Keep all working files outside `src/`, for example in `$STAGE=/tmp/pubs-YYYY-MM-DD`. Make copies to test on
with `mkdir -p $STAGE/data-copy && cp src/data/*.json $STAGE/data-copy/`.

### A. Clean up and refresh existing entries (do this first)

1. Run the audit:
   ```sh
   python3 -I scripts/publications/audit_publications.py --date YYYY-MM-DD -o $STAGE/corrections.json
   ```
   It lists:
   - preprints and errata to remove, with their redirect targets;
   - entries whose PubMed date or citation changed since they were added, usually papers added while ahead
     of print;
   - notes on title and year differences.
2. Review the draft by hand:
   - Delete items that should not change.
   - Add `"year"` to an update only when the owner asks. The scraped `year` is the e-pub year, so a 2025
     e-pub in a 2026 issue stays under 2025.
   - Add `personLists` fixes as needed, and set `syncPersonListJournals` if the old profile's journals are wrong.

   `apply_corrections.py` explains the file format at the top of the script.
3. Run `python3 -I scripts/publications/apply_corrections.py $STAGE/corrections.json --data-dir $STAGE/data-copy`.
   Check the output: `CHECK` lines must be empty and every removal must show a redirect.
4. Run `python3 -I scripts/publications/apply_corrections.py $STAGE/corrections.json --dry-run`, then run it
   again without `--dry-run`.

Running the corrections before the additions means new entries are placed against final dates.

### B. Add new work

1. **Find where the site ends.** Look at the first entries of `src/data/publications.json` (or `/publications`
   in the running site) and note the newest date. Older work can be missing too: the 2026-12-01 check found
   2024–2025 papers, and seven older papers from Sergio's old profile, that the old site never had.
2. **Copy the Scholar rows.** Open the Scholar link above in a browser. Scholar blocks scripts, so copy by hand.
   Use "Show more" until you are about a year past the site's newest date. Copy each row into
   `$STAGE/scholar.txt` as `year | title | venue`, one row per line.
3. **Compare.**
   ```sh
   python3 -I scripts/publications/check_scholar.py $STAGE/scholar.txt
   ```
   Each row gets a type (`article`, `preprint`, `abstract`, `patent`, `workshop`, `unknown`) and a status
   (`present`, `variant`, `missing`). Rows marked `<==` need attention:
   - `missing` article or unknown: look it up (step 4).
   - `variant`: open both records and compare PMID or DOI. It is usually the same work under a different title.
   - Rows on the site that the rule excludes: remove them with part A.

   The type is a heuristic, so confirm each one against the publisher or PubMed record.
4. **Identify each work.**
   - Search PubMed for the title (<https://pubmed.ncbi.nlm.nih.gov/>) to get the PMID.
   - If PubMed has no record, search Crossref (<https://search.crossref.org/>) to get the DOI. This is common
     for book chapters and journals that are not indexed.
   - Optionally, catch work that Scholar misses: search `Baranzini SE[au] AND 2025:2026[dp]` (author) and
     `Baranzini S[ir] AND 2025:2026[dp]` (consortium investigator), then compare the PMIDs with the site.
   - Also check `people.json`: items in Sergio's `publicationList` with `"slug": null` are papers from his old
     profile that have no page yet.

   Write the identifiers to `$STAGE/ids.txt`, one per line (`pmid:40749525` or `doi:10.1016/...`).
   `# comments` are allowed.
5. **Resolve the metadata.**
   ```sh
   python3 -I scripts/publications/resolve_publications.py --ids $STAGE/ids.txt \
       --source "Google Scholar cross-reference, YYYY-MM-DD" -o $STAGE/new-publications.json
   ```
   The script sends only `tool=baranzini-lab-website` to NCBI, with at most 2.5 requests a second. It never
   sends an e-mail address. It skips preprints and errata and prints `NOTE` and `CHECK` lines. Then read the
   staged file:
   - Check the title, authors, journal, date and citation.
   - Check `people`. Add `yihui-sun` by hand only for a clear lab paper, because "Sun Y" is a common name.
   - Leave any field a source does not give as `null`. Never fill one in by hand from memory.

   If the identifiers come from different sources, resolve each batch with its own `--source`, then
   concatenate the JSON lists.
6. **Dry-run on copies, then on the real data.**
   ```sh
   python3 -I scripts/publications/add_publications.py $STAGE/new-publications.json --data-dir $STAGE/data-copy --dry-run
   python3 -I scripts/publications/add_publications.py $STAGE/new-publications.json --dry-run
   ```
   Check the summary:
   - each `+` line shows where an entry lands;
   - `skipped` lines are duplicates;
   - `journals:` and `people:` lines show the changes to `journals.json` and `people.json`. An item that
     already exists in a person's list is linked, not duplicated;
   - `CHECK` lines flag inconsistencies.
7. **Merge.** Run `python3 -I scripts/publications/add_publications.py $STAGE/new-publications.json`.
8. **Check the site.** Start it with `npm run dev`, then check:
   - `/publications`: the new entries sit under the right year headings and journals, the year and journal
     filters count them, and removed entries are gone.
   - Each new `/publications/<slug>` page: the facts, the "View on PubMed / doi.org" buttons, the full citation,
     and Sergio under "Lab members".
   - The old URL of a removed entry redirects.
   - `/people/sergio-baranzini-phd`: the new items appear in date order and link to the site's own pages, not
     to PubMed.

   Finally, run `npm run build`.

## Data conventions

These match the scraped entries:
- `slug` is `slugify(title)`: ASCII-folded and at most 12 words, with `-2` added if the slug is taken.
  `route` is `/publications/<slug>`, and `legacy` is `null`. Never change the slug or route of a live entry.
- `title` is PubMed's (or the publisher's) title and ends with a period. `authors` are written
  `Surname AB, Surname CD`, with collective names kept in place.
- `journal`, `journalSlug` and `journalKey` depend on the journal:
  - If the old site had a term for the journal (`journals.json` entry with `legacy` set), reuse its name and
    slug.
  - If the site lists the journal without a term, reuse that entry's name and key.
  - For a new journal, use the NLM Catalog title and `slugify(title)` as the key.
  - `journalAbbrev` is the MedlineTA abbreviation, and `null` for a book.
  - A journal with no term that loses its last entry is dropped from `journals.json`. A journal with a term
    stays, with count 0; the filter hides it.
- `date` is PubMed's PubDate as printed (`2024 Apr 16`, `2025 Aug`). For Crossref-only items it is the print
  date (`2025 Oct`, `2024`). For new entries, `year` is that date's year. Scraped entries keep their e-pub
  `year` unless the owner asks for a change.
- `citation` is `volume(issue):pages`, or `volume:article-number`. A book chapter gets `p. 355-386`.
  `fullCitation` is `Authors. Title. Abbrev. Date; citation.`, or for a book chapter
  `Authors. Title. In: Book. Publisher; Year. p. X-Y.` All scraped entries follow this pattern, so
  `apply_corrections.py` rebuilds it after an update.
- `links`: PubMed (`https://pubmed.ncbi.nlm.nih.gov/<pmid>/`) first, then `doi.org`. Each link becomes a
  "View on …" button.
- `pmcid` and `doi` come from PubMed or Crossref. `abstract` stays `null`, like every scraped entry.
- `people` lists the `people.json` slugs of current members who are authors or credited investigators.
  The site does not read this field yet: lab-member links come from each person's `publications` and
  `publicationList`, which the scripts keep in step.
- `extra` is `{"Source": "<where the work was found>, YYYY-MM-DD"}`.

## Log

**2026-12-01.** Checked the Scholar rows for 2024–2026 and Sergio's old profile list.

Added 11 works:
- From Scholar:
  - EBioMedicine 2025 (PMID 40749525);
  - Cell Rep Med 2024 (PMID 38574736);
  - J Precis Med (Amst) 2025 (doi:10.1016/j.premed.2025.100010);
  - an Elsevier book chapter, 2024 (doi:10.1016/b978-0-12-823848-6.00012-9).
- From the old profile list, which the old site never had pages for: PMIDs 37380766, 33848319, 33374005,
  33605807, 32859762, 30851128 and 23731539.

Skipped five Scholar works as preprints:
- two arXiv papers (2606.28856, 2605.30283);
- one medRxiv paper (post-stroke immune dysfunction);
- one bioRxiv paper (genome 3D folding);
- one Research Square paper (time-restricted feeding).

Removed 8 entries, each with a redirect:
- bioRxiv preprints with no published version, redirected to `/publications`: PMIDs 42995961, 41928970 and
  39554063.
- Preprints redirected to their published versions:
  - Research Square 39502785 to Nat Commun 39827261;
  - medRxiv 37461671 to Nat Commun 38769309;
  - medRxiv 37205595 to Nat Med 38641750.
- Errata redirected to the articles they correct: 30951673 to Cell 30612739, and 29773642 to J Exp Med
  17261635.

Refreshed seven citations that were added while ahead of print: PMIDs 39871711 (with its full title),
40919837, 41947435, 38383858, 38366936, 37955284 (moved to 2024 at the owner's request) and 36759942.
Fixed Braian Peetoom's list journal for PMID 39288310.

An optional second file holds 18 more citation refreshes and syncs the person-list journals.
