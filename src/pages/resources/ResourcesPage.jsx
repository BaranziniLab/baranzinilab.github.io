import { useEffect, useRef } from 'react';
import { useLocation, useNavigationType, useSearchParams } from 'react-router';
import { Button, Card, Icon, Img, Kicker, PageLayout, Pagination, Prose, SectionHeader } from '../../components';
import { currentChild, sectionForPath, stripHtml, useMediaQuery } from '../../lib';
import pages from '../../data/pages.json';
import './ResourcesPage.css';

const page = pages['/resources'];
const featured = page.resources?.featured || null;
const groups = page.resources?.groups || [];
const pageCount = Math.max(1, ...groups.map((g) => g.page || 1));

/**
 * The kicker every sibling page carries above its H1. On page 1 the default (the section name,
 * "Resources") would repeat the title, so PageLayout hides it; this page's label in the section's
 * menu (site.json: "Overview") takes its place, so the H1 sits where it does on /publications.
 * Page 2 is titled "Earlier resources", so the default kicker ("Resources") shows there.
 */
const navLabel = currentChild(sectionForPath('/resources'), '/resources')?.label;
const overviewKicker = navLabel && navLabel.toLowerCase() !== String(page.title).toLowerCase() ? navLabel : undefined;

/** The intro as the lead (20px) when it is plain paragraphs; anything richer stays Prose. */
function plainParagraphs(html) {
  if (!html || /<(?!\/?p[\s>])[a-z!/]/i.test(html)) return null;
  const paras = html
    .split(/<\/p>/i)
    .map((p) => stripHtml(p).trim())
    .filter(Boolean);
  return paras.length ? paras : null;
}

/** The ?page= number, clamped to the pages the data has. */
function usePageNumber() {
  const [params] = useSearchParams();
  const raw = parseInt(params.get('page') || '1', 10);
  return Math.min(Math.max(Number.isFinite(raw) ? raw : 1, 1), pageCount);
}

/**
 * Size of an image inside its square tile, as a share of the tile. Every image, logo or figure, gets
 * about the same visual area (a square mark 68% of the tile), so a wide wordmark (Neo4j) or a
 * landscape figure (DKS) is wider and lower and a hex sticker (gptr) a little taller. Nothing comes
 * closer to the tile's edge than 11% (78% wide, 74% high at most), so every tile has the same inset.
 */
function imageBox(image) {
  const ar = image.width && image.height ? image.width / image.height : 1;
  const side = 0.68;
  let w = side * Math.sqrt(ar);
  let h = side / Math.sqrt(ar);
  if (w > 0.78) {
    w = 0.78;
    h = w / ar;
  }
  if (h > 0.74) {
    h = 0.74;
    w = h * ar;
  }
  return { width: `${(w * 100).toFixed(1)}%` };
}

/**
 * The tile beside a tool, one format for every entry: a square fill plate with the logo or figure
 * contained in it (its box has the image's own proportions, sized by imageBox; never stretched or
 * cropped).
 */
function Tile({ image, name }) {
  if (!image?.src) return <div className="resources-page__tile" aria-hidden="true" />;
  const figure = image.kind === 'figure';
  return (
    <div className={`resources-page__tile resources-page__tile--${figure ? 'figure' : 'logo'}`}>
      <Img
        src={image.src}
        alt={image.alt || `${name} ${figure ? 'figure' : 'logo'}`}
        width={image.width}
        height={image.height}
        fit="contain"
        rounded={false}
        frame={false}
        className="resources-page__tile-img"
        imgClassName="resources-page__tile-pic"
        style={imageBox(image)}
      />
    </div>
  );
}

/** A tool's links: the first a secondary button, the rest ghost buttons (↗ when they leave the site). */
function LinkRow({ links, name, first = 'secondary', size = 'sm', rest = 'ghost', className = '' }) {
  if (!links?.length) return null;
  return (
    <ul className={`resources-page__links${className ? ` ${className}` : ''}`} aria-label={`${name} links`}>
      {links.map((link, i) => {
        const variant = i === 0 ? first : rest;
        return (
          <li key={link.href}>
            <Button href={link.href} variant={variant} size={size} arrow={variant === 'primary' ? true : undefined}>
              {link.label}
            </Button>
          </li>
        );
      })}
    </ul>
  );
}

/** One tool: tile, name (with the year it started), full name, description, links. */
function ResourceRow({ item }) {
  return (
    <li className="resources-page__item" id={item.key} tabIndex={-1}>
      <Tile image={item.image} name={item.name} />
      <div className="resources-page__head">
        <h3 className="resources-page__name">{item.name}</h3>
        {item.fullName ? <p className="resources-page__full">{item.fullName}</p> : null}
        {item.since ? <p className="resources-page__since num">Since {item.since}</p> : null}
      </div>
      <div className="resources-page__body">
        <Prose html={item.html} measure className="resources-page__prose" />
        <LinkRow links={item.links} name={item.name} />
      </div>
    </li>
  );
}

/**
 * SPOKE, above the software: name, the Explorer image large, description and links.
 * Phones get small buttons; the narrowest (≤ 400px) a 16px card padding, so the primary button's
 * label ("SPOKE Neighborhood Explorer") is never cut at 320px.
 */
