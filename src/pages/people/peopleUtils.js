// Small helpers shared by the People pages (team, profile, alumni). Page-local on purpose.
import { fold } from '../../lib/text.js';

/** "M_Neurology" (the old CMS taxonomy term) -> "Neurology". */
export function departmentOf(person) {
  if (person.department) return person.department;
  if (person.departmentRaw) return String(person.departmentRaw).replace(/^[A-Z]_/, '').replace(/_/g, ' ');
  return null;
}

/**
 * The team-page teaser. The old site cut some teasers mid-sentence; mark the cut with an
 * ellipsis so a fully shown teaser never ends abruptly.
 */
export function teaserOf(person) {
  const text = String(person.teaser || '').trim();
  if (!text) return '';
  return /[.!?…)"'”’]$/.test(text) ? text : `${text}…`;
}

/** "Sergio Baranzini, PhD" -> "baranzini" (folded), for highlighting "Baranzini SE" in author lists. */
export function surnameKey(name) {
  const words = String(name || '')
    .replace(/,.*$/, '')
    .trim()
    .split(/\s+/);
  return fold(words[words.length - 1] || '').replace(/[^a-z]/g, '');
}

/** Alumni field values: the CMS stored the rotation checkbox as the literal "True". */
export function fieldValue(value) {
  if (value === true || value === 'True' || value === 'true') return 'Yes';
  return value;
}
