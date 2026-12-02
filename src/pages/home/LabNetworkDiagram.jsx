import { useEffect, useId, useRef, useState } from 'react';
import { useHref, useNavigate } from 'react-router';
import './LabNetworkDiagram.css';

/**
 * The lab's research map: "Baranzini Lab" at the root, three research domains around it
 * (Genetics, Immunology, Data Science), each with its hub and its leaves.
 * Native SVG in two layouts, switched by a container query on the figure:
 * - wide (container ≥ 600px): a horizontal tree. The lab at the left, three domain zones stacked at
 *   the right; each zone holds its hub, then its leaves, then GWAS → Pathway Analysis as a third
 *   column. Scales with the column (viewBox 600 units wide = 1px per unit at 600px), up to the prose
 *   measure, so its smallest text is never under 12px.
 * - narrow (< 600px): a vertical file tree. The lab on top, a trunk down the left, the zones
 *   stacked full width with indented rows on short elbows. Drawn 1:1 in px (no viewBox), so its text
 *   is exactly the site's 12–16px at every phone width; the zones stretch to the column.
 * The SVG carries its own structure for assistive tech (nested role="list"), and the three domain
 * labels are real links (href with the router base; a plain click navigates client-side).
 * Usage: <LabNetworkDiagram />   Props: className (on the <figure>).
 */

const CENTER_LABEL = 'Baranzini Lab';

const DOMAINS = [
  {
    key: 'genetics',
    label: 'Genetics',
    to: '/research/genetics',
    hub: 'Genetics',
    leaves: [
      { label: 'GWAS', children: [{ label: 'Pathway Analysis' }] },
      { label: 'Expression profiling' },
      { label: 'Genome/Exome sequencing' },
    ],
  },
  {
    key: 'immunology',
    label: 'Immunology',
    to: '/research/immunology',
    hub: 'Microbiome',
    leaves: [{ label: 'iMSMS' }, { label: 'role of IgA' }, { label: 'molecular mimicry' }],
  },
  {
    key: 'data-science',
    label: 'Data Science',
    to: '/research/data-science',
    hub: 'Data integration (SPOKE)',
    leaves: [{ label: 'Drug repurposing' }, { label: 'Precision Medicine' }],
  },
];

/* ── Text measure ─────────────────────────────────────────
   Figtree advance widths in 1/1000 em (measured from @fontsource-variable/figtree with canvas
   measureText; the per-glyph sum is within 1% of the shaped width of every label here). Node sizes
   come from these, plus SAFETY and padding, so a label never touches its box edge. */
const GLYPHS = ' abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-/().,&';
const GLYPHS_CAPS = ' ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-/&';
const ADVANCES = {
  400: [GLYPHS, '247 510 586 541 586 546 369 587 558 232 269 485 220 851 558 580 591 578 338 466 378 558 520 784 475 526 491 677 611 721 688 592 543 760 751 271 515 610 520 846 774 776 579 780 626 614 552 707 693 960 614 604 641 641 413 559 544 621 575 566 537 614 566 417 389 352 352 208 226 644'],
  600: [GLYPHS, '241 524 592 544 591 551 384 596 565 250 282 517 236 864 564 581 597 586 363 466 393 564 542 815 512 556 483 699 612 723 695 590 550 750 750 282 537 644 530 853 774 783 594 785 637 610 572 705 711 975 653 630 635 645 419 571 551 628 578 574 548 613 574 411 415 370 370 232 245 646'],
  700: [GLYPHS_CAPS, '238 714 612 725 700 589 554 743 750 289 552 666 537 857 773 787 603 789 645 607 584 704 722 985 679 647 632 648 422 579 556 633 581 580 556 612 580 408 432 647'],
};
const ADVANCE = Object.fromEntries(
  Object.entries(ADVANCES).map(([weight, [glyphs, list]]) => {
    const values = list.split(' ').map((n) => Number(n) / 1000);
    return [weight, Object.fromEntries([...glyphs].map((ch, i) => [ch, values[i]]))];
  }),
);
const FALLBACK_EM = 0.68; // any glyph not in the table: wider than the average capital
const SAFETY = 1.02;

