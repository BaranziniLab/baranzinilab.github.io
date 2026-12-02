// Runs INSIDE the page (passed to page.evaluate). Returns layout issues for the current viewport.
// Kept dependency-free and self-contained; see check-layout.mjs for the meaning of each check.
export function analyzePage(opts) {
  const { checkTapTargets = false, tapMin = 24, overlapMin = 2 } = opts || {};
  const issues = [];
  const vw = document.documentElement.clientWidth || window.innerWidth;
  const VIS = { opacityProperty: true, visibilityProperty: true, contentVisibilityAuto: true };

  const describe = (el) => {
    if (!el || el.nodeType !== 1) return String(el);
    let s = el.tagName.toLowerCase();
    if (el.id) s += `#${el.id}`;
    const cls = [...el.classList].slice(0, 3);
    if (cls.length) s += '.' + cls.join('.');
    const parent = el.parentElement;
    if (parent && parent !== document.body) {
      let p = parent.tagName.toLowerCase();
      const pc = [...parent.classList].slice(0, 2);
      if (pc.length) p += '.' + pc.join('.');
      s = `${p} > ${s}`;
    }
    return s;
  };
  const textOf = (el) => (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 80);
  // Visually-hidden patterns (sr-only: a 1px box with overflow hidden / clip) count as invisible.
  const clippedAway = (el) => {
    for (let a = el, i = 0; a && a !== document.body && i < 5; a = a.parentElement, i++) {
      const r = a.getBoundingClientRect();
      if (r.width <= 1 || r.height <= 1) {
        const cs = getComputedStyle(a);
        if (cs.overflow !== 'visible' || cs.clipPath !== 'none' || cs.clip !== 'auto') return true;
      }
    }
    return false;
  };
  const visible = (el) => {
    if (!el.checkVisibility || !el.checkVisibility(VIS)) return false;
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return false;
    return !clippedAway(el);
  };
  const ignored = (el) => Boolean(el.closest('[data-qa-ignore], .sr-only, [aria-hidden="true"]'));
  const all = [...document.body.querySelectorAll('*')].filter((el) => !['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE'].includes(el.tagName));

  // 1. Horizontal overflow of the document.
  const docW = Math.max(document.documentElement.scrollWidth, document.body.scrollWidth);
  if (docW > window.innerWidth + 1) {
    issues.push({ type: 'horizontal-overflow', detail: `document scrollWidth ${docW}px > viewport ${window.innerWidth}px` });
  }

  // 2. Elements wider than (or poking out of) the viewport, unless an ancestor clips them inside the viewport.
  const wide = new Set();
  for (const el of all) {
    if (!visible(el) || el.closest('.sr-only')) continue;
    const r = el.getBoundingClientRect();
    if (r.right <= vw + 1 && r.left >= -1) continue;
    let clipped = false;
    for (let a = el.parentElement; a && a !== document.documentElement; a = a.parentElement) {
      const cs = getComputedStyle(a);
      if (cs.overflowX !== 'visible') {
        const ar = a.getBoundingClientRect();
        if (ar.right <= vw + 1 && ar.left >= -1) {
          clipped = true;
          break;
        }
      }
    }
    if (clipped) continue;
    if (el.parentElement && wide.has(el.parentElement)) {
      wide.add(el);
      continue;
    }
    wide.add(el);
    issues.push({
      type: 'wider-than-viewport',
      element: describe(el),
      detail: `left ${Math.round(r.left)} right ${Math.round(r.right)} width ${Math.round(r.width)} (viewport ${vw})`,
      text: textOf(el),
    });
  }

  // Text line boxes per element (direct text nodes only), trimmed to the line-height.
  const textBoxes = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const byEl = new Map();
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (!n.nodeValue.trim()) continue;
    const el = n.parentElement;
    if (!el || ignored(el)) continue;
    if (!byEl.has(el)) byEl.set(el, []);
    byEl.get(el).push(n);
  }
  for (const [el, nodes] of byEl) {
    if (!visible(el)) continue;
    const cs = getComputedStyle(el);
    if ((cs.position === 'absolute' || cs.position === 'fixed') && cs.pointerEvents === 'none') continue;
    const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.25;
    const rects = [];
    for (const n of nodes) {
      const range = document.createRange();
      range.selectNodeContents(n);
      for (const r of range.getClientRects()) {
        if (r.width < 1 || r.height < 1) continue;
        let top = r.top;
        let bottom = r.bottom;
        if (r.height > lh) {
          const extra = (r.height - lh) / 2;
          top += extra;
          bottom -= extra;
        }
        rects.push({ left: r.left, right: r.right, top: top + window.scrollY, bottom: bottom + window.scrollY });
      }
    }
    if (rects.length) textBoxes.push({ el, rects });
  }

  // 3. Overlapping text between unrelated elements. A pair only counts when both texts are
  //    actually visible at the overlap: text covered by an opaque layer (an open menu panel,
  //    a dropdown) is occluded, not colliding.
  const startY = window.scrollY;
  const transparent = (c) => !c || c === 'transparent' || /rgba\([^)]*,\s*0\)$/.test(c);
  const occluded = (el, x, yDoc) => {
    let y = yDoc - window.scrollY;
    if (y < 1 || y > window.innerHeight - 1) {
      window.scrollTo(0, Math.max(0, yDoc - window.innerHeight / 2));
      y = yDoc - window.scrollY;
    }
    const stack = document.elementsFromPoint(x, y);
    const idx = stack.findIndex((s) => s === el || el.contains(s));
    if (idx < 0) return true;
    for (let k = 0; k < idx; k++) {
      const s = stack[k];
      if (s.contains(el)) continue;
      if (!transparent(getComputedStyle(s).backgroundColor)) return true;
    }
    return false;
  };
  const flat = [];
  textBoxes.forEach((tb, i) => tb.rects.forEach((r) => flat.push({ ...r, i })));
  flat.sort((a, b) => a.top - b.top);
  const reported = new Set();
  for (let a = 0; a < flat.length; a++) {
    const A = flat[a];
    for (let b = a + 1; b < flat.length; b++) {
      const B = flat[b];
      if (B.top >= A.bottom - overlapMin) break;
      if (A.i === B.i) continue;
      const w = Math.min(A.right, B.right) - Math.max(A.left, B.left);
      const h = Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top);
      if (w <= overlapMin || h <= overlapMin) continue;
      const ea = textBoxes[A.i].el;
      const eb = textBoxes[B.i].el;
      if (ea.contains(eb) || eb.contains(ea)) continue;
      const key = A.i < B.i ? `${A.i}|${B.i}` : `${B.i}|${A.i}`;
      if (reported.has(key)) continue;
      reported.add(key);
      const cx = (Math.max(A.left, B.left) + Math.min(A.right, B.right)) / 2;
      const cy = (Math.max(A.top, B.top) + Math.min(A.bottom, B.bottom)) / 2;
      if (occluded(ea, cx, cy) || occluded(eb, cx, cy)) continue;
      issues.push({
        type: 'overlapping-text',
        element: describe(ea),
        other: describe(eb),
        detail: `${Math.round(w)}x${Math.round(h)}px overlap at (${Math.round(Math.max(A.left, B.left))}, ${Math.round(Math.max(A.top, B.top))})`,
        text: `"${textOf(ea).slice(0, 40)}" / "${textOf(eb).slice(0, 40)}"`,
      });
    }
  }

  if (window.scrollY !== startY) window.scrollTo(0, startY);

  // 4. Text clipped by overflow: hidden/clip (not scroll containers, not ellipsis, not line-clamp).
  for (const el of all) {
    const cs = getComputedStyle(el);
    const ox = cs.overflowX;
    const oy = cs.overflowY;
    const clipX = ox === 'hidden' || ox === 'clip';
    const clipY = oy === 'hidden' || oy === 'clip';
    if (!clipX && !clipY) continue;
    if (!visible(el) || el.closest('.sr-only') || !el.textContent.trim()) continue;
    const r = el.getBoundingClientRect();
    if (r.width <= 2 || r.height <= 2) continue;
    const box = {
      left: r.left + el.clientLeft,
      top: r.top + el.clientTop,
      right: r.left + el.clientLeft + el.clientWidth,
      bottom: r.top + el.clientTop + el.clientHeight,
    };
    const ellipsis = cs.textOverflow === 'ellipsis';
    const clamped = cs.webkitLineClamp && cs.webkitLineClamp !== 'none';
    let hit = null;
    const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = tw.nextNode(); n && !hit; n = tw.nextNode()) {
      if (!n.nodeValue.trim()) continue;
      const pe = n.parentElement;
      if (!pe || ignored(pe) || !visible(pe)) continue;
      const pcs = getComputedStyle(pe);
      const peEllipsis = ellipsis || pcs.textOverflow === 'ellipsis';
      const range = document.createRange();
      range.selectNodeContents(n);
      for (const tr of range.getClientRects()) {
        if (tr.width < 1) continue;
        const outX = clipX && !peEllipsis && (tr.right > box.right + 2 || tr.left < box.left - 2);
        const lh = parseFloat(pcs.lineHeight) || tr.height;
        const slack = Math.max(2, (tr.height - lh) / 2 + 1);
        const outY = clipY && !clamped && (tr.bottom > box.bottom + slack || tr.top < box.top - slack);
        if (outX || outY) {
          hit = { axis: outX ? 'x' : 'y', text: n.nodeValue.trim().slice(0, 60) };
          break;
        }
      }
    }
    if (hit) {
      issues.push({ type: 'clipped-text', element: describe(el), detail: `text cut off on the ${hit.axis} axis`, text: hit.text });
    }
  }

  // 4b. Placeholders cut off: a single-line field whose placeholder is wider than the input's
  //     content box and that has no text-overflow: ellipsis (on the input or its ::placeholder)
  //     shows a hint chopped mid-word ("Search people, research, publicatic"). Checked whether or
  //     not the field currently has a value, since clearing it brings the placeholder back.
  const PLACEHOLDER_TYPES = new Set(['text', 'search', 'email', 'url', 'tel', 'password', 'number']);
  const measureCtx = document.createElement('canvas').getContext('2d');
  const transformText = (text, t) => {
    if (t === 'uppercase') return text.toUpperCase();
    if (t === 'lowercase') return text.toLowerCase();
    if (t === 'capitalize') return text.replace(/(^|\s)(\S)/g, (m, s, c) => s + c.toUpperCase());
    return text;
  };
  for (const el of document.querySelectorAll('input[placeholder]')) {
    if (!PLACEHOLDER_TYPES.has((el.getAttribute('type') || 'text').toLowerCase())) continue;
    const hint = el.getAttribute('placeholder').trim();
    if (!hint || !visible(el) || ignored(el) || el.closest('[inert]')) continue;
    const cs = getComputedStyle(el);
    const ps = getComputedStyle(el, '::placeholder');
    if (cs.textOverflow === 'ellipsis' || ps.textOverflow === 'ellipsis') continue;
    const box = el.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0);
    if (box <= 0) continue;
    measureCtx.font = [ps.fontStyle, ps.fontWeight, ps.fontSize, ps.fontFamily].join(' ');
    measureCtx.letterSpacing = ps.letterSpacing === 'normal' ? '0px' : ps.letterSpacing;
    const width = measureCtx.measureText(transformText(hint, ps.textTransform)).width;
    if (width > box + 1) {
      issues.push({
        type: 'clipped-placeholder',
        element: describe(el),
        detail: `placeholder needs ${Math.round(width)}px, content box is ${Math.round(box)}px, no ellipsis${el.value ? ' (hidden while the field has a value)' : ''}`,
        text: hint.slice(0, 60),
      });
    }
  }

  // 5. Broken images that are still visible.
  for (const img of document.images) {
    if (!img.getAttribute('src')) continue;
    if (img.complete && img.naturalWidth === 0 && visible(img)) {
      issues.push({ type: 'broken-image', element: describe(img), detail: img.currentSrc || img.src });
    }
  }

  // 6. Tap targets smaller than 24px (WCAG 2.5.8), on phone widths only. Inline links inside a
  //    sentence and targets with 24px of clear space around their centre are exempt.
  if (checkTapTargets) {
    const sel = 'a[href], button, input:not([type="hidden"]), select, textarea, summary, [role="button"], [role="link"], [tabindex]:not([tabindex="-1"])';
    const targets = [...document.querySelectorAll(sel)].filter((el) => visible(el) && !el.closest('.sr-only') && !el.closest('[inert]'));
    const rectsT = targets.map((el) => el.getBoundingClientRect());
    targets.forEach((el, i) => {
      const r = rectsT[i];
      if (r.width >= tapMin && r.height >= tapMin) return;
      const cs = getComputedStyle(el);
      if (cs.display === 'inline' && el.tagName === 'A') {
        const parentText = (el.parentElement?.textContent || '').trim().length;
        if (parentText > (el.textContent || '').trim().length + 8) return; // inline in text
      }
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const half = tapMin / 2;
      const zone = { left: cx - half, right: cx + half, top: cy - half, bottom: cy + half };
      const crowded = rectsT.some((o, j) => {
        if (j === i || targets[j].contains(el) || el.contains(targets[j])) return false;
        return o.left < zone.right && o.right > zone.left && o.top < zone.bottom && o.bottom > zone.top;
      });
      if (!crowded) return;
      issues.push({
        type: 'small-tap-target',
        element: describe(el),
        detail: `${Math.round(r.width)}x${Math.round(r.height)}px`,
        text: textOf(el) || el.getAttribute('aria-label') || '',
      });
    });
  }

  return { issues, scrollWidth: docW, viewport: window.innerWidth, height: document.documentElement.scrollHeight };
}
