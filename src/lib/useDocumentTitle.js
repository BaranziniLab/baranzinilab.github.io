import { useEffect } from 'react';
import { SITE_NAME } from './site.js';

/**
 * Sets document.title to "<title> | Baranzini Lab" (or just "Baranzini Lab" when title is empty).
 * PageLayout calls this for you with its `title` (or `docTitle`); call it yourself only on
 * pages that do not use PageLayout (e.g. the home page).
 */
export function useDocumentTitle(title) {
  useEffect(() => {
    const text = typeof title === 'string' ? title.trim() : '';
    document.title = text ? `${text} | ${SITE_NAME}` : SITE_NAME;
  }, [title]);
}

export default useDocumentTitle;
