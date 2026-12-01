import { copyFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// BASE_PATH lets the same build deploy to a GitHub Pages project site,
// e.g. BASE_PATH=/baranzini-lab-website/ npm run build. Defaults to '/'.
const base = process.env.BASE_PATH || '/';

// GitHub Pages serves 404.html for any unknown path. A copy of index.html there
// boots the SPA on deep links (/people/sergio-baranzini), and the router takes over.
function spaFallback() {
  let outDir = 'dist';
  return {
    name: 'spa-404-fallback',
    apply: 'build',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      const index = resolve(outDir, 'index.html');
      if (existsSync(index)) copyFileSync(index, resolve(outDir, '404.html'));
    },
  };
}

export default defineConfig({
  base,
  plugins: [react(), spaFallback()],
  build: {
    // Data files (publications, people) are imported as JSON; keep the warning
    // threshold realistic for a content site rather than silencing it entirely.
    chunkSizeWarningLimit: 900,
  },
  preview: {
    port: 4173,
  },
});