function textWidth(text, { size, weight, tracking = 0 }) {
  const table = ADVANCE[weight];
  const chars = [...text];
  let em = 0;
  for (const ch of chars) em += table[ch] ?? table[ch.toUpperCase()] ?? FALLBACK_EM;
  em += tracking * Math.max(0, chars.length - 1);
  return em * size * SAFETY;
}

/** Greedy word wrap to maxWidth (used for a hub label that is too long for the wide hub column). */
function wrap(text, type, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (line && textWidth(next, type) > maxWidth) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

/* ── Type and geometry (user units; 1 unit = 1px in the narrow layout and at 600px wide) ── */
const TYPE = {
  center: { size: 16, weight: 600 },
  hub: { size: 14, weight: 600, lineHeight: 18 },
  leaf: { size: 13, weight: 400 },
  kicker: { size: 12, weight: 700, tracking: 0.2, lineHeight: 16 },
};
// Figtree's line box is ascent 0.95 + descent 0.25, so a baseline 0.35em below a box's centre line
// centres the text the way CSS does.
const BASELINE = 0.35;

const CENTER_BOX = { h: 40, padX: 18 };
const HUB_BOX = { h: 32, padL: 14, padR: 14, padY: 7 };
const LEAF_BOX = { h: 28, padX: 10 };
const ROW_PITCH = 36; // leaf height + 8
const MARKER = { hub: 7, leaf: 6 };
const KICKER = { bar: 3, gap: 10, ringPad: 6 };
const ZONE_RADIUS = 14;
const WIDE_WIDTH = 600; // viewBox width = the narrowest container that gets the wide layout

// Draw-in order (ms after the figure scrolls into view).
const DELAY = { trunk: 0, branch: 220, sub: 380, marker: 260 };

const round = (n) => Math.round(n * 2) / 2;
const f = (n) => Number(n.toFixed(2));

function centerNode(x, y) {
  const w = Math.ceil(textWidth(CENTER_LABEL, TYPE.center) + 2 * CENTER_BOX.padX);
  return { x, y, w, h: CENTER_BOX.h, tx: x + w / 2, ty: f(y + CENTER_BOX.h / 2 + BASELINE * TYPE.center.size) };
}

function hubSize(label, maxWidth = Infinity) {
  const pads = HUB_BOX.padL + HUB_BOX.padR;
  const lines = wrap(label, TYPE.hub, maxWidth - pads);
  const textW = Math.max(...lines.map((l) => textWidth(l, TYPE.hub)));
  const h = lines.length === 1 ? HUB_BOX.h : lines.length * TYPE.hub.lineHeight + 2 * HUB_BOX.padY;
  return { lines, w: Math.ceil(textW + pads), h };
}

function placeHub(size, x, cy) {
  const y = round(cy - size.h / 2);
  const first = cy - ((size.lines.length - 1) * TYPE.hub.lineHeight) / 2;
  return {
    x,
    y,
    w: size.w,
    h: size.h,
    cy,
    lines: size.lines.map((text, i) => ({
      text,
      x: x + HUB_BOX.padL,
      y: f(first + i * TYPE.hub.lineHeight + BASELINE * TYPE.hub.size),
    })),
  };
}

function placeLeaf(label, x, cy) {
  return {
    label,
    x,
    y: round(cy - LEAF_BOX.h / 2),
    w: Math.ceil(textWidth(label, TYPE.leaf) + 2 * LEAF_BOX.padX),
    h: LEAF_BOX.h,
    cy,
    tx: x + LEAF_BOX.padX,
    ty: f(cy + BASELINE * TYPE.leaf.size),
    children: [],
  };
}

function kickerAt(label, x, cy) {
  const text = label.toUpperCase();
  const textX = x + KICKER.bar + KICKER.gap;
  const textW = Math.ceil(textWidth(text, TYPE.kicker));
  return { text, x, cy, textX, textW, ty: f(cy + BASELINE * TYPE.kicker.size) };
}

/** Horizontal-tangent cubic from (x1, y1) to (x2, y2), as in Biorouter's hub. */
function curve(x1, y1, x2, y2, tension = 0.5) {
  if (Math.abs(y2 - y1) < 0.5) return `M${f(x1)} ${f(y1)}H${f(x2)}`;
  const k = (x2 - x1) * tension;
  return `M${f(x1)} ${f(y1)}C${f(x1 + k)} ${f(y1)} ${f(x2 - k)} ${f(y2)} ${f(x2)} ${f(y2)}`;
}

/** File-tree elbow: down from (x, y1), a rounded corner, then right to x2 at y2. */
function elbow(x, y1, x2, y2, r = 8) {
  return `M${f(x)} ${f(y1)}V${f(y2 - r)}Q${f(x)} ${f(y2)} ${f(x + r)} ${f(y2)}H${f(x2)}`;
}

const allLeaves = (d) => d.leaves.flatMap((l) => [l, ...l.children]);

/* ── Wide: horizontal tree ────────────────────────────── */
function layoutWide() {
  const W = WIDE_WIDTH;
  const trunkGap = 44; // lab node → zones
  const zonePad = 16;
  const zoneGap = 12;
  const kickerGap = 14; // kicker line → first row
  const hubMaxW = 150; // wider hub labels wrap (Data integration / (SPOKE))
  const branchGap = 34; // hub column → leaf column
  const subGap = 28; // GWAS → Pathway Analysis

  const center = centerNode(0, 0);
  const zoneX = center.w + trunkGap;
  const hubX = zoneX + zonePad;
  const hubSizes = DOMAINS.map((d) => hubSize(d.hub, hubMaxW));
  const leafX = hubX + Math.max(...hubSizes.map((s) => s.w)) + branchGap;

  let y = 0;
  const domains = DOMAINS.map((d, i) => {
    const zoneY = y;
    const kicker = kickerAt(d.label, hubX, zoneY + zonePad + TYPE.kicker.lineHeight / 2);
    const top = zoneY + zonePad + TYPE.kicker.lineHeight + kickerGap;
    const n = d.leaves.length;
    const rowsH = n * LEAF_BOX.h + (n - 1) * (ROW_PITCH - LEAF_BOX.h);
    const blockH = Math.max(rowsH, hubSizes[i].h);
    const midY = top + blockH / 2;
    const rowsTop = midY - rowsH / 2;
    const hub = placeHub(hubSizes[i], hubX, midY);

    const connectors = [];
    const markers = [{ x: hub.x, y: hub.cy, s: MARKER.hub, delay: DELAY.trunk + DELAY.marker }];
    const leaves = d.leaves.map((leaf, j) => {
      const cy = rowsTop + j * ROW_PITCH + LEAF_BOX.h / 2;
      const node = placeLeaf(leaf.label, leafX, cy);
      connectors.push({ kind: 'branch', d: curve(hub.x + hub.w, hub.cy, node.x, cy), delay: DELAY.branch });
      markers.push({ x: node.x, y: cy, s: MARKER.leaf, delay: DELAY.branch + DELAY.marker });
      let cx = node.x + node.w + subGap;
      node.children = (leaf.children || []).map((child) => {
        const c = placeLeaf(child.label, cx, cy);
        connectors.push({ kind: 'sub', d: curve(node.x + node.w, cy, c.x, cy), delay: DELAY.sub });
        markers.push({ x: c.x, y: cy, s: MARKER.leaf, delay: DELAY.sub + DELAY.marker });
        cx = c.x + c.w + subGap;
        return c;
      });
      return node;
    });

    const zoneH = zonePad + TYPE.kicker.lineHeight + kickerGap + blockH + zonePad;
    y += zoneH + zoneGap;
    return { ...d, zone: { x: zoneX, y: zoneY, w: W - zoneX, h: zoneH }, kicker, hub, leaves, connectors, markers };
  });
  const H = y - zoneGap;

  // The lab sits level with the middle hub, so the middle trunk is straight.
  const cy = domains[1].hub.cy;
  Object.assign(center, centerNode(0, round(cy - CENTER_BOX.h / 2)), { cy });
  domains.forEach((d) => {
    d.connectors.unshift({ kind: 'trunk', d: curve(center.x + center.w, cy, d.hub.x, d.hub.cy), delay: DELAY.trunk });
  });

  const extent = Math.max(...domains.flatMap((d) => allLeaves(d).map((n) => n.x + n.w + zonePad)));
  return { variant: 'wide', width: W, height: H, extent, center, domains, trunk: null };
}

/* ── Narrow: vertical file tree ───────────────────────── */
function layoutNarrow() {
  const trunkX = 16; // the lab's trunk, in the left gutter
  const zoneX = 32;
  const zonePad = 14;
  const zoneGap = 12;
  const firstGap = 16; // lab node → first zone
  const kickerGap = 12;
  const indent = 28; // child rows step right by this much
  const spineDx = 12; // a parent's spine drops this far inside its box

  const center = centerNode(0, 0);
  center.cy = CENTER_BOX.h / 2;
  const hubX = zoneX + zonePad;

  let y = CENTER_BOX.h + firstGap;
  const domains = DOMAINS.map((d) => {
    const zoneY = y;
    const kicker = kickerAt(d.label, hubX, zoneY + zonePad + TYPE.kicker.lineHeight / 2);
    const hubTop = zoneY + zonePad + TYPE.kicker.lineHeight + kickerGap;
    const hub = placeHub(hubSize(d.hub), hubX, hubTop + HUB_BOX.h / 2);
    const connectors = [{ kind: 'trunk', d: elbow(trunkX, hub.cy - 8, hub.x, hub.cy), delay: DELAY.trunk }];
    const markers = [{ x: hub.x, y: hub.cy, s: MARKER.hub, delay: DELAY.trunk + DELAY.marker }];

    let row = 0;
    const rowCY = () => hub.y + hub.h + (ROW_PITCH - LEAF_BOX.h) + row * ROW_PITCH + LEAF_BOX.h / 2;
    const leaves = d.leaves.map((leaf) => {
      const node = placeLeaf(leaf.label, hub.x + indent, rowCY());
      row += 1;
      connectors.push({ kind: 'branch', d: elbow(hub.x + spineDx, hub.y + hub.h, node.x, node.cy), delay: DELAY.branch });
      markers.push({ x: node.x, y: node.cy, s: MARKER.leaf, delay: DELAY.branch + DELAY.marker });
      node.children = (leaf.children || []).map((child) => {
        const c = placeLeaf(child.label, node.x + indent, rowCY());
        row += 1;
        connectors.push({ kind: 'sub', d: elbow(node.x + spineDx, node.y + node.h, c.x, c.cy), delay: DELAY.sub });
        markers.push({ x: c.x, y: c.cy, s: MARKER.leaf, delay: DELAY.sub + DELAY.marker });
        return c;
      });
      return node;
    });

    const zoneH = hub.y + hub.h + row * ROW_PITCH + zonePad - zoneY;
    y += zoneH + zoneGap;
    return { ...d, zone: { x: zoneX, y: zoneY, w: null, h: zoneH }, kicker, hub, leaves, connectors, markers };
  });
  const H = y - zoneGap;

  // One shared trunk from the lab down to the last domain's elbow; each domain's own elbow leaves it.
  const last = domains[domains.length - 1];
  const trunk = `M${trunkX} ${CENTER_BOX.h}V${f(last.hub.cy - 8)}`;

  const extent =
    Math.max(hubX + Math.max(...domains.map((d) => d.hub.w)), ...domains.flatMap((d) => allLeaves(d).map((n) => n.x + n.w))) +
    zonePad;
  return { variant: 'narrow', width: null, height: H, extent, center, domains, trunk };
}

const WIDE = layoutWide();
const NARROW = layoutNarrow();

// Guards for edited labels: the wide drawing must fit its viewBox, and the narrow one the 280px
// column of a 320px phone (body min-width 320 minus two 20px gutters).
const NARROW_MIN = 280;
if (import.meta.env?.DEV && WIDE.extent > WIDE.width) {
  console.warn(`LabNetworkDiagram: the wide layout needs ${WIDE.extent} units but is drawn at ${WIDE.width}.`);
}
if (import.meta.env?.DEV && NARROW.extent > NARROW_MIN) {
  console.warn(`LabNetworkDiagram: the narrow layout needs ${NARROW.extent}px, more than a ${NARROW_MIN}px column.`);
}

/* ── Rendering ────────────────────────────────────────── */

/** An SVG link with a real href (router base included); a plain left click navigates client-side. */
function DiagramLink({ to, children, ...rest }) {
  const href = useHref(to);
  const navigate = useNavigate();
  const onClick = (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.altKey || event.ctrlKey || event.shiftKey) {
      return;
    }
    event.preventDefault();
    navigate(to);
  };
  return (
    <a href={href} onClick={onClick} {...rest}>
      {children}
    </a>
  );
}