function Featured({ item, compact, narrow }) {
  const titleId = `${item.key}-title`;
  return (
    <Card
      as="section"
      padding={narrow ? 'sm' : compact ? 'md' : 'lg'}
      className="resources-page__featured"
      id={item.key}
      tabIndex={-1}
      aria-labelledby={titleId}
    >
      <Kicker className="resources-page__featured-kicker">Featured</Kicker>
      <h2 className="resources-page__featured-name" id={titleId}>
        {item.name}
      </h2>
      {item.fullName ? <p className="resources-page__featured-full">{item.fullName}</p> : null}
      {item.image?.src ? (
        <Img
          src={item.image.src}
          alt={item.image.alt || item.name}
          width={item.image.width}
          height={item.image.height}
          rounded="element"
          frame={false}
          eager
          className="resources-page__featured-img"
        />
      ) : null}
      <Prose html={item.html} measure className="resources-page__featured-prose" />
      <LinkRow
        links={item.links}
        name={item.name}
        first="primary"
        rest="secondary"
        size={compact ? 'sm' : 'md'}
        className="resources-page__links--featured"
      />
    </Card>
  );
}

/** The link to the other page, above the pagination: a whole-card link. */
function PageLink({ to, label, names, text, back = false }) {
  return (
    <Card to={to} padding="md" className={`resources-page__next${back ? ' resources-page__next--back' : ''}`}>
      {back ? <Icon name="arrow-left" size={20} className="resources-page__next-icon" /> : null}
      <span className="resources-page__next-body">
        <span className="resources-page__next-title">{label}</span>
        {names ? <span className="resources-page__next-names"> ({names})</span> : null}
        {text ? <span className="resources-page__next-text">{text}</span> : null}
      </span>
      {back ? null : <Icon name="arrow-right" size={20} className="resources-page__next-icon" />}
    </Card>
  );
}

/**
 * /resources: SPOKE first, then the lab's current software, newest first (page 1); the tools from
 * earlier projects are on page 2 (/resources?page=2). Every tool is one hairline row with its logo
 * or figure in a tile of the same size. Each entry has an anchor (#biorouter, #pinbpa, …).
 */
export default function ResourcesPage() {
  const pageNo = usePageNumber();
  const { hash } = useLocation();
  const navType = useNavigationType();
  const compact = useMediaQuery('(max-width: 640px)');
  const narrow = useMediaQuery('(max-width: 400px)');
  const shownPage = useRef(pageNo);

  const pageGroups = groups.filter((g) => (g.page || 1) === pageNo);
  const earlier = groups.find((g) => (g.page || 1) === 2);
  const current = groups.find((g) => (g.page || 1) === 1);
  const isFirst = pageNo === 1;

  // A #tool in the URL (a search result, a shared link) scrolls to that entry once it exists, also
  // on the first load and after the lazy page chunk arrives. A followed link also moves focus there.
  // Switching pages without a hash starts at the top of the new page, and if the link that was
  // followed went away with the old page, focus moves to <main> (as after any route change).
  useEffect(() => {
    const switched = shownPage.current !== pageNo;
    shownPage.current = pageNo;
    let id = '';
    try {
      id = hash ? decodeURIComponent(hash.slice(1)) : '';
    } catch {
      id = '';
    }
    const target = id ? document.getElementById(id) : null;
    if (target) {
      target.scrollIntoView({ block: 'start' });
      if (navType === 'PUSH') target.focus({ preventScroll: true });
      return;
    }
    if (!switched) return;
    const main = document.getElementById('main');
    if (main && main.getBoundingClientRect().top < 0) main.scrollIntoView({ block: 'start' });
    if (!document.activeElement || document.activeElement === document.body) main?.focus({ preventScroll: true });
  }, [hash, pageNo, navType]);

  const introHtml = isFirst ? page.html : earlier?.intro ? `<p>${earlier.intro}</p>` : '';
  const leadParas = plainParagraphs(introHtml);
  const lead = leadParas ? leadParas.map((p) => <p key={p}>{p}</p>) : undefined;

  const title = isFirst ? page.title : earlier?.title || page.title;
  const names = (g) => (g?.items || []).map((i) => i.name).join(', ');

  return (
    <PageLayout
      title={title}
      kicker={isFirst ? overviewKicker : undefined}
      docTitle={isFirst ? undefined : title}
      lead={lead}
      breadcrumbs={
        isFirst
          ? undefined
          : [
              { label: 'Home', to: '/' },
              { label: page.title, to: '/resources' },
              { label: title },
            ]
      }
      className="resources-page"
    >
      {!leadParas && introHtml ? <Prose html={introHtml} measure className="resources-page__intro" /> : null}

      {isFirst && featured ? <Featured item={featured} compact={compact} narrow={narrow} /> : null}

      {pageGroups.map((group) => {
        const list = (
          <ul className="resources-page__list">
            {group.items.map((item) => (
              <ResourceRow key={item.key} item={item} />
            ))}
          </ul>
        );
        // Page 1 heads its list ("Software"); on page 2 the H1 already names the group.
        if (!isFirst) {
          return (
            <div key={group.key} className="resources-page__group resources-page__group--plain">
              {list}
            </div>
          );
        }
        const headingId = `resources-${group.key}`;
        return (
          <section key={group.key} className="resources-page__group" aria-labelledby={headingId}>
            <SectionHeader id={headingId} title={group.title} />
            {list}
          </section>
        );
      })}

      <div className="resources-page__pager">
        {isFirst && earlier ? (
          <PageLink to="/resources?page=2" label={earlier.title} names={names(earlier)} text={earlier.intro} />
        ) : null}
        {!isFirst && current ? (
          <PageLink
            to="/resources"
            label={`Current ${current.title.toLowerCase()}`}
            names={[featured?.name, names(current)].filter(Boolean).join(', ')}
            back
          />
        ) : null}
        <Pagination page={pageNo} pageCount={pageCount} label="Resources pages" />
      </div>
    </PageLayout>
  );
}
