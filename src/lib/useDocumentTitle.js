import { useEffect } from 'react';
import { SITE_NAME } from './site.js';

/** Fired on window whenever useDocumentTitle sets the title; RouteAnnouncer reads it after a navigation. */
export const TITLE_EVENT = 'baranzini:document-title';

let lastSet = { path: null, title: '' };

/** True when a page has already set document.title for this location pathname. */
export function documentTitleSetFor(path) {
  return lastSet.path === path;
}

/**
 * Sets document.title to "<title> | Baranzini Lab" (or just "Baranzini Lab" when title is empty).
 * PageLayout calls this for you with its `title` (or `docTitle`); call it yourself only on
 * pages that do not use PageLayout (e.g. the home page).
 */
export function useDocumentTitle(title) {
  useEffect(() => {
    const text = typeof title === 'string' ? title.trim() : '';
    document.title = text ? `${text} | ${SITE_NAME}` : SITE_NAME;
    lastSet = { path: window.location.pathname, title: document.title };
    window.dispatchEvent(new Event(TITLE_EVENT));
  }, [title]);
}

export default useDocumentTitle;
