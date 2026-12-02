// Client-side search index over whatever data files exist in src/data.
// Files are loaded with import.meta.glob, so a missing file never breaks the build;
// new files are picked up automatically on the next build.
import { site, sectionForPath } from '../../lib/site.js';
import { fold, formatDate, stripHtml, truncate } from '../../lib/text.js';
import { isExternal, isInternalPath, toInternal } from '../../lib/url.js';

const modules = import.meta.glob('../../data/*.json', { eager: true, import: 'default' });

/** Known sources, in the order their groups are shown. */
export const SOURCES = [
  { file: 'pages.json', type: 'pages', label: 'Pages', base: '/' },
  { file: 'research.json', type: 'pages', label: 'Pages', base: '/research/' },
  { file: 'people.json', type: 'people', label: 'People', base: '/people/' },
  { file: 'news.json', type: 'news', label: 'News', base: '/news/' },
  { file: 'publications.json', type: 'publications', label: 'Publications', base: '/publications/' },
  { file: 'jobs.json', type: 'jobs', label: 'Openings', base: '/openings/' },
  { file: 'alumni.json', type: 'alumni', label: 'Alumni', base: '/alumni/' },
];

export const GROUPS = [
  { type: 'pages', label: 'Pages' },
  { type: 'people', label: 'People' },
  { type: 'news', label: 'News' },
  { type: 'publications', label: 'Publications' },
  { type: 'jobs', label: 'Openings' },
  { type: 'alumni', label: 'Alumni' },
];

const TEXT_KEYS = [
  'lead', 'summary', 'teaser', 'excerpt', 'description', 'abstract', 'text', 'body', 'bio', 'html', 'content',
  'role', 'position', 'jobTitle', 'department', 'journal', 'authors', 'years', 'year', 'location', 'institution',
  'tags', 'keywords', 'topics', 'author', 'caption', 'subtitle', 'headline', 'bioHtml', 'summaryHtml',
  'fullCitation', 'dateDisplay', 'pmid',
];
const MAX_TEXT = 6000;

function byFile(name) {
  const key = Object.keys(modules).find((k) => k.endsWith(`/${name}`));
  return key ? modules[key] : undefined;
}

/** Find record-like objects (a title/name plus a way to link to them) anywhere in a JSON tree. */
function collect(node, out, depth = 0, key = '') {
  if (!node || depth > 5) return;
  if (Array.isArray(node)) {
    node.forEach((n) => collect(n, out, depth + 1, ''));
    return;
  }
  if (typeof node !== 'object') return;
  const title = node.title ?? node.name ?? node.label;
  const linkable = node.route || node.path || node.slug || node.href || node.url || key.startsWith('/');
  if (typeof title === 'string' && title.trim() && linkable) {
    out.push({ node, key });
    return;
  }
  for (const [k, v] of Object.entries(node)) {
    if (v && typeof v === 'object') collect(v, out, depth + 1, k);
  }
}

function flat(value) {
  if (value == null) return '';
  if (typeof value === 'string') return /<[a-z][\s\S]*>/i.test(value) ? stripHtml(value) : value;
  if (typeof value === 'number') return String(value);
  if (Array.isArray(value)) return value.map(flat).join(' ');
  if (typeof value === 'object') return Object.values(value).map(flat).join(' ');
  return '';
}

function routeFor(node, key, base) {
  const candidates = [node.route, node.path, toInternal(node.href), key.startsWith('/') ? key : null];
  for (const c of candidates) if (typeof c === 'string' && isInternalPath(c)) return c;
  if (node.slug) return `${base.replace(/\/$/, '')}/${node.slug}`;
  const ext = toInternal(node.url || node.href);
  if (isExternal(ext)) return ext;
  return null;
}

function metaFor(type, node, route) {
  switch (type) {
    case 'people':
      return node.role || node.position || node.jobTitle || '';
    case 'alumni':
      return [node.position, node.years].filter(Boolean).join(' · ');
    case 'news':
      return [node.dateDisplay || (node.date ? formatDate(node.date) : ''), node.author ? `By ${node.author}` : ''].filter(Boolean).join(' · ');
    case 'publications': {
      const authors = Array.isArray(node.authors) ? node.authors.join(', ') : node.authors;
      return [node.journal, node.year || (node.date ? String(node.date).slice(0, 4) : ''), authors ? truncate(authors, 90) : '']
        .filter(Boolean)
        .join(' · ');
    }
    case 'jobs':
      return node.date ? `Posted ${formatDate(node.date)}` : 'Open position';
    default: {
      const section = route && isInternalPath(route) ? sectionForPath(route) : null;
      return section ? section.label : '';
    }
  }
}

/**
 * /resources keeps its tools inside its page record (pages.json["/resources"].resources): SPOKE as
 * `featured`, then groups with a `page` number. Each tool becomes its own result, linked to its
 * anchor on the page that shows it ("/resources#gptr", "/resources?page=2#pinbpa").
 */
