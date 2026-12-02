import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The site is served at the root of https://baranzinilab.github.io/, so the base is '/'.
// BASE_PATH lets the same build deploy under a sub-path instead (e.g. a project site:
// BASE_PATH=/some-repo/ npm run build).
const base = process.env.BASE_PATH || '/';

// Every route the site knows, read from the data: static pages, every detail page,
// and every legacy path that redirects. Used to give each one a real index.html.
function knownRoutes(root) {
  const data = (name) => JSON.parse(readFileSync(resolve(root, 'src/data', name), 'utf8'));
  const routes = new Set([
    '/about', '/openings', '/contact', '/people', '/alumni', '/lab-photos',
    '/research', '/research/genetics', '/research/immunology', '/research/data-science',
    '/collaborators', '/resources', '/publications', '/news', '/search', '/design',
    ...Object.keys(data('pages.json')),
  ]);
  for (const file of ['people.json', 'alumni.json', 'news.json', 'publications.json', 'jobs.json']) {
    for (const item of data(file)) if (item.route) routes.add(item.route);
  }
  for (const from of Object.keys(data('legacy-redirects.json'))) routes.add(from);
  return [...routes].filter((r) => r.startsWith('/') && r !== '/' && !/[?#\s]/.test(r));
}

// GitHub Pages answers unknown paths with 404.html (HTTP 404). A copy of index.html there
// still boots the SPA on any deep link, and each known route also gets its own
// <route>.html, which Pages serves at the extensionless URL with HTTP 200 (search
// engines, link previews) and without the trailing-slash redirect a folder would get.
function spaFallback() {
  let outDir = 'dist';
  let root = process.cwd();
  return {
    name: 'spa-404-fallback',
    apply: 'build',
    configResolved(config) {
      root = config.root;
      outDir = resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      const index = resolve(outDir, 'index.html');
      if (!existsSync(index)) return;
      copyFileSync(index, resolve(outDir, '404.html'));
      for (const route of knownRoutes(root)) {
        const file = resolve(outDir, '.' + route + '.html');
        if (existsSync(file)) continue;
        mkdirSync(dirname(file), { recursive: true });
        copyFileSync(index, file);
      }
    },
  };
}

export default defineConfig({
  base,
  plugins: [react(), spaFallback()],
  // The repo also holds package documentation sites (pkoi/, tkoi/) that the deploy publishes
  // as they are. Only index.html is the app's entry, so the dependency scanner ignores them.
  optimizeDeps: {
    entries: ['index.html'],
  },
  build: {
    // Data files (publications, people) are imported as JSON; keep the warning
    // threshold realistic for a content site rather than silencing it entirely.
    chunkSizeWarningLimit: 900,
  },
  preview: {
    port: 4173,
  },
});
