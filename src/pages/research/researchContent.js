// Turns the research pages' HTML (from pages.json) into an article outline the research pages
// can lay out: intro blocks, then sections that start at each <h2>. Nothing is added or dropped;
// every node of the source HTML ends up in exactly one block.
//
// Block types
//   { type: 'prose',   html }                        paragraphs, lists, … (rendered by <Prose>)
//   { type: 'subhead', text, href, id, level }       an <h3>/<h4> inside a section
//   { type: 'figures', items: [figure, …] }          one figure, or several consecutive ones
//   { type: 'cta',     href, label }                 a paragraph that is only a "Learn More" link
// figure = { src, alt, width, height, captionHtml }
//
// The HTML only ever reaches the page through <Prose> (which sanitizes it) or as plain strings
// passed to React (src, alt, text), so parsing it here with DOMParser is inert.

import { stripHtml, truncate } from '../../lib/text.js';

const BULLET = /^\s*[•·▪◦]\s*/;

export function slugify(text) {
  return (
    String(text || '')
      .normalize('NFKD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/&/g, ' and ')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'section'
  );
}

function parse(html) {
  const doc = new DOMParser().parseFromString(`<!doctype html><body>${html || ''}</body>`, 'text/html');
  return doc;
}

/**
 * The old CMS wrote short lists as "Genetics work includes:<br/>• GWAS<br/>• Expression Profiling".
 * Make those real lists: a lead-in <p> followed by a <ul>, with the same words.
 */
function normalizeBulletParagraphs(doc) {
  doc.body.querySelectorAll('p').forEach((p) => {
    const parts = p.innerHTML.split(/<br\s*\/?>/i);
    const isBullet = (part) => BULLET.test(part.replace(/^\s+/, '')) && Boolean(stripHtml(part).replace(BULLET, ''));
    const bullets = parts.filter(isBullet);
    if (bullets.length < 2) return;
    const firstBullet = parts.findIndex(isBullet);
    // Only the simple shape: optional lead-in lines, then bullet lines to the end.
    if (parts.slice(firstBullet).some((part) => stripHtml(part) && !isBullet(part))) return;

    const frag = doc.createDocumentFragment();
    const lead = parts.slice(0, firstBullet).filter((part) => stripHtml(part));
    if (lead.length) {
      const leadP = doc.createElement('p');
      leadP.innerHTML = lead.join('<br>').trim();
      frag.appendChild(leadP);
    }
    const ul = doc.createElement('ul');
    parts
      .slice(firstBullet)
      .filter((part) => stripHtml(part))
      .forEach((part) => {
        const li = doc.createElement('li');
        li.innerHTML = part.replace(/^\s+/, '').replace(BULLET, '').trim();
        ul.appendChild(li);
      });
    frag.appendChild(ul);
    p.replaceWith(frag);
  });
}

function headingOf(node) {
  const text = node.textContent.replace(/\s+/g, ' ').trim();
  const links = node.querySelectorAll('a[href]');
  // A heading that is one link ("International MS Microbiome Study (iMSMS)") keeps its link.
  const href = links.length === 1 && links[0].textContent.replace(/\s+/g, ' ').trim() === text ? links[0].getAttribute('href') : null;
  return { text, href };
}

function figureOf(node) {
  const img = node.tagName === 'IMG' ? node : node.querySelector('img');
  const caption = node.querySelector?.('figcaption');
  const num = (v) => (v && Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : undefined);
  return {
    src: img?.getAttribute('src') || '',
    alt: (img?.getAttribute('alt') || '').trim(),
    width: num(img?.getAttribute('width')),
    height: num(img?.getAttribute('height')),
    captionHtml: caption ? caption.innerHTML.trim() : '',
  };
}

/** <p><img></p> written by the CMS without a <figure>. */
function isImageParagraph(node) {
  if (node.tagName !== 'P') return false;
  const imgs = node.querySelectorAll('img');
  return imgs.length === 1 && !stripHtml(node.innerHTML) && node.children.length === 1;
}

/** <p><a href="/research/genetics">Learn More</a></p> */
function ctaOf(node) {
  if (node.tagName !== 'P' || node.children.length !== 1) return null;
  const a = node.children[0];
  if (a.tagName !== 'A' || !a.getAttribute('href')) return null;
  const label = a.textContent.replace(/\s+/g, ' ').trim();
  if (node.textContent.replace(/\s+/g, ' ').trim() !== label) return null;
  if (!/^(learn|read) more\b/i.test(label)) return null;
  return { href: a.getAttribute('href'), label };
}

/**
 * parseArticle(html) -> { intro: Block[], sections: [{ id, text, href, blocks: Block[] }] }
 */
export function parseArticle(html) {
  const doc = parse(html);
  normalizeBulletParagraphs(doc);

  const intro = [];
  const sections = [];
  const ids = new Set();
  const uniqueId = (text) => {
    const base = slugify(text);
    let id = base;
    for (let i = 2; ids.has(id); i += 1) id = `${base}-${i}`;
    ids.add(id);
    return id;
  };

  let blocks = intro;
  let buffer = [];
  const flush = () => {
    if (buffer.length) blocks.push({ type: 'prose', html: buffer.join('\n') });
    buffer = [];
  };
  const pushFigure = (figure) => {
    if (!figure.src) return;
    const last = blocks[blocks.length - 1];
    if (last?.type === 'figures') last.items.push(figure);
    else blocks.push({ type: 'figures', items: [figure] });
  };

  for (const node of Array.from(doc.body.childNodes)) {
    if (node.nodeType === 3) {
      if (node.textContent.trim()) {
        const p = doc.createElement('p');
        p.textContent = node.textContent.trim();
        buffer.push(p.outerHTML);
      }
      continue;
    }
    if (node.nodeType !== 1) continue;
    const tag = node.tagName;

    if (tag === 'H1' || tag === 'H2') {
      flush();
      const { text, href } = headingOf(node);
      const section = { id: uniqueId(text), text, href, blocks: [] };
      sections.push(section);
      blocks = section.blocks;
      continue;
    }
    if (tag === 'H3' || tag === 'H4' || tag === 'H5' || tag === 'H6') {
      flush();
      const { text, href } = headingOf(node);
      if (text) blocks.push({ type: 'subhead', text, href, id: uniqueId(text), level: sections.length ? 3 : 2 });
      continue;
    }
    if (tag === 'FIGURE' || tag === 'IMG' || isImageParagraph(node)) {
      flush();
      pushFigure(figureOf(node));
      continue;
    }
    const cta = ctaOf(node);
    if (cta) {
      flush();
      blocks.push({ type: 'cta', ...cta });
      continue;
    }
    buffer.push(node.outerHTML);
  }
  flush();
  return { intro, sections };
}

/** First sentence of a text (up to the first . ! or ? followed by a space or the end). */
export function firstSentence(text) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  const match = clean.match(/^[\s\S]+?[.!?](?=\s+[A-Z(“"]|$)/);
  return match ? match[0] : clean;
}

/** A topic page's own opening sentence: its lead, or else its first paragraph. */
export function topicBlurb(page, max = 150) {
  if (!page) return '';
  const source = page.lead || stripHtml((String(page.html || '').match(/<p[^>]*>([\s\S]*?)<\/p>/i) || [])[1] || '');
  return truncate(firstSentence(source), max);
}

/** Plain text of a caption, for alt text fallbacks. */
export function captionText(html) {
  return stripHtml(html);
}
