# Baranzini Lab website

A React rebuild of the lab's former Drupal site, now served at https://baranzinilab.ucsf.edu/ (Vite + React 19 + react-router 7, plain JSX and plain CSS). The content follows the original site. The look follows the Biorouter design language on the UCSF palette, set in Figtree. `DESIGN.md` is the design system and the reference for every component; read it before changing any page.

## Commands

```bash
npm install
npm run dev                # local dev server
npm run build              # production build into dist/ (BASE_PATH=/repo/ for a sub-path deploy)
npm run serve:qa           # build + preview on :4173 for the QA scripts
npm run qa:layout -- --all --redirects --widths 1440,1024,768,390,320
npm run qa:shots -- --routes /,/publications --widths 1440,390
```

## Deploy

The live site is https://baranzinilab.ucsf.edu/, published from the BaranziniLab organization repo `BaranziniLab/baranzinilab.github.io` (git remote `origin`). The UCSF name is a custom domain on GitHub Pages: a CNAME to baranzinilab.github.io (which redirects there), verified in the organization's Pages settings and set in the repo's Pages settings, not in a `CNAME` file. Keep the domain verified; without it any GitHub account can claim the name. Every push to `main` deploys it through `.github/workflows/deploy.yml` (GitHub Pages, source: GitHub Actions). `main` is protected by the repository ruleset "Protect main" (added 2026-12-16): changes reach it only through a pull request with one approving review, and force pushes and deleting the branch are blocked. Repository admins can merge their own pull requests without the review, but cannot push to `main` directly either. So every change, including a maintainer's, goes on a branch and through a pull request. An organization site is served from the root, so the build uses `BASE_PATH=/`; the workflow switches to `/<repo>/` automatically if the code is ever deployed from a project repo. Paths in the data stay root-relative ("/images/...", "/people/..."); components pass them through `asset()` and the router's basename, so never hard-code a base path. Pages load through `lazyPage()` (`src/lib/lazyPage.js`): each deploy replaces every page file, so a tab opened before a deploy fails to load the next page it visits, and `lazyPage` reloads it once at the same address. A new page in `src/App.jsx` uses `lazyPage`, not `React.lazy`.

The repo also holds package documentation that is published with the site, unchanged: `pkoi/` (served at /pkoi/) and `tkoi/` (older tkoi docs; /tkoi/ is now served by the tkoi repo's own Pages site). Never delete or rewrite these folders; the deploy workflow copies them into `dist/`.

Before pushing a change that adds links or images, run `npm run build`, serve it with `npx vite preview`, and run `npm run qa:layout -- --base http://localhost:4173 --all --redirects`.

## Contributions

Anyone in the lab can propose a change, with no programming knowledge, through Biorouter, Codex or Claude Code. The skill `.agents/skills/contribute-to-lab-website/SKILL.md` (Claude Code finds it through `.claude/skills/contribute-to-lab-website/SKILL.md`; Codex and Biorouter through `AGENTS.md`) sets up the computer, makes the change in the site's existing style, checks it (`npm run contribute:check`, build, layout QA) and opens a pull request. Contributions arrive only as pull requests from `contrib/...` branches, never as pushes to `main`. The maintainers triage them, and a merge deploys the site. The setup scripts are `scripts/contribute/setup.sh` (macOS, Linux) and `scripts/contribute/setup.ps1` (Windows); the pull request body follows `.github/pull_request_template.md`. When a content rule below changes, update the skill's `references/style-guardrails.md` too.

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
- The About page's hero (`src/pages/about/LabPhotoReveal.jsx`, added 2026-12-17) is a focus pull on hover or tap: the mate in focus (`/images/pages/baranzini-lab-mate.jpg`), then the team in focus behind it (`baranzini-lab-mate-team.jpg`), then the whole group (`baranzini-lab-group-2026.jpg`, which carries the alt text). All three are 3:2 crops with everyone in the group frame. The older group photos (`baranzini-lab-group.jpg` from 2026-12-11 and `about-us-1-0.jpg`) stay retired: do not add them back.
- The home page lab diagram is a native SVG component (`src/pages/home/LabNetworkDiagram.jsx`), not an image.
- List bullets are small rounded squares in the UCSF teal (the Biorouter marker style), never round dots.
- Shapes are square, not circular: icon buttons (carousel ‹ ›, pagination, menu), markers and avatar thumbnails use rounded squares (radius tokens), never circles.
- Headlines are one colour. Never split a single sentence or subject into two tones; the two-tone style is only for two separate thoughts.
- The home carousel's teal block is a progress indicator: one segment per slide, moving with the current slide.
- There is no "News & Events" tab: the lab's own news lives under About Us > News (/news). /news-events redirects there.
- People pages do not show a department tag: everyone in the lab is in Neurology, so the tag is redundant.
- The Lab Team page (/people) shows `people.json` in file order: Sergio Baranzini first, then (1) PhD, MD or MD/PhD, (2) PhD students, (3) master's degree, (4) everyone else (no master's, not a PhD student), by surname A–Z within each group (owner's decision, 2026-12-17).

## News

The Biorouter news item tracks the newest Biorouter release. Its source is the Updates list on https://biorouter.ucsf.edu/ (about.html): copy the newest release's title, date, description and release-notes link verbatim, list the next few releases under "Recent updates", and add a redirect from the item's old route so existing links keep working.

## Publications

Sergio Baranzini's Google Scholar profile, sorted by date, is the reference for what is new: https://scholar.google.com/citations?hl=en&user=x6KRAE4AAAAJ&view_op=list_works&sortby=pubdate

- Include only actual published, peer-reviewed work: journal articles, reviews, commentaries and award lectures published in journals, and book chapters.
- Exclude preprints (arXiv, bioRxiv, medRxiv, Research Square), unpublished documents, meeting and supplement abstracts, patents, and workshop or assembly abstracts.
- Errata are not publications either. The list is cleaned regularly: a published version replaces its preprint, and every removal leaves a redirect in `src/data/legacy-redirects.json` (published version, else the corrected article, else /publications).
- Resolve metadata from PubMed (E-utilities) or Crossref, never from Scholar's truncated rows, and keep the existing entry format (authors as "Surname AB", dates as "2026 Oct 26"). Fields a source doesn't give stay null; never invent metadata. NCBI calls send only `tool=baranzini-lab-website`.
- Don't hand-edit publications.json, journals.json, people.json or legacy-redirects.json for these changes. Use the standard-library scripts in `scripts/publications/` (each takes `--dry-run` and `--data-dir`), in this order:
  1. `python3 -I scripts/publications/audit_publications.py -o corr.json`, review it, then `python3 -I scripts/publications/apply_corrections.py corr.json`
  2. `python3 -I scripts/publications/check_scholar.py scholar.txt` (Scholar rows pasted as "year | title | venue"), then `resolve_publications.py --ids ids.txt --source "Google Scholar cross-reference, YYYY-MM-DD" -o new.json`, then `add_publications.py new.json`
- Lab members' PubMed names are in `scripts/publications/members.json`; update it when people.json changes. Full procedure: `scripts/publications/README.md`.
- After changes: check /publications, the changed /publications/<slug> pages, old URLs that should redirect, and /people/sergio-baranzini-phd; then run `npm run build`.
