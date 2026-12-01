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
  publications.map((p) => [p.slug, fold([p.title, p.authors, p.journal, p.journalAbbrev].filter(Boolean).join(' '))]),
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
