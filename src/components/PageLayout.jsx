import { useLocation } from 'react-router';
import { sectionForPath, sectionByKey, currentChild, normalizePath } from '../lib/site.js';
import { useDocumentTitle } from '../lib/useDocumentTitle.js';
import { slashBreaks } from '../lib/text.js';
import { Breadcrumbs } from './Breadcrumbs.jsx';
import { Kicker } from './Kicker.jsx';
import { Chip, ChipRow } from './Chip.jsx';
import { DefaultSidebar } from './SidebarBlocks.jsx';
import './PageLayout.css';

function textOf(node) {
  if (node == null || node === false) return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (node.props) return textOf(node.props.children);
  return '';
}

/** Home › Section › (section page) › Title, without duplicates. */
function autoCrumbs(pathname, section, title) {
  const crumbs = [{ label: 'Home', to: '/' }];
  const path = normalizePath(pathname);
  if (section) {
    if (normalizePath(section.href) !== path) crumbs.push({ label: section.label, to: section.href });
    const child = currentChild(section, pathname);
    if (child && normalizePath(child.href) !== path && normalizePath(child.href) !== normalizePath(section.href)) {
      crumbs.push({ label: child.label, to: child.href });
    }
  }
  crumbs.push({ label: textOf(title) || 'Page' });
  return crumbs;
}

/** Titles longer than this (in characters) get the long-title size when titleSize is 'auto'. */
const LONG_TITLE_CHARS = 70;

/**
 * The inner-page template: breadcrumbs, then a main column (~2/3) that opens with the kicker,
 * H1 (optionally two-tone), lead and optional hero, and a sidebar (~1/3) that starts level with
 * the kicker/H1, as on the original site. Below 1024px the sidebar moves under the content and
 * the section's pages become a chip row under the title.
 *
 * <PageLayout title="Genetics" lead="…">…</PageLayout>
 * <PageLayout title="Lab Team" sidebarBefore={<LatestNewsBlock items={…} />}>…</PageLayout>
 * <PageLayout title="Search" sidebar={false}>…</PageLayout>                full width
 * <PageLayout title="Research" hero={<Img src=… alt=… ratio="2/1" eager />}>…</PageLayout>
 * <PageLayout title={pub.title} titleSize="long">…</PageLayout>             150-character title
 * <PageLayout title="Openings" sidebarOmit={['join']}>…</PageLayout>        page lists the positions itself
 * <PageLayout title="…" sidebarStart="content">…</PageLayout>              opt-out: sidebar under the header
 *
 * Props
 *   title         H1 (string or node). Also the document title unless docTitle is given.
 *                 A string title wraps after slashes ("Immunology/Microbiology").
 *   titleMuted    optional second line of the H1 in the muted ink (the two-tone headline)
 *   titleSize     'auto' (default: 'long' when the title text is over 70 characters) | 'default' | 'long'
 *                 'long' = a smaller H1 (--fs-title-long, 24–34px) on a wider measure (34ch)
 *   docTitle      string for <title> when the H1 is a node or should differ
 *   kicker        eyebrow above the H1; defaults to the section name (hidden when equal to the title);
 *                 pass false to hide, or any string/node
 *   lead          intro paragraph under the H1 (string or node)
 *   breadcrumbs   array of { label, to } to override the automatic trail; false hides it
 *   section       section key override ('about' | 'people' | 'research' | 'collaborators' | 'resources' | 'news-events')
 *   hero          node rendered under the title and lead (e.g. <Img eager …/>): main-column width,
 *                 or the full measure between the header and the columns with sidebarStart="content"
 *   headerAside   node at the right of the H1 row (e.g. a Button); wraps under it on phones
 *   sidebar       true (default sidebar) | false (full width) | node (replaces the sidebar)
 *   sidebarBefore node(s) inserted after the section nav, before "Support Our Work"
 *   sidebarAfter  node(s) appended after "Join Our Team"
 *   sidebarOmit   default-sidebar blocks to leave out: array of 'nav' | 'support' | 'join'
 *   sidebarStart  'title' (default: the sidebar starts level with the kicker/H1, as on the original
 *                 site; the H1, lead, chips and hero sit in the main column) | 'content' (opt-out:
 *                 the header and hero run the full measure and the sidebar starts level with the content)
 *   sidebarRule   below 1024px the stacked sidebar starts with a hairline. 'auto' (default) drops it
 *                 when the main column already ends with a RowList's hairline; true | false force it.
 *   subnav        false hides the chip row of section pages shown below 1024px
 *   className     extra class on the root (use your page's block name, e.g. "team-page")
 */
