# Baranzini Lab website

A React rebuild of https://baranzinilab.ucsf.edu/ (Vite + React 19 + react-router 7, plain JSX and plain CSS). The content follows the original site. The look follows the Biorouter design language on the UCSF palette, set in Figtree. `DESIGN.md` is the design system and the reference for every component; read it before changing any page.

## Commands

```bash
npm install
npm run dev                # local dev server
npm run build              # production build into dist/ (BASE_PATH=/repo/ for a sub-path deploy)
npm run serve:qa           # build + preview on :4173 for the QA scripts
npm run qa:layout -- --all --redirects --widths 1440,1024,768,390,320
npm run qa:shots -- --routes /,/publications --widths 1440,390
```

## Where things live

- `src/data/*.json`: all content (pages, people, alumni, publications, journals, news, jobs, site chrome, legacy redirects). Page code reads it; it never hard-codes content.
- `public/images/<group>/`, `public/files/`: assets referenced from the data as `/images/...` and `/files/...`.
- `scripts/extract/`: the scrapers that produced the data from the old Drupal site (`common.py` holds the shared cleaning rules).
- `scripts/publications/`: the tools for adding new publications (see below).
- `scripts/qa/`: screenshot and layout checks.

## Content rules

- Text from the original site is kept verbatim. Never invent content; layout labels (kickers, "Read full bio") are fine.
- No "Give to UCSF" or donation links anywhere (owner's decision).
- The product is spelled "Biorouter" in all visible text, never "BioRouter". URLs keep whatever casing the target uses.
- Images: always use the highest-resolution original available. When an image looks soft, go back to its true source (the paper on the publisher's site, UCSF Profiles, the organization's own site) for the same picture at a higher resolution rather than upscaling. Prefer SVG for logos and diagrams.
- The About page has no hero photo: the old group photo is retired. Do not add it back.
- The home page lab diagram is a native SVG component (`src/pages/home/LabNetworkDiagram.jsx`), not an image.
- List bullets are small rounded squares in the UCSF teal (the Biorouter marker style), never round dots.
- Shapes are square, not circular: icon buttons (carousel ‹ ›, pagination, menu), markers and avatar thumbnails use rounded squares (radius tokens), never circles.
- People pages do not show a department tag: everyone in the lab is in Neurology, so the tag is redundant.

## News

The Biorouter news item tracks the newest Biorouter release. Its source is the Updates list on https://biorouter.ucsf.edu/ (about.html): copy the newest release's title, date, description and release-notes link verbatim, list the next few releases under "Recent updates", and add a redirect from the item's old route so existing links keep working.

## Publications

Sergio Baranzini's Google Scholar profile, sorted by date, is the reference for what is new: https://scholar.google.com/citations?hl=en&user=x6KRAE4AAAAJ&view_op=list_works&sortby=pubdate

- Include only actual published, peer-reviewed work: journal articles, reviews, commentaries and award lectures published in journals, and book chapters.
- Exclude preprints (arXiv, bioRxiv, medRxiv, Research Square), unpublished documents, meeting and supplement abstracts, patents, and workshop or assembly abstracts.
- Resolve metadata from PubMed (E-utilities) or Crossref, never from Scholar's truncated rows, and keep the existing entry format (authors as "Surname AB", dates as "2026 Oct 26").
- The procedure and the merge script are in `scripts/publications/README.md`. Stage, dry-run, merge, then check /publications and /people/sergio-baranzini-phd.