function Zone({ zone }) {
  if (zone.w != null) {
    return <rect className="lnd__zone-fill" x={zone.x} y={zone.y} width={zone.w} height={zone.h} rx={ZONE_RADIUS} />;
  }
  // Full width without a viewBox: two overlapping rounded rects (the left one from zone.x, the right
  // one ending at 100%), so both ends keep their radius at any column width.
  const common = { className: 'lnd__zone-fill', y: zone.y, height: zone.h, rx: ZONE_RADIUS };
  return (
    <>
      <rect {...common} x={zone.x} width="60%" />
      <rect {...common} x="40%" width="60%" />
    </>
  );
}

function Marker({ m }) {
  return (
    <rect
      className="lnd__marker"
      x={f(m.x - m.s / 2)}
      y={f(m.y - m.s / 2)}
      width={m.s}
      height={m.s}
      rx="1.5"
      style={{ '--lnd-delay': `${m.delay}ms` }}
    />
  );
}

function LeafItem({ node }) {
  return (
    <g role="listitem">
      <text className="lnd__label lnd__label--leaf" x={node.tx} y={node.ty} fontSize={TYPE.leaf.size} fontWeight={TYPE.leaf.weight}>
        {node.label}
      </text>
      {node.children.length ? (
        <g role="list">
          {node.children.map((c) => (
            <LeafItem key={c.label} node={c} />
          ))}
        </g>
      ) : null}
    </g>
  );
}

