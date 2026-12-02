// Small helpers shared by the People pages (team, profile, alumni). Page-local on purpose.
import { fold } from '../../lib/text.js';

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

/**
 * Square-crop framing for the few photos whose face sits off-centre or small in the original
 * picture (the team list and the profile both show them as 1:1 headshots). `position` is the
 * crop's object-position; `zoom` scales the cropped photo about `origin` (a point in the square)
 * so the face fills the frame like the other headshots. Same pictures, framed tighter.
 * Everyone else keeps people.json's photoPosition.
 */
const PORTRAIT_FRAMING = {
  // Selfie, portrait format: the face is in the lower half, so crop from the bottom.
  'ilan-ladabaum': { position: '50% 100%' },
  // Nearly square, wide shot: shelves above a small face, so the crop alone cannot centre it.
  'hope-giron-bsba': { position: '50% 54%', zoom: 1.6, origin: '52% 40%' },
};

export function portraitFraming(person) {
  const framing = PORTRAIT_FRAMING[person.slug] || {};
  return {
    position: framing.position || person.photoPosition || undefined,
    zoom: framing.zoom || null,
    origin: framing.origin || '50% 50%',
  };
}

/**
 * Alumni field values: the CMS stored the rotation checkbox as the literal "True". Three records
 * on the old site (/node/1726, /node/1731, /node/1736) also stored the institution one letter
 * short, "University of California, San Francisc", which reads as clipped text; it is the same
 * institution the other records spell in full, so complete that one word.
 */
export function fieldValue(value) {
  if (value === true || value === 'True' || value === 'true') return 'Yes';
  if (typeof value === 'string') return value.replace(/\bSan Francisc$/, 'San Francisco');
  return value;
}
