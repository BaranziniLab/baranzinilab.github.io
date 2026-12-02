// Lookups shared by the publications list and the publication detail page.
import publications from '../../data/publications.json';
import journals from '../../data/journals.json';
import people from '../../data/people.json';
import { fold } from '../../lib/text.js';

export { publications, journals, people };

/** "Nature reviews. Neurology" -> "nature-reviews-neurology" (same rule as the journal slugs). */
export function slugify(text) {
  return fold(text)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const journalByKey = new Map(journals.map((j) => [j.slug, j]));

/** Journals in the filter, A–Z (case- and accent-insensitive). */
export const journalOptions = [...journals].sort((a, b) =>
  fold(a.name).localeCompare(fold(b.name), 'en', { numeric: true }),
);

/** Years that have publications, newest first, with their counts. */
export const yearOptions = (() => {
  const counts = new Map();
  publications.forEach((p) => {
    if (p.year != null) counts.set(String(p.year), (counts.get(String(p.year)) || 0) + 1);
  });
  return [...counts.entries()].sort((a, b) => Number(b[0]) - Number(a[0])).map(([year, count]) => ({ year, count }));
})();

/**
 * Resolve a ?journal= value to a journal record. Accepts the journal key (journals.json slug,
 * publications[].journalKey), the legacy journal-page slug (publications[].journalSlug), or a
 * slugified name / abbreviation. Returns null when nothing matches.
 */
export function findJournal(value) {
  if (!value) return null;
  const v = slugify(value);
  if (journalByKey.has(v)) return journalByKey.get(v);
  const viaPub = publications.find((p) => p.journalSlug === v || slugify(p.journal) === v || slugify(p.journalAbbrev) === v);
  if (viaPub) return journalByKey.get(viaPub.journalKey) || null;
  return journals.find((j) => slugify(j.name) === v || slugify(j.abbrev) === v) || null;
}

export function journalFor(pub) {
  return journalByKey.get(pub.journalKey) || null;
}

/** Folded text a title/author search runs against. */
const haystack = new Map(
  publications.map((p) => [p.slug, fold([p.title, p.authors, p.journal, journalLabel(p.journal), p.journalAbbrev].filter(Boolean).join(' '))]),
);

/** Every word of the query must appear in the title, authors or journal. */
export function matchesQuery(pub, query) {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const text = haystack.get(pub.slug) || '';
  return words.every((w) => text.includes(w));
}

/** Lab members whose publication list contains this publication. */
export function membersFor(slug) {
  return people.filter(
    (person) =>
      (person.publications || []).includes(slug) || (person.publicationList || []).some((entry) => entry && entry.slug === slug),
  );
}

/**
 * A journal title as shown: NLM writes the registered mark as "(R)" ("Neurology(R) neuroimmunology &
 * neuroinflammation"); show the mark itself. The data, the filter keys and the search keep the NLM text.
 */
export function journalLabel(name) {
  return name ? String(name).replace(/\(R\)/g, '®') : name;
}

/** "2026 Feb" -> "2026"; null when the text does not start with a year. */
function leadingYear(text) {
  const m = /^(\d{4})\b/.exec(String(text || '').trim());
  return m ? m[1] : null;
}

/**
 * True when the PubMed date falls in the publication's year. `year` is the year the original site
 * listed (the online year); `date` is the PubMed issue date, which for papers published online late in
 * a year can fall in the next one (year 2025, date "2026 Feb").
 */
export function dateInYear(pub) {
  if (!pub.date) return false;
  if (pub.year == null) return true;
  const y = leadingYear(pub.date);
  return !y || y === String(pub.year);
}

/**
 * The date shown next to the year groups: the PubMed date when it falls in the publication's year,
 * otherwise the year itself, so a row never shows a date from another year than its group.
 */
export function listDate(pub) {
  if (dateInYear(pub)) return pub.date;
  return pub.year != null ? String(pub.year) : pub.date || null;
}

/**
 * The volume(issue):pages part, or null when PubMed has none: an article ahead of print carries its
 * bare article number there ("13524585261447695"), which reads as noise in a list row.
 */
export function listCitation(pub) {
  const c = pub.citation ? String(pub.citation).trim() : '';
  return c && !/^\d{9,}$/.test(c) ? c : null;
}

/** Publications grouped under their year, keeping the data order. */
export function groupByYear(items) {
  const groups = [];
  items.forEach((pub) => {
    const year = pub.year != null ? String(pub.year) : 'Undated';
    const last = groups[groups.length - 1];
    if (last && last.year === year) last.items.push(pub);
    else groups.push({ year, items: [pub] });
  });
  return groups;
}

/** "https://…" values in extra fields render as links. */
export function isUrl(value) {
  return typeof value === 'string' && /^https?:\/\/\S+$/i.test(value.trim());
}
