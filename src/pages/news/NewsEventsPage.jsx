import { PageLayout, Prose, SectionHeader, SmartLink, Kicker, Icon } from '../../components';
import pages from '../../data/pages.json';
import { isExternal } from '../../lib/url.js';
import './NewsEventsPage.css';

const isEventBlock = (block) => block.feed === 'ucsf-events' || block.items?.some((it) => it.day || it.time);

function hrefOf(item) {
  return item.link?.href || item.href || null;
}

function ItemTitle({ item, className }) {
  const href = hrefOf(item);
  const label = item.title || item.link?.label;
  if (!href) return <span className={className}>{label}</span>;
  return (
    <SmartLink to={href} className={className}>
      {label}
      {isExternal(href) ? <span className="sr-only"> (opens in a new tab)</span> : null}
    </SmartLink>
  );
}

/** "UCSF News": dated headlines in two columns, with the feed's "See more" link. */
function FeedBlock({ block, index }) {
  const headingId = `feed-${block.feed || index}`;
  return (
    <section className="page-section news-events-page__feed" aria-labelledby={headingId}>
      <SectionHeader
        title={block.heading}
        id={headingId}
        variant="title"
        link={block.moreLink ? { href: block.moreLink.href, label: block.moreLink.label } : undefined}
      />
      {block.html ? <Prose html={block.html} className="news-events-page__intro" /> : null}
      <ul className="feed-list">
        {block.items.map((item, i) => (
          <li key={`${hrefOf(item) || item.title}-${i}`} className="feed-list__item">
            {item.date ? <p className="feed-list__date">{item.date}</p> : null}
            <h3 className="feed-list__title">
              <ItemTitle item={item} className="feed-list__link" />
            </h3>
            {item.html ? <Prose html={item.html} size="sm" className="feed-list__desc" /> : null}
          </li>
        ))}
      </ul>
    </section>
  );
}

function dayOfMonth(item) {
  const m = /^\d{4}-\d{2}-(\d{2})/.exec(item.dateTime || '');
  return m ? m[1] : null;
}

/** "UCSF Calendar Events": a calendar tile (weekday + day), the title, date and time. */
function EventsBlock({ block, index }) {
  const headingId = `events-${block.feed || index}`;
  return (
    <section className="sidebar-block sidebar-card events-block" aria-labelledby={headingId}>
      <Kicker as="h2" id={headingId} className="sidebar-block__kicker">
        {block.heading}
      </Kicker>
      <ul className="events-block__list">
        {block.items.map((item, i) => {
          const day = dayOfMonth(item);
          return (
            <li key={`${hrefOf(item) || item.title}-${i}`} className="event">
              {item.day || day ? (
                <div className="event__tile" aria-hidden="true">
                  {item.day ? <span className="event__weekday">{item.day}</span> : null}
                  {day ? <span className="event__day num">{day}</span> : null}
                </div>
              ) : null}
              <div className="event__body">
                <h3 className="event__title">
                  <ItemTitle item={item} className="event__link" />
                </h3>
                <dl className="event__facts">
                  {item.date ? (
                    <div className="event__fact">
                      <dt>Date</dt>
                      <dd>
                        <time dateTime={item.dateTime || undefined}>{item.date}</time>
                      </dd>
                    </div>
                  ) : null}
                  {item.time ? (
                    <div className="event__fact">
                      <dt>Time</dt>
                      <dd>{item.time}</dd>
                    </div>
                  ) : null}
                </dl>
              </div>
            </li>
          );
        })}
      </ul>
      {block.moreLink ? (
        <SmartLink to={block.moreLink.href} className="events-block__more">
          {block.moreLink.label}
          <Icon name="arrow-right" size={14} />
        </SmartLink>
      ) : null}
    </section>
  );
}

export default function NewsEventsPage() {
  const page = pages['/news-events'];
  const blocks = page.blocks || [];
  const sideBlocks = blocks.filter((b) => b.placement === 'sidebar');
  const mainBlocks = blocks.filter((b) => b.placement !== 'sidebar');
  const renderBlock = (block, i) =>
    isEventBlock(block) ? (
      <EventsBlock key={block.heading || i} block={block} index={i} />
    ) : (
      <FeedBlock key={block.heading || i} block={block} index={i} />
    );

  const body = page.html ? <Prose html={page.html} className="page-section" /> : null;

  return (
    <PageLayout
      title={page.title}
      lead={page.lead || undefined}
      className="news-events-page"
      sidebarBefore={sideBlocks.length ? sideBlocks.map(renderBlock) : undefined}
    >
      {page.blocksPosition === 'before' ? mainBlocks.map(renderBlock) : null}
      {body}
      {page.blocksPosition !== 'before' ? mainBlocks.map(renderBlock) : null}
    </PageLayout>
  );
}
