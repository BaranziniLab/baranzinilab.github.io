import { Link } from 'react-router';
import { PageLayout, RowList, Row, Pagination, usePagination, Img, Kicker, Button } from '../../components';
import { stories, NEWS_PAGE_SIZE, byline, paragraphs, thumbFor } from './newsUtils.js';
import './NewsPage.css';

function Summary({ text, className = '' }) {
  const parts = paragraphs(text);
  if (!parts.length) return null;
  return (
    <div className={`news-summary${className ? ` ${className}` : ''}`}>
      {parts.map((p, i) => (
        <p key={i}>{p}</p>
      ))}
    </div>
  );
}

function StoryDate({ item }) {
  return <time dateTime={item.date}>{item.dateDisplay}</time>;
}

/** The newest story, set larger at the top of the first page (NatGeo lead story). */
function LeadStory({ item }) {
  const meta = byline(item);
  return (
    <article className={`news-lead${item.image ? '' : ' news-lead--text'}`} aria-labelledby={`story-${item.slug}`}>
      <div className="news-lead__inner">
        {item.image ? (
          <div className="news-lead__media">
            {/* 4:3 beside the text, 16:9 when stacked (NewsPage.css). Contain on the plate, blended,
                so a screenshot or figure keeps its edges and its white turns into the plate. */}
            <Img
              src={item.image}
              alt={item.imageAlt || ''}
              ratio="4/3"
              fit="contain"
              blend
              className="news-lead__img"
              eager
            />
          </div>
        ) : null}
        <div className="news-lead__body">
          <Kicker className="news-lead__kicker">
            <StoryDate item={item} />
          </Kicker>
          <h2 className="news-lead__title" id={`story-${item.slug}`}>
            <Link to={item.route}>{item.title}</Link>
          </h2>
          {meta ? <p className="news-lead__meta">{meta}</p> : null}
          <Summary text={item.summary} className="news-lead__summary" />
          <Button variant="ghost" size="sm" to={item.route} className="news-lead__more" aria-label={`Read the story: ${item.title}`}>
            Read the story
          </Button>
        </div>
      </div>
    </article>
  );
}

export default function NewsPage() {
  const { page, pageCount, pageItems, start, end, total } = usePagination(stories, NEWS_PAGE_SIZE);
  const lead = page === 1 ? pageItems[0] : null;
  const rows = lead ? pageItems.slice(1) : pageItems;

  return (
    <PageLayout title="News" docTitle={page > 1 ? `News, page ${page}` : 'News'} className="news-page">
      {lead ? <LeadStory item={lead} /> : null}

      <RowList className="news-page__list" label={`News stories, page ${page} of ${pageCount}`}>
        {rows.map((item) => (
          <Row
            key={item.slug}
            to={item.route}
            titleAs="h2"
            title={item.title}
            eyebrow={<StoryDate item={item} />}
            meta={byline(item)}
            thumb={thumbFor(item)}
            thumbSize="md"
          >
            <Summary text={item.summary} />
          </Row>
        ))}
      </RowList>

      <Pagination page={page} pageCount={pageCount} label="News pages" />
      <p className="news-page__count num">
        Showing {start + 1}–{end} of {total} stories
      </p>
    </PageLayout>
  );
}
