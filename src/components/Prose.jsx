import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router';
import DOMPurify from 'dompurify';
import { asset, isExternal, isFilePath, isInternalPath, isSiblingSite, siblingHref, stripBase, toInternal } from '../lib/url.js';
import './Prose.css';

/**
 * Renders an HTML string from the JSON data with the site's reading typography.
 *
 * <Prose html={page.html} />
 * <Prose html={person.bio} size="sm" />        14px for sidebars / dense blocks
 * <Prose>{children}</Prose>                    plain JSX gets the same typography
 *
 * What it does to the HTML (in this order):
 *  1. Sanitizes it (DOMPurify): scripts, styles, event handlers and unknown iframes are removed.
 *     Iframes are kept only from YouTube, Vimeo, Google (Maps/Docs/Drive), UCSF and Box.
 *  2. Links: https://baranzinilab.ucsf.edu/x becomes /x; internal links get the deploy base;
 *     external links, and the org's other Pages sites (/pkoi/, /tkoi/, /MedCP/, …; see siblingHref),
 *     open in a new tab with rel="noopener noreferrer".
 *  3. Images: root-relative src gets the deploy base; loading="lazy", decoding="async"; an image
 *     that fails to load is hidden (its figure too, if it is alone in it).
 *  4. Iframes are wrapped in a responsive 16:9 box; tables in a horizontal scroller.
 *  5. Clicks on internal links navigate client-side (no full reload).
 *
 * Props: html (string), size ('md' 16px | 'sm' 14px), measure (line-length cap: 'narrow' 68ch for
 * editorial pages | 'default' or true 72ch | 'none' or false, the default: the column's width),
 * as ('div'), className, children.
 */

const MEASURES = { narrow: 'narrow', default: 'default', true: 'default' };

const IFRAME_HOSTS = /^(https?:)?\/\/([a-z0-9-]+\.)*(youtube\.com|youtube-nocookie\.com|youtu\.be|vimeo\.com|google\.com|ucsf\.edu|box\.com|spoke\.rbvi\.ucsf\.edu)\//i;

let hooked = false;
function ensureHooks() {
  if (hooked) return;
  hooked = true;
  DOMPurify.addHook('uponSanitizeElement', (node, data) => {
    if (data.tagName === 'iframe') {
      const src = node.getAttribute('src') || '';
      if (!IFRAME_HOSTS.test(src)) node.parentNode?.removeChild(node);
    }
  });
}

const PURIFY_CONFIG = {
  ADD_TAGS: ['iframe'],
  ADD_ATTR: ['allow', 'allowfullscreen', 'frameborder', 'target', 'loading', 'scope', 'colspan', 'rowspan'],
  FORBID_TAGS: ['style', 'script', 'form', 'input', 'button', 'textarea', 'select'],
  FORBID_ATTR: ['style', 'class'],
};

function transform(html) {
  ensureHooks();
  const clean = DOMPurify.sanitize(String(html || ''), PURIFY_CONFIG);
  const tpl = document.createElement('template');
  tpl.innerHTML = clean;
  const root = tpl.content;

  root.querySelectorAll('a[href]').forEach((a) => {
    const raw = a.getAttribute('href').trim();
    const href = toInternal(raw);
    if (isInternalPath(href)) {
      a.setAttribute('href', asset(href));
      a.removeAttribute('target');
      if (!isFilePath(href)) a.setAttribute('data-internal', '');
    } else if (isExternal(href)) {
      a.setAttribute('href', isSiblingSite(href) ? siblingHref(href) : href);
      a.setAttribute('target', '_blank');
      a.setAttribute('rel', 'noopener noreferrer');
    }
  });

  root.querySelectorAll('img').forEach((img) => {
    const src = img.getAttribute('src');
    if (src) img.setAttribute('src', asset(src));
    img.setAttribute('loading', 'lazy');
    img.setAttribute('decoding', 'async');
    if (!img.hasAttribute('alt')) img.setAttribute('alt', '');
  });

  root.querySelectorAll('iframe').forEach((frame) => {
    if (frame.parentElement?.classList.contains('prose__embed')) return;
    const box = document.createElement('div');
    box.className = 'prose__embed';
    frame.setAttribute('loading', 'lazy');
    if (!frame.getAttribute('title')) frame.setAttribute('title', 'Embedded content');
    frame.removeAttribute('width');
    frame.removeAttribute('height');
    frame.replaceWith(box);
    box.appendChild(frame);
  });

  root.querySelectorAll('table').forEach((table) => {
    const box = document.createElement('div');
    box.className = 'prose__table';
    table.replaceWith(box);
    box.appendChild(table);
  });

  // Empty paragraphs (&nbsp; spacers from the old CMS) add uneven gaps.
  root.querySelectorAll('p').forEach((p) => {
    if (!p.textContent.replace(/ /g, ' ').trim() && !p.querySelector('img, iframe, br + *')) p.remove();
  });

  return tpl.innerHTML;
}

export function Prose({ html, size = 'md', measure = false, as: Tag = 'div', className = '', children, ...rest }) {
  const ref = useRef(null);
  const navigate = useNavigate();
  const markup = useMemo(() => (html != null ? transform(html) : null), [html]);

  const onClick = useCallback(
    (event) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const a = event.target.closest?.('a[data-internal]');
      if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
      const href = stripBase(a.getAttribute('href'));
      if (href.startsWith('#')) return;
      event.preventDefault();
      navigate(href);
    },
    [navigate],
  );

  // Hide images that fail to load (error does not bubble, so listen in the capture phase).
  useEffect(() => {
    const node = ref.current;
    if (!node) return undefined;
    const onError = (e) => {
      const el = e.target;
      if (el?.tagName !== 'IMG') return;
      const fig = el.closest('figure');
      if (fig && fig.querySelectorAll('img').length === 1) fig.hidden = true;
      else el.hidden = true;
    };
    node.addEventListener('error', onError, true);
    // Images that already failed before the listener attached.
    node.querySelectorAll('img').forEach((img) => {
      if (img.complete && img.naturalWidth === 0 && img.getAttribute('src')) onError({ target: img });
    });
    return () => node.removeEventListener('error', onError, true);
  }, [markup]);

  const m = MEASURES[String(measure)];
  const cls = ['prose', `prose--${size}`, m ? 'prose--measure' : '', m === 'narrow' ? 'prose--measure-narrow' : '', className]
    .filter(Boolean)
    .join(' ');

  if (markup == null) {
    return (
      <Tag ref={ref} className={cls} onClick={onClick} {...rest}>
        {children}
      </Tag>
    );
  }
  return <Tag ref={ref} className={cls} onClick={onClick} dangerouslySetInnerHTML={{ __html: markup }} {...rest} />;
}

export default Prose;
