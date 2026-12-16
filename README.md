# baranzinilab.github.io

The Baranzini Lab website at UCSF, rebuilt in React (Vite, React 19, React Router 7, plain JSX and CSS). The text follows the lab's original Drupal site at baranzinilab.ucsf.edu. The look follows the Biorouter design language on the UCSF palette (navy, blue, and teal), set in Figtree.

**Live site:** https://baranzinilab.ucsf.edu/ (https://baranzinilab.github.io/ redirects there)

## Update the website (no programming needed)

Anyone in the lab can add or change something on the website by describing it to an AI agent: a news item with a short text and a picture, a new lab member, a lab photo, a publication, a text fix, or an idea for the layout. The agent sets up the computer (it installs Git, the GitHub command-line tool and Node.js when they are missing, after asking), gets the code, makes the change in the site's existing style, checks it, and opens a pull request. A maintainer reviews the pull request, and once it is merged the live site updates within a few minutes. You need a free GitHub account (https://github.com/signup); the agent helps you sign in. You never type a password into the agent.

The agent follows the skill in `.agents/skills/contribute-to-lab-website/`, which works in Biorouter, Codex and Claude Code:

| Agent | Get it | How to start it in a folder |
| --- | --- | --- |
| Biorouter | https://biorouter.ucsf.edu/ | Before your first message, click the folder shown under the message box and choose the folder. Turn on the Developer extension (+ menu, Extensions) if it is off. |
| Codex | https://developers.openai.com/codex | In the Codex app, choose the folder as the project. In a terminal: `cd` to the folder, then run `codex`. |
| Claude Code | https://claude.com/product/claude-code | In the Claude desktop app, open Code and choose the folder. In a terminal: `cd` to the folder, then run `claude`. |

The first time, make a new, empty folder for the website in your home folder, for example `baranzinilab-website`. Do not use the Desktop, Documents, iCloud or OneDrive: they sync files, which slows the project down. On a Mac, open Finder, choose Go > Home, then File > New Folder. On Windows, open File Explorer, go to `C:\Users\<your name>`, and choose New > Folder. Start the agent in that folder. The agent puts the code there, and you start it in the same folder every time after that. Paste this prompt and replace the part in brackets with your change:

```text
I want to update the Baranzini Lab website (https://baranzinilab.ucsf.edu/). I don't know how to program, so please do every technical step for me, explain each step in plain words, and ask me before you install anything or do anything I need to approve.

Follow the lab's contribution skill exactly. If the website code is already on this computer (in this folder, or in a folder named baranzinilab-website or baranzinilab.github.io in my home folder), update it from GitHub first, then use the skill in it: .agents/skills/contribute-to-lab-website/SKILL.md. If not, read the skill at https://raw.githubusercontent.com/BaranziniLab/baranzinilab.github.io/main/.agents/skills/contribute-to-lab-website/SKILL.md (use curl if you cannot open web pages; its reference files are in the references/ folder next to it), and follow its steps to set up this computer, install whatever is missing, and get the code from https://github.com/BaranziniLab/baranzinilab.github.io into this folder.

Keep to the website's existing style, and use only what I give you: don't invent text, dates or details. When you are done, open a pull request for the lab's maintainers to review and give me the link.

What I want to change:
[Describe your change here. For example: "Add a news item about our lab retreat on December 5, 2026, with this text: ...". If you have pictures, save them on this computer, for example in Downloads, and write their file names here.]
```

If a maintainer asks for changes, GitHub emails you. Start the agent in your website folder and say: "Address the review comments on my pull request <link>".

Maintainers: `npm run contribute:check` reports what a contributor's computer is missing, `scripts/contribute/` holds the setup scripts the skill runs, and `npm run serve:dev`, `npm run serve:qa -- --port auto` and `npm run serve:stop` start and stop the local servers it uses.

## Status

Last updated 2026-12-11.

### baranzinilab.ucsf.edu

UCSF provides only the domain name. The site is hosted on GitHub Pages, the same setup biorouter.ucsf.edu has used since June 2026 (UCSF DNS ticket RITM0704801). The move from the Drupal site was finished on 2026-12-11.

