// URL helpers shared by components. All site-internal paths in the JSON data are
// root-relative ("/people/jane", "/images/people/jane.jpg"); these helpers make them
// work when the site is deployed under a sub-path (BASE_PATH, e.g. GitHub Pages).

const RAW_BASE = import.meta.env.BASE_URL || '/';
/** '' when deployed at the root, '/repo-name' under a sub-path. */
export const BASE = RAW_BASE.replace(/\/+$/, '');

const OLD_HOSTS = /^https?:\/\/(www\.)?baranzinilab\.ucsf\.edu(?=\/|$)/i;

/**
 * asset('/images/people/jane.jpg') -> '/images/people/jane.jpg' (or '/repo/images/...').
 * Use it for every src that points into public/. External URLs pass through unchanged.
 */
export function asset(path) {
  if (!path || typeof path !== 'string') return path;
  if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(path)) return path; // http:, data:, blob:, mailto:, //cdn
  if (path.startsWith('/')) {
    if (BASE && (path === BASE || path.startsWith(BASE + '/'))) return path;
    return BASE + path;
  }
  return path;
}

/** Absolute links to the old site (https://baranzinilab.ucsf.edu/x) become internal ('/x'). */
export function toInternal(href) {
  if (!href || typeof href !== 'string') return href;
  if (OLD_HOSTS.test(href)) return href.replace(OLD_HOSTS, '') || '/';
  return href;
}

/** True for http(s) links that leave the site (after toInternal). */
export function isExternal(href) {
  const h = toInternal(href);
  return typeof h === 'string' && /^(?:https?:)?\/\//i.test(h);
}

/** True for root-relative site paths ("/about", "/news/x?y=1#z"). */
export function isInternalPath(href) {
  const h = toInternal(href);
  return typeof h === 'string' && h.startsWith('/') && !h.startsWith('//');
}

/** True for links to files in public/ (images, PDFs) that the router must not handle. */
export function isFilePath(href) {
  return typeof href === 'string' && /^\/(?:images|files)\//i.test(toInternal(href));
}

/** Strip the deploy base from an href that already carries it. */
export function stripBase(href) {
  if (!BASE || typeof href !== 'string') return href;
  if (href === BASE) return '/';
  return href.startsWith(BASE + '/') ? href.slice(BASE.length) : href;
}