function resourceRecords(pagesData) {
  const res = pagesData?.['/resources']?.resources;
  if (!res) return [];
  const out = [];
  const add = (item, pageNo, groupTitle) => {
    if (!item?.key || !item.name) return;
    const title = String(item.name).trim();
    const route = `/resources${pageNo > 1 ? `?page=${pageNo}` : ''}#${item.key}`;
    // "Full name. Description." so the snippet reads as two sentences, not one run-on line.
    const fullName = item.fullName ? String(item.fullName).trim().replace(/([^.!?])$/, '$1.') : '';
    const text = [fullName, flat(item.html), item.since ? `Since ${item.since}.` : '']
      .filter(Boolean)
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, MAX_TEXT);
    out.push({
      type: 'pages',
      title,
      route,
      text,
      meta: ['Resources', groupTitle].filter(Boolean).join(' · '),
      image: null,
      imagePosition: null,
      date: item.since || '',
      foldTitle: fold(title),
      foldText: fold(text),
    });
  };
  if (res.featured) add(res.featured, 1, '');
  for (const group of res.groups || []) {
    for (const item of group.items || []) add(item, group.page || 1, group.title);
  }
  return out;
}

function build() {
  const records = [];
  const seen = new Set();
  const push = (rec) => {
    const id = `${rec.type}|${rec.route}`;
    if (!rec.route || seen.has(id)) return;
    seen.add(id);
    records.push(rec);
  };

  for (const src of SOURCES) {
    const data = byFile(src.file);
    if (!data) continue;
    const found = [];
    collect(data, found);
    for (const { node, key } of found) {
      const title = String(node.title ?? node.name ?? node.label).trim();
      const route = routeFor(node, key, src.base);
      if (!route) continue;
      const text = TEXT_KEYS.map((k) => flat(node[k]))
        .concat(flat(node.fields))
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, MAX_TEXT);
      push({
        type: src.type,
        title,
        route,
        text,
        meta: metaFor(src.type, node, route),
        image: node.photo || node.image || node.thumb || node.thumbnail || null,
        imagePosition: node.photoPosition || null,
        date: node.date || node.year || '',
        foldTitle: fold(title),
        foldText: fold(text),
      });
    }
  }

  resourceRecords(byFile('pages.json')).forEach(push);

  // The site's own pages from the nav, so "contact" or "alumni" always finds something.
  for (const item of site.nav) {
    for (const link of [item, ...(item.children || [])]) {
      const label = link.label === 'Overview' ? item.label : link.label;
      const route = link.href;
      if (records.some((r) => r.route === route)) continue;
      const parent = item.label !== label ? item.label : '';
      push({
        type: 'pages',
        title: label,
        route,
        text: parent,
        meta: parent || sectionForPath(route)?.label || '',
        image: null,
        date: '',
        foldTitle: fold(label),
        foldText: fold(parent),
      });
    }
  }
  return records;
}

let INDEX = null;
export function getIndex() {
  if (!INDEX) INDEX = build();
  return INDEX;
}

export function tokenize(query) {
  return fold(query)
    .split(/[^\p{L}\p{N}]+/u)
    .filter((t) => t.length > 0);
}

function escapeRe(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Search the index. Every token must match the title or text; title matches rank first. */
export function search(query) {
  const tokens = tokenize(query);
  if (!tokens.length) return [];
  const phrase = fold(query).trim();
  const results = [];
  for (const rec of getIndex()) {
    let score = 0;
    let ok = true;
    for (const t of tokens) {
      const inTitle = rec.foldTitle.indexOf(t);
      const inText = rec.foldText.indexOf(t);
      if (inTitle < 0 && inText < 0) {
        ok = false;
        break;
      }
      if (inTitle >= 0) {
        score += 10;
        if (inTitle === 0 || /[^\p{L}\p{N}]/u.test(rec.foldTitle[inTitle - 1])) score += 5;
      }
      if (inText >= 0) score += 1;
    }
    if (!ok) continue;
    if (phrase.length > 2 && rec.foldTitle.includes(phrase)) score += 20;
    if (rec.foldTitle === phrase) score += 30;
    results.push({ rec, score });
  }
  results.sort((a, b) => b.score - a.score || String(b.rec.date).localeCompare(String(a.rec.date)));
  return results.map((r) => r.rec);
}

/** A short excerpt of the record's text around the first matching token. */
export function snippet(rec, query, length = 200) {
  const tokens = tokenize(query);
  if (!rec.text) return '';
  let at = -1;
  for (const t of tokens) {
    const i = rec.foldText.indexOf(t);
    if (i >= 0 && (at < 0 || i < at)) at = i;
  }
  if (at < 0) return truncate(rec.text, length);
  const start = Math.max(0, at - 60);
  let out = rec.text.slice(start, start + length);
  if (start > 0) out = '…' + out.replace(/^\S*\s/, '');
  if (start + length < rec.text.length) out = out.replace(/\s\S*$/, '') + '…';
  return out;
}

/** Split text into [{ text, hit }] parts for highlighting. Works on the original (accented) text. */
export function highlightParts(text, query) {
  const tokens = tokenize(query).filter((t) => t.length > 1);
  if (!text || !tokens.length) return [{ text, hit: false }];
  // Fold character by character so indexes in the folded copy match the original text.
  const folded = Array.from(text, (c) => {
    const f = fold(c);
    return f.length === c.length ? f : c.toLowerCase().length === c.length ? c.toLowerCase() : c;
  }).join('');
  if (folded.length !== text.length) return [{ text, hit: false }];
  const re = new RegExp(tokens.map(escapeRe).join('|'), 'g');
  const parts = [];
  let last = 0;
  let m;
  while ((m = re.exec(folded))) {
    if (m.index > last) parts.push({ text: text.slice(last, m.index), hit: false });
    parts.push({ text: text.slice(m.index, m.index + m[0].length), hit: true });
    last = m.index + m[0].length;
    if (m[0].length === 0) re.lastIndex += 1;
  }
  if (last < text.length) parts.push({ text: text.slice(last), hit: false });
  return parts;
}
