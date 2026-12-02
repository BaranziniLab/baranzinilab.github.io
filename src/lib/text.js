// Small text helpers used by components and pages.
import { createElement } from 'react';

/** Strip tags from an HTML string and collapse whitespace. */
export function stripHtml(html) {
  if (!html || typeof html !== 'string') return '';
  return html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/(p|li|h[1-6]|div|tr|figcaption|blockquote)>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/\s+/g, ' ')
    .trim();
}

/** Shorten text to about `max` characters on a word boundary, ending with an ellipsis. */
export function truncate(text, max = 180) {
  if (!text || text.length <= max) return text || '';
  const cut = text.slice(0, max + 1);
  const at = cut.lastIndexOf(' ');
  return cut.slice(0, at > max * 0.6 ? at : max).replace(/[\s,.;:–—-]+$/, '') + '…';
}

/** "Sergio E. Baranzini, PhD" -> "SB". */
export function initials(name) {
  if (!name) return '';
  const words = String(name)
    .replace(/,.*$/, '')
    .replace(/\b(dr|prof|mr|ms|mrs)\.?\s+/gi, '')
    .split(/\s+/)
    .filter((w) => /^[\p{L}]/u.test(w) && !/^[\p{L}]\.$/u.test(w));
  if (!words.length) return '';
  const first = words[0][0];
  const last = words.length > 1 ? words[words.length - 1][0] : '';
  return (first + last).toUpperCase();
}

/** Lower-case and strip accents, for search and comparisons. */
export function fold(text) {
  return String(text || '')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
}

/**
 * Format an ISO date ("2026-04-27") as "April 27, 2026". Leaves anything else untouched,
 * so a pre-formatted date from the data passes through.
 */
export function formatDate(value, opts = { year: 'numeric', month: 'long', day: 'numeric' }) {
  if (!value) return '';
  if (!/^\d{4}-\d{2}(-\d{2})?/.test(String(value))) return String(value);
  const [y, m, d] = String(value).slice(0, 10).split('-').map(Number);
  const date = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString('en-US', { ...opts, timeZone: 'UTC' });
}

/**
 * Let long slash-joined labels ("Immunology/Microbiology/Molecular Biology") wrap after each slash:
 * returns the parts with a <wbr> after every "/". A string without a slash, and anything that is not a
 * string (an element, an array already processed), comes back unchanged, so calling it twice is safe.
 *   <h3>{slashBreaks(job.title)}</h3>
 * PageLayout (H1), Breadcrumbs, Row titles and the sidebar link lists apply it for you.
 */
export function slashBreaks(text) {
  if (typeof text !== 'string' || !text.includes('/')) return text;
  return text.split('/').flatMap((part, i) => (i ? ['/', createElement('wbr', { key: `wbr-${i}` }), part] : [part]));
}
