import { PageLayout, Prose, RowList, Row, Icon } from '../../components';
import pages from '../../data/pages.json';
import { toCrumbs, slashBreaks, textOf, TrailingIcon } from './aboutUtils.jsx';
import './OpeningsPage.css';

/** Item descriptions are short paragraphs; keep real markup (links, lists) as prose. */
function Description({ html }) {
  if (!html) return null;
  if (/<(a|ul|ol|img|table|h[2-6])\b/i.test(html)) return <Prose html={html} size="sm" />;
  const text = textOf(html);
  return text ? <p>{text}</p> : null;
}

/** One opening. Items without a page (link: null) are plain text, never a dead link. */
function Opening({ item }) {
  const href = item.link?.href || null;
  return (
    <Row
      to={href || undefined}
      titleAs="h2"
      className={`openings-page__item${href ? '' : ' openings-page__item--static'}`}
      title={
        href ? (
          <TrailingIcon
            text={item.title}
            className="openings-page__nowrap"
            icon={<Icon name="arrow-right" size={16} className="openings-page__arrow" />}
          />
        ) : (
          slashBreaks(item.title)
        )
      }
      thumb={item.image ? { src: item.image.src || item.image, alt: item.image.alt || item.title } : undefined}
    >
      <Description html={item.html} />
    </Row>
  );
}

export default function OpeningsPage() {
  const page = pages['/openings'];
  const items = (page.blocks || []).filter((b) => b.type === 'items').flatMap((b) => b.items || []);
  const prose = page.html ? <Prose html={page.html} className="openings-page__intro" /> : null;
  const list = items.length ? (
    <RowList className="openings-page__list">
      {items.map((item, i) => (
        <Opening key={item.link?.href || `${item.title}-${i}`} item={item} />
      ))}
    </RowList>
  ) : null;

  return (
    <PageLayout
      title={page.title}
      lead={page.lead}
      breadcrumbs={toCrumbs(page.breadcrumbs)}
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
