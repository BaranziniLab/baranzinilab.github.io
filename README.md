# baranzinilab.github.io

The Baranzini Lab website at UCSF: a React rebuild of [baranzinilab.ucsf.edu](https://baranzinilab.ucsf.edu/). The content follows the original site; the look follows the Biorouter design language, kept on the UCSF navy and cyan palette.

**Live site:** https://baranzinilab.github.io/

## Develop

```bash
npm install
npm run dev
```

## Deploy

Every push to `main` builds the site and publishes it to GitHub Pages (`.github/workflows/deploy.yml`, Pages source: GitHub Actions). This organization site is served from the root, so the build uses `BASE_PATH=/`.

The repo also holds package documentation that is published with the site, unchanged:

- `pkoi/` is served at https://baranzinilab.github.io/pkoi/
- `tkoi/` holds earlier tkoi docs; https://baranzinilab.github.io/tkoi/ is now served by the tkoi repo's own Pages site

Keep these folders. The deploy workflow copies them into the published site.

See `DESIGN.md` for the design system and `CLAUDE.md` for the content rules and the publication-update procedure.
