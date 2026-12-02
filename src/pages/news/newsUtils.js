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
 * Art direction for the story images a centred 4:3 crop would spoil (page-local; the data
 * carries no crop hints). Anything not listed is cropped from the centre (photos, banners).
 * fit 'contain' shows the whole image on the thumbnail's --fill tile; NewsPage.css blends it,
 * so a figure's white background turns into the tile instead of a white box on the white page.
 */
const IMAGE_CROPS = {
  // ACTRIMS-ECTRIMS logo: show it whole on the tile instead of a blown-up "MS".
  '/images/news/img-9568-0.png': { fit: 'contain' },
  // Wide banner: keep its "NSF Convergence Accelerator" title, which sits at the left.
  '/images/news/convergence-accelerator-banner-v07.jpg': { position: '4% 50%' },
  // Paper figures and diagrams on white: whole, on the tile, never clipped at the edges.
  '/images/news/fig5.jpg': { fit: 'contain' }, // KG-RAG framework
  '/images/news/figure5-v2.png': { fit: 'contain' }, // KG-RAG framework (Karthik's preprint)
  '/images/news/41586-2023-6250-fig2-html.png': { fit: 'contain' }, // Manhattan plot (Nature)
  '/images/news/charlottepaper.jpeg': { fit: 'contain' }, // EMR patient timelines and table
  '/images/news/41467-2019-9773-fig1-html-0.png': { fit: 'contain' }, // research highlights figure
};

/** Row thumbnail for a story: { src, alt, fit?, position? } or undefined. */
export function thumbFor(item) {
  if (!item?.image) return undefined;
  return { src: item.image, alt: item.imageAlt || '', ...IMAGE_CROPS[item.image] };
}

/**
 * Stories whose list image is not the story's own picture, so the article page must not show it
 * as its lead figure. The old /node/1651 article showed Adil's photo (adil_harroud_1.jpg, recovered
 * and now in the story's own HTML); the MS Virtual 2020 logo appeared only as its thumbnail on the
 * /news list.
 */
const LIST_ONLY_IMAGE = new Set(['adil-harround-was-recognized-as-best-young-presenter-at-actrims']);

/**
 * The lead figure an article page shows above its text, or null. Only when the story body does
 * not already show the image (or another figure standing in for it), and never a list-only image.
 */
export function leadImageFor(item) {
  if (!item?.image || item.imageInBody || bodyHasImage(item.html)) return null;
  if (LIST_ONLY_IMAGE.has(item.slug)) return null;
  return { src: item.image, alt: item.imageAlt || item.title };
}

/** Story titles above this length set the H1 at the long-title size (two or three lines, not four). */
const LONG_STORY_TITLE = 40;

export function titleSizeFor(title) {
  return String(title || '').length > LONG_STORY_TITLE ? 'long' : 'default';
}

const decodeHref = (href) => String(href || '').replace(/&amp;/g, '&').trim();

/** The story's links that its HTML does not already show (so nothing is listed twice). */
export function linksOutsideBody(item) {
  const inBody = new Set([...String(item?.html || '').matchAll(/href="([^"]*)"/gi)].map((m) => decodeHref(m[1])));
  return (item?.links || []).filter((l) => l?.href && !inBody.has(decodeHref(l.href)));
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
