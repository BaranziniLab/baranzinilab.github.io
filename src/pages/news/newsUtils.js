// Small helpers shared by the news pages (page-local; not part of the component API).
import news from '../../data/news.json';

export const NEWS_PAGE_SIZE = 10;

/** news.json is already newest first; keep a stable copy in that order. */
export const stories = news;

/** "By Wanjun Gu" or null when the story has no author. */
export function byline(item) {
  return item?.author ? `By ${item.author}` : null;
}

/** Split a plain-text summary on blank lines into paragraphs (the original printed it pre-line). */
export function paragraphs(text) {
  return String(text || '')
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

/** "https://www.nature.com/articles/x" -> "nature.com". */
export function hostOf(href) {
  try {
    return new URL(href).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

/** First letter upper case, for link labels lifted from mid-sentence ("our paper in …"). */
export function capitalize(text) {
  const s = String(text || '').trim();
  return s ? s[0].toUpperCase() + s.slice(1) : s;
}

/** True when the story's HTML already shows an image of its own. */
export function bodyHasImage(html) {
  return /<img\b/i.test(html || '');
}

/**
 * Figures in the old CMS were saved with alt="". They carry the story, so fall back to a
 * description built from the story title (the item name) instead of hiding them from readers.
 */
export function withImageAlt(html, alt) {
  if (!html || !alt) return html;
  const safe = String(alt).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  return html.replace(/<img\b([^>]*?)\balt=""/gi, `<img$1alt="${safe}"`).replace(/<img\b(?![^>]*\balt=)/gi, `<img alt="${safe}"`);
}

/** The /news page (1-based) that lists the story at `index`. */
export function listPageFor(index) {
  return Math.floor(Math.max(index, 0) / NEWS_PAGE_SIZE) + 1;
}

/** Link back to the list page that holds the story. */
export function listHrefFor(index) {
  const page = listPageFor(index);
  return page > 1 ? `/news?page=${page}` : '/news';
}
