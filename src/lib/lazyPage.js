import { lazy } from 'react';

// Every page is its own code file, fetched on first visit. A deploy replaces all of them (their
// names carry a content hash), so a tab opened before the deploy asks for page files that no longer
// exist and the page cannot load. When that happens the tab reloads once at the same address: the
// fresh index.html points at the new files. If the files are still missing right after a reload,
// the error page shows instead of reloading again.

const RELOAD_KEY = 'baranzini-lab:reloaded-for-deploy';
const RELOAD_GUARD_MS = 10_000;

/** True for the errors browsers and Vite raise when a page's code file cannot be fetched. */
export function isChunkLoadError(error) {
  const message = String(error?.message || error || '');
  return (
    error?.name === 'ChunkLoadError' ||
    /Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed|Unable to preload CSS/i.test(
      message,
    )
  );
}

/** Reloads the page unless it already did so in the last few seconds. Returns true if it reloads. */
export function reloadForNewDeploy() {
  try {
    const last = Number(sessionStorage.getItem(RELOAD_KEY)) || 0;
    if (Date.now() - last < RELOAD_GUARD_MS) return false;
    sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
  } catch {
    return false; // no session storage: no way to stop a loop, so leave it to the Reload button
  }
  window.location.reload();
  return true;
}

/** React.lazy for a page, reloading the tab once when the page's code is gone after a deploy. */
export function lazyPage(load) {
  return lazy(() =>
    load().catch((error) => {
      // While the reload is under way, keep showing the loading placeholder.
      if (isChunkLoadError(error) && reloadForNewDeploy()) return new Promise(() => {});
      throw error;
    }),
  );
}