- **RITM0787749** (UCSF DNS request, done): baranzinilab.ucsf.edu is a CNAME for baranzinilab.github.io, and the TXT record `_github-pages-challenge-BaranziniLab.baranzinilab.ucsf.edu` holds GitHub's verification code.
- baranzinilab.ucsf.edu is a verified domain of the BaranziniLab organization (organization Settings > Pages).
- This repository's custom domain is baranzinilab.ucsf.edu (repository Settings > Pages), with HTTPS enforced. The site deploys through GitHub Actions, so the domain lives in the Pages settings, not in a `CNAME` file.
- **RITM0787785** (closed complete): the site's record in UCSF's website inventory (CMDB, https://ucsf.service-now.com/website_management) lists GitHub Pages as the host, with the lab as hosting and technical contact.
- **RITM0787786** (closed complete): retirement of the Drupal Site Builder site. Its notes ask IT to retire the Drupal site only after the DNS change and to keep the hostname for this site. UCSF IT Web Services set the website record back to operational on 2026-12-03; only the Drupal instance is retired.

Open:

- The old Drupal Site Builder instance still runs, although the website record says "Retired Drupal site on 2026-12-03 per RITM0787786". On 2026-12-11 its host (UCSF's Acquia environment behind Cloudflare, `baranzinilab.ucsf.edu.cdn.cloudflare.net`) still served freshly generated pages and the Drupal login page. Visitors no longer reach it, because DNS points to GitHub. Ask UCSF IT Web Services to shut it down.

Keep the domain verified in the organization's settings. DNS points to GitHub, so without verification any GitHub account can claim the name for its own Pages site. After the DNS change, GitHub refused to set the domain on this repository ("already taken") until the domain was verified.

To check the setup: `dig +short baranzinilab.ucsf.edu` returns `baranzinilab.github.io.`, and `gh api repos/BaranziniLab/baranzinilab.github.io/pages` shows `"cname":"baranzinilab.ucsf.edu"`, `"protected_domain_state":"verified"` and `"https_enforced":true`. If the domain ever has to be set again: `gh api -X PUT repos/BaranziniLab/baranzinilab.github.io/pages -f cname=baranzinilab.ucsf.edu`, then redeploy (`gh workflow run deploy.yml`).

### Sibling sites on the same host

The organization's other Pages sites are served beside this one, so they are at baranzinilab.ucsf.edu too, with no change on their side.

| Path | Source | Notes |
| --- | --- | --- |
| `/pkoi/` | `pkoi/` in this repository | pkgdown docs for the pKOI R package, copied into the build by the deploy workflow |
| `/tkoi/` | [BaranziniLab/tkoi](https://github.com/BaranziniLab/tkoi) | Served by the tkoi repository's own Pages site. The `tkoi/` folder here holds older tkoi docs. |
| `/MedCP/` | [BaranziniLab/MedCP](https://github.com/BaranziniLab/MedCP) | Project site |
| `/biorouter-usage-dashboard/` | [BaranziniLab/biorouter-usage-dashboard](https://github.com/BaranziniLab/biorouter-usage-dashboard) | Project site |

Biorouter ([BaranziniLab/biorouter](https://github.com/BaranziniLab/biorouter)) has its own domain, https://biorouter.ucsf.edu/.

The data links to these sites host-relative (`/tkoi/`, `/pkoi/`), so the links work on either address. `src/lib/url.js` (`isSiblingSite`, `siblingHref`) opens them as full page loads in a new tab, never through the router. Add any new sibling site to `SIBLING_SITES` there.

Keep the `pkoi/` and `tkoi/` folders as they are. The deploy workflow copies them into the published site.

### Other open items

- **Publications.** The last check against Sergio Baranzini's Google Scholar profile was on 2026-12-01 (see the log in `scripts/publications/README.md`). Check it again for new work with the scripts in `scripts/publications/`.
- **Biorouter news.** The Biorouter news item tracks the newest Biorouter release. Update it from the Updates list on https://biorouter.ucsf.edu/ with each release.

## Develop

```bash
npm install
npm run dev          # dev server
npm run build        # production build into dist/
npm run preview      # serve dist/ locally
```

When several people or agents work at once, each runs a dev server on its own port: `npx vite --port 5181 --strictPort --bypass-lock`.

## Where things live

- `src/data/*.json`: all content (pages, people, alumni, publications, journals, news, jobs, site chrome, legacy redirects). Pages read it and never hard-code content.
- `src/components/`, `src/pages/`, `src/lib/`, `src/styles/`: shared components, page code, URL and data helpers, and the design tokens.
- `public/images/<group>/`, `public/files/`: images and files, referenced from the data as `/images/...` and `/files/...`.
- `scripts/extract/`: the scrapers that produced the data from the Drupal site.
- `scripts/publications/`: the tools for adding publications and cleaning the list.
- `scripts/qa/`: screenshot and layout checks (Playwright with the system Chrome).
- `pkoi/`, `tkoi/`: package documentation published with the site.
- `DESIGN.md`: the design system and component reference. Read it before changing a page.
- `CLAUDE.md`: content rules, deploy notes, and the publication procedure, written for coding agents and useful for anyone.

## Content rules

The full list is in `CLAUDE.md`. The main ones:

- Text from the original site is kept verbatim. Never invent content.
- No "Give to UCSF" or donation links anywhere.
- The product is spelled "Biorouter" in visible text.
- Use the highest-resolution original of every image. Prefer SVG for logos and diagrams.
- Every removed or renamed page keeps a redirect in `src/data/legacy-redirects.json`, and `scripts/qa/routes.json` lists the routes the checks visit.
- Paths in the data stay root-relative (`/images/...`, `/people/...`). Components pass them through `asset()` and the router basename, so never hard-code a base path.

## Keeping content current

- **Publications.** Follow `scripts/publications/README.md`: audit and correct the existing list, then add new work resolved from PubMed or Crossref. Only peer-reviewed, published work is listed. Preprints, errata, and abstracts are not.
- **People.** When `people.json` changes, update `scripts/publications/members.json`, which maps lab members' PubMed names to their pages.
- **News.** The lab's news lives under About Us > News (`/news`).
- **New routes.** The build writes a page for every route in the data and in `knownRoutes()` in `vite.config.js`, so deep links return HTTP 200 on GitHub Pages. A route added outside the data needs an entry there.

## Check before pushing

For changes that add pages, links, or images:

```bash
npm run build
npx vite preview
npm run qa:layout -- --base http://localhost:4173 --all --redirects
```

`npm run qa:shots` takes screenshots for a visual check. `DESIGN.md` (section 7) describes both tools.

## Deploy

Every push to `main` builds the site and publishes it to GitHub Pages through `.github/workflows/deploy.yml` (Pages source: GitHub Actions). `main` is protected (repository ruleset "Protect main"): every change, a maintainer's too, goes through a pull request, which needs one approving review before it can be merged. Repository admins can merge their own pull requests without the review. Force pushes and deleting `main` are blocked. An organization site is served from the root, so the build uses `BASE_PATH=/`. The workflow switches to `/<repo>/` if the code is ever deployed from a project repository.
