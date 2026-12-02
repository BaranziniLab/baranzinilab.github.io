import { PageLayout, Prose, RowList, Row, Icon, Button } from '../../components';
import pages from '../../data/pages.json';
import { stripHtml as textOf } from '../../lib';
import { toCrumbs } from './aboutUtils.js';
import './OpeningsPage.css';

/** Item descriptions are short paragraphs; keep real markup (links, lists) as prose. */
function Description({ html }) {
  if (!html) return null;
  if (/<(a|ul|ol|img|table|h[2-6])\b/i.test(html)) return <Prose html={html} size="sm" />;
  const text = textOf(html);
  return text ? <p>{text}</p> : null;
}

/**
 * One opening. A linked one is a stretched row with a trailing arrow. An item without a page
 * (link: null; on the old site its link went to a page that no longer exists) is never a dead
 * link: its title stays plain text and the arrow's place holds "Contact us", pointing to the
 * lab's Contact Us page, so the row still has a way forward. On phones that link wraps under
 * the summary instead of squeezing the title.
 */
function Opening({ item }) {
  const href = item.link?.href || null;
  const aside = href ? (
    <Icon name="arrow-right" size={16} className="openings-page__arrow" />
  ) : (
    <Button variant="ghost" size="sm" to="/contact" className="openings-page__ask">
      Contact us<span className="sr-only"> about this position</span>
    </Button>
  );
  return (
    <Row
      to={href || undefined}
      titleAs="h2"
      className={`openings-page__item${href ? '' : ' openings-page__item--static'}`}
      title={item.title}
      aside={aside}
      asideInline={Boolean(href)}
      thumb={item.image ? { src: item.image.src || item.image, alt: item.image.alt || item.title } : undefined}
    >
      <Description html={item.html} />
    </Row>
  );
}

export default function OpeningsPage() {
  const page = pages['/openings'];
  const items = (page.blocks || []).filter((b) => b.type === 'items').flatMap((b) => b.items || []);
  const prose = page.html ? <Prose html={page.html} measure className="openings-page__intro" /> : null;
  const list = items.length ? (
    <RowList className="openings-page__list">
      {items.map((item, i) => (
        <Opening key={item.link?.href || `${item.title}-${i}`} item={item} />
      ))}
    </RowList>
  ) : null;

  // The page is the openings list, so the sidebar's "Join Our Team" card (two of these same rows)
  // is left out. sidebarStart="title" lines the sidebar up with the H1, as on the other About Us
  // pages, so the short list and the sidebar end close together instead of the sidebar running on.
  return (
    <PageLayout
      title={page.title}
      lead={page.lead}
      breadcrumbs={toCrumbs(page.breadcrumbs)}
      sidebarStart="title"
      sidebarOmit={['join']}
      className="openings-page"
    >
      {page.blocksPosition === 'before' ? (
        <>
          {list}
          {prose}
        </>
      ) : (
        <>
          {prose}
          {list}
        </>
      )}
    </PageLayout>
  );
}
