// URL helpers shared by components. All site-internal paths in the JSON data are
// root-relative ("/people/jane", "/images/people/jane.jpg"); these helpers make them
// work when the site is deployed under a sub-path (BASE_PATH, e.g. GitHub Pages).

const RAW_BASE = import.meta.env.BASE_URL || '/';
/** '' when deployed at the root, '/repo-name' under a sub-path. */
export const BASE = RAW_BASE.replace(/\/+$/, '');

/**
 * The old Drupal site's host, which becomes this site's custom domain. Absolute links to
 * baranzinilab.github.io stay plain external links: they keep working (GitHub redirects them once the
 * custom domain is set), and a project site missing from SIBLING_SITES is never routed into this app.
 */
const OWN_HOSTS = /^https?:\/\/(?:www\.)?baranzinilab\.ucsf\.edu(?=\/|$)/i;

/**
 * The organization's other GitHub Pages sites, served beside this one on the same host. /pkoi/ is the
 * pkgdown site that deploy.yml copies into dist/, so it sits under the deploy base; /tkoi/, /MedCP/ and
 * /biorouter-usage-dashboard/ are the project sites of those repos, at the host root.
 */
const SIBLING_SITES = /^\/(?:pkoi|tkoi|MedCP|biorouter-usage-dashboard)(?=[/?#]|$)/i;
const SIBLINGS_IN_DIST = /^\/pkoi(?=[/?#]|$)/i;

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

/** Absolute links to https://baranzinilab.ucsf.edu/x become host-relative ('/x'), so they work on either host. */
export function toInternal(href) {
  if (!href || typeof href !== 'string') return href;
  if (OWN_HOSTS.test(href)) return href.replace(OWN_HOSTS, '') || '/';
  return href;
}

/** True for links to a sibling Pages site ("/tkoi/", "https://baranzinilab.ucsf.edu/MedCP/"). */
export function isSiblingSite(href) {
  const h = toInternal(href);
  return typeof h === 'string' && SIBLING_SITES.test(h);
}

/** The href of a sibling site: /pkoi/ gets the deploy base (it ships in dist/); the others stay at the host root. */
export function siblingHref(href) {
  const h = toInternal(href);
  return SIBLINGS_IN_DIST.test(h) ? asset(h) : h;
}

/**
 * True for links that leave this app (after toInternal): http(s) links to other hosts, and the
 * sibling Pages sites. Both open in a new tab, and buttons mark them with ↗.
 */
export function isExternal(href) {
  const h = toInternal(href);
  return typeof h === 'string' && (/^(?:https?:)?\/\//i.test(h) || SIBLING_SITES.test(h));
}

/** True for root-relative paths this app serves ("/about", "/news/x?y=1#z"; not the sibling sites). */
export function isInternalPath(href) {
  const h = toInternal(href);
  return typeof h === 'string' && h.startsWith('/') && !h.startsWith('//') && !SIBLING_SITES.test(h);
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