function Kicker({ domain }) {
  const k = domain.kicker;
  const right = k.textX + k.textW;
  const pad = KICKER.ringPad;
  const ring = { x: k.x - pad, y: k.cy - 12, width: right - k.x + 2 * pad, height: 24, rx: 4 };
  return (
    <DiagramLink to={domain.to} className="lnd__kicker" aria-label={domain.label}>
      <rect className="lnd__kicker-hit" {...ring} />
      <rect className="lnd__ring" {...ring} />
      <rect
        className="lnd__kicker-bar"
        x={k.x}
        y={k.cy - TYPE.kicker.lineHeight / 2}
        width={KICKER.bar}
        height={TYPE.kicker.lineHeight}
        rx="1"
      />
      <text
        className="lnd__kicker-text"
        x={k.textX}
        y={k.ty}
        fontSize={TYPE.kicker.size}
        fontWeight={TYPE.kicker.weight}
        letterSpacing={`${TYPE.kicker.tracking}em`}
      >
        {k.text}
      </text>
      <line className="lnd__underline" x1={k.textX} x2={right} y1={k.cy + 9} y2={k.cy + 9} />
    </DiagramLink>
  );
}

function DiagramSvg({ scene }) {
  const { center, domains } = scene;
  const sized =
    scene.variant === 'wide'
      ? { viewBox: `0 0 ${scene.width} ${scene.height}`, style: { aspectRatio: `${scene.width} / ${scene.height}` } }
      : { width: '100%', height: scene.height };
  return (
    <svg className={`lnd__svg lnd__svg--${scene.variant}`} role="group" {...sized}>
      {/* Artwork: zones, connectors, boxes, markers. A zone is also a mouse target for its domain. */}
      <g className="lnd__art" aria-hidden="true">
        {scene.trunk ? <path className="lnd__conn lnd__conn--shared" d={scene.trunk} pathLength="1" /> : null}
        {domains.map((d) => (
          <g key={d.key} className={`lnd__d lnd__d--${d.key}`}>
            <DiagramLink to={d.to} className="lnd__zone" tabIndex={-1}>
              <Zone zone={d.zone} />
            </DiagramLink>
            {d.connectors.map((c, i) => (
              <path
                key={i}
                className={`lnd__conn lnd__conn--${c.kind}`}
                d={c.d}
                pathLength="1"
                style={{ '--lnd-delay': `${c.delay}ms` }}
              />
            ))}
            <rect className="lnd__node" x={d.hub.x} y={d.hub.y} width={d.hub.w} height={d.hub.h} rx="8" />
            {allLeaves(d).map((n) => (
              <rect key={n.label} className="lnd__node" x={n.x} y={n.y} width={n.w} height={n.h} rx="8" />
            ))}
            {d.markers.map((m, i) => (
              <Marker key={i} m={m} />
            ))}
          </g>
        ))}
        <rect className="lnd__center" x={center.x} y={center.y} width={center.w} height={center.h} rx="8" />
      </g>

      {/* Structure: the same hierarchy as nested lists, with the domain labels as links. */}
      <g className="lnd__tree" role="list">
        <g role="listitem">
          <text className="lnd__label lnd__label--center" textAnchor="middle" x={center.tx} y={center.ty} fontSize={TYPE.center.size} fontWeight={TYPE.center.weight}>
            {CENTER_LABEL}
          </text>
          <g role="list">
            {domains.map((d) => (
              <g key={d.key} role="listitem" className={`lnd__d lnd__d--${d.key}`}>
                <Kicker domain={d} />
                <g role="list">
                  <g role="listitem">
                    <text className="lnd__label lnd__label--hub" fontSize={TYPE.hub.size} fontWeight={TYPE.hub.weight}>
                      {d.hub.lines.map((line, i) => (
                        <tspan key={i} x={line.x} y={line.y}>
                          {i < d.hub.lines.length - 1 ? `${line.text} ` : line.text}
                        </tspan>
                      ))}
                    </text>
                    <g role="list">
                      {d.leaves.map((l) => (
                        <LeafItem key={l.label} node={l} />
                      ))}
                    </g>
                  </g>
                </g>
              </g>
            ))}
          </g>
        </g>
      </g>
    </svg>
  );
}

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

export default function LabNetworkDiagram({ className = '' }) {
  const titleId = useId();
  const ref = useRef(null);
  // 'pending' (connectors undrawn) until the figure scrolls into view, then 'go' (they draw in).
  // Without IntersectionObserver, or under reduced motion, they are simply there ('done').
  const [draw, setDraw] = useState(() =>
    typeof IntersectionObserver === 'undefined' || prefersReducedMotion() ? 'done' : 'pending',
  );

  useEffect(() => {
    if (draw !== 'pending') return undefined;
    const node = ref.current;
    if (!node) return undefined;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setDraw('go');
          io.disconnect();
        }
      },
      { rootMargin: '0px 0px -10% 0px', threshold: 0.15 },
    );
    io.observe(node);
    return () => io.disconnect();
  }, [draw]);

  return (
    <figure ref={ref} className={`lnd${className ? ` ${className}` : ''}`} aria-labelledby={titleId} data-draw={draw}>
      <figcaption id={titleId} className="sr-only">
        Research at the Baranzini Lab: genetics, immunology and data science
      </figcaption>
      <DiagramSvg scene={WIDE} />
      <DiagramSvg scene={NARROW} />
    </figure>
  );
}
