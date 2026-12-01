import site from '../data/site.json';

export { site };

export const SITE_NAME = site.labName || 'Baranzini Lab';

/**
 * Which top-level nav section a path belongs to.
 * The original site files News under "About Us"; "News & Events" (/news-events) is its own tab.
 */
const SECTION_RULES = [
  { key: 'about', href: '/about', prefixes: ['/about', '/news', '/openings', '/contact'] },
  { key: 'people', href: '/people', prefixes: ['/people', '/alumni', '/lab-photos'] },
  { key: 'research', href: '/research', prefixes: ['/research'] },
  { key: 'collaborators', href: '/collaborators', prefixes: ['/collaborators'] },
  { key: 'resources', href: '/resources', prefixes: ['/resources', '/publications'] },
  { key: 'news-events', href: '/news-events', prefixes: ['/news-events'] },
];

const SECTIONS = SECTION_RULES.map((rule) => {
  const item = site.nav.find((n) => n.href === rule.href) || { label: rule.key, href: rule.href };
  return {
    key: rule.key,
    label: item.label,
    href: item.href,
    children: item.children || [],
    prefixes: rule.prefixes,
    item,
  };
});

/** Normalise a pathname: drop trailing slash (except root) and lower-case it. */
export function normalizePath(pathname = '/') {
  const p = (pathname.split(/[?#]/)[0] || '/').toLowerCase();
  return p.length > 1 ? p.replace(/\/+$/, '') : p;
}

function matchesPrefix(path, prefix) {
  return path === prefix || path.startsWith(prefix + '/');
}

/**
 * sectionForPath('/research/genetics') ->
 *   { key: 'research', label: 'Research', href: '/research', children: [...], item }
 * Returns null for the home page, search and unknown paths.
 */
export function sectionForPath(pathname) {
  const path = normalizePath(pathname);
  return SECTIONS.find((s) => s.prefixes.some((p) => matchesPrefix(path, p))) || null;
}

/** Look a section up by key ('about', 'people', 'research', ...). */
export function sectionByKey(key) {
  return SECTIONS.find((s) => s.key === key) || null;
}

/**
 * The child link of a section that best matches the path (longest prefix).
 * /people/jane-doe -> "Current Team" (/people); /research/genetics -> "Genetics".
 */
export function currentChild(section, pathname) {
  if (!section || !section.children?.length) return null;
  const path = normalizePath(pathname);
  let best = null;
  for (const child of section.children) {
    const href = normalizePath(child.href);
    if (matchesPrefix(path, href) && (!best || href.length > normalizePath(best.href).length)) best = child;
  }
  return best;
}

export const sections = SECTIONS;
