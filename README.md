# Baranzini Lab website

A React rebuild of the [Baranzini Lab](https://baranzinilab.ucsf.edu/) website at UCSF. The content follows the original site; the look follows the Biorouter design language, kept on the UCSF navy and cyan palette.

**Live site:** https://broccolito.github.io/baranzini-lab-website/

## Develop

```bash
npm install
npm run dev
```

## Deploy

Every push to `main` builds the site and publishes it to GitHub Pages (`.github/workflows/deploy.yml`). The build sets `BASE_PATH=/baranzini-lab-website/` so the router and every asset path work under the project sub-path; `dist/404.html` is a copy of `index.html`, so deep links open the right page.

To check a sub-path build locally:

```bash
BASE_PATH=/baranzini-lab-website/ npm run build
BASE_PATH=/baranzini-lab-website/ npx vite preview --port 4173
```

See `DESIGN.md` for the design system and `CLAUDE.md` for the content rules and the publication-update procedure.
