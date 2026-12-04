# baranzinilab.github.io

The Baranzini Lab website at UCSF, rebuilt in React (Vite, React 19, React Router 7, plain JSX and CSS). The text follows the lab's original Drupal site at baranzinilab.ucsf.edu. The look follows the Biorouter design language on the UCSF palette (navy, blue, and teal), set in Figtree.

**Live site:** https://baranzinilab.github.io/

**Planned address:** https://baranzinilab.ucsf.edu/ (in progress, see [Status](#status))

## Status

Last updated 2026-12-03.

### Moving to baranzinilab.ucsf.edu

UCSF provides only the domain name. The site stays hosted on GitHub Pages, the same setup biorouter.ucsf.edu has used since June 2026 (UCSF DNS ticket RITM0704801).

Done:

- The site is live at https://baranzinilab.github.io/ and deploys from `main`.
- baranzinilab.ucsf.edu is added to the BaranziniLab organization's verified domains (organization Settings > Pages), pending verification.
- **RITM0787749** (UCSF DNS request, open): change the CNAME of baranzinilab.ucsf.edu from the Drupal host (baranzinilab.ucsf.edu.cdn.cloudflare.net) to baranzinilab.github.io, and add the TXT record `_github-pages-challenge-BaranziniLab.baranzinilab.ucsf.edu` that GitHub uses to verify the domain.
- **RITM0787785** (closed complete): the site's record in UCSF's website inventory (CMDB, https://ucsf.service-now.com/website_management) now lists GitHub Pages as the host, with the lab as hosting and technical contact.
- **RITM0787786** (closed complete): request to retire the Drupal Site Builder site. Its notes ask IT to retire the Drupal site only after the DNS change and to keep the hostname for the new site.

Open:

- Closing RITM0787786 marked the whole baranzinilab.ucsf.edu website record as "Retired on 2026-12-03", although the hostname stays in use. Follow up with UCSF IT Web Services so the record stays active and only the Drupal instance is retired, after the DNS change.
- Until RITM0787749 is done, baranzinilab.ucsf.edu still serves the Drupal site. Share https://baranzinilab.github.io/ in the meantime.

When IT confirms the DNS change:

1. Check DNS. `dig +short baranzinilab.ucsf.edu` should return `baranzinilab.github.io.`, and `dig +short TXT _github-pages-challenge-BaranziniLab.baranzinilab.ucsf.edu` should return the challenge value shown in the organization's Pages settings.
2. Press Verify on the domain in the organization's Settings > Pages.
3. Set the custom domain on this repository: `gh api -X PUT repos/BaranziniLab/baranzinilab.github.io/pages -f cname=baranzinilab.ucsf.edu` (or this repository's Settings > Pages).
4. Once GitHub has issued the certificate, enforce HTTPS: `gh api -X PUT repos/BaranziniLab/baranzinilab.github.io/pages -F https_enforced=true`.
5. Check the home page, a few detail pages, the sibling sites below, and old Drupal URLs (the legacy redirects) on https://baranzinilab.ucsf.edu/.
6. Update the live address in this README and in `CLAUDE.md`, and confirm with IT that the Drupal site can now be retired.

Set the custom domain only after DNS points to GitHub. GitHub redirects baranzinilab.github.io to the custom domain as soon as it is set, and before the DNS change that address still serves the Drupal site.

### Sibling sites on the same host

The organization's other Pages sites are served beside this one. Once the custom domain is set, they move to baranzinilab.ucsf.edu with no change on their side.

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
- **Repository description.** The GitHub description of this repository still reads "Redirects to the Baranzini Lab UCSF main website", from before the rebuild.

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

Every push to `main` builds the site and publishes it to GitHub Pages through `.github/workflows/deploy.yml` (Pages source: GitHub Actions). An organization site is served from the root, so the build uses `BASE_PATH=/`. The workflow switches to `/<repo>/` if the code is ever deployed from a project repository.