export function PageLayout({
  title,
  titleMuted,
  titleSize = 'auto',
  docTitle,
  kicker,
  lead,
  breadcrumbs,
  section: sectionKey,
  hero,
  headerAside,
  sidebar = true,
  sidebarBefore,
  sidebarAfter,
  sidebarOmit,
  sidebarStart = 'title',
  sidebarRule = 'auto',
  subnav = true,
  className = '',
  children,
}) {
  const { pathname } = useLocation();
  const section = sectionKey ? sectionByKey(sectionKey) : sectionForPath(pathname);
  const titleText = textOf(title);
  useDocumentTitle(docTitle ?? titleText);

  const crumbs = breadcrumbs === false ? null : breadcrumbs || autoCrumbs(pathname, section, title);
  const kickerContent =
    kicker === false ? null : kicker ?? (section && section.label.toLowerCase() !== titleText.toLowerCase() ? section.label : null);

  const hasSidebar = sidebar !== false;
  const sidebarContent =
    sidebar === true ? <DefaultSidebar before={sidebarBefore} after={sidebarAfter} omit={sidebarOmit} /> : sidebar;
  const current = currentChild(section, pathname);
  const showChips = hasSidebar && subnav && section?.children?.length > 1;
  const long = titleSize === 'long' || (titleSize === 'auto' && titleText.length > LONG_TITLE_CHARS);
  const startAtTitle = hasSidebar && sidebarStart !== 'content';

  const rootClass = [
    'page-layout',
    hasSidebar ? 'page-layout--sidebar' : 'page-layout--full',
    startAtTitle ? 'page-layout--start-title' : '',
    sidebarRule === true ? 'page-layout--rule' : sidebarRule === false ? 'page-layout--no-rule' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  const heading = (
    <div className="page-layout__heading">
      {kickerContent ? <Kicker className="page-layout__kicker">{kickerContent}</Kicker> : null}
      <div className="page-layout__title-row">
        <h1 className={`page-layout__title${long ? ' page-layout__title--long' : ''}`}>
          {slashBreaks(title)}
          {titleMuted ? (
            <>
              {' '}
              <span className="page-layout__title-soft">{titleMuted}</span>
            </>
          ) : null}
        </h1>
        {headerAside ? <div className="page-layout__header-aside">{headerAside}</div> : null}
      </div>
      {lead ? <div className="page-layout__lead">{typeof lead === 'string' ? <p>{lead}</p> : lead}</div> : null}
    </div>
  );

  const chips = showChips ? (
    <ChipRow className="page-layout__subnav" label={`${section.label} pages`}>
      {section.children.map((child) => (
        <Chip key={child.href} to={child.href} active={current === child}>
          {child.label}
        </Chip>
      ))}
    </ChipRow>
  ) : null;

  const aside = hasSidebar ? (
    <aside className="page-layout__aside" aria-label="More from the lab">
      {sidebarContent}
    </aside>
  ) : null;

  if (startAtTitle) {
    return (
      <div className={rootClass}>
        <div className="wrap page-layout__header">{crumbs ? <Breadcrumbs items={crumbs} /> : null}</div>
        <div className="wrap page-layout__body">
          <div className="page-layout__main">
            {heading}
            {chips}
            {hero ? <div className="page-layout__hero">{hero}</div> : null}
            <div className="page-layout__content">{children}</div>
          </div>
          {aside}
        </div>
      </div>
    );
  }

  return (
    <div className={rootClass}>
      <div className="wrap page-layout__header">
        {crumbs ? <Breadcrumbs items={crumbs} /> : null}
        {heading}
        {chips}
      </div>

      {hero ? <div className="wrap page-layout__hero">{hero}</div> : null}

      <div className="wrap page-layout__body">
        <div className="page-layout__main">{children}</div>
        {aside}
      </div>
    </div>
  );
}

export default PageLayout;
