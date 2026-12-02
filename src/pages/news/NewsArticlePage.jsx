import { Link, useParams } from 'react-router';
import { PageLayout, Prose, Img, RowList, Row, SectionHeader, Button, Icon, NotFoundPage } from '../../components';
import {
  stories,
  byline,
  hostOf,
  capitalize,
  leadImageFor,
  withImageAlt,
  listHrefFor,
  linksOutsideBody,
  titleSizeFor,
} from './newsUtils.js';
import './NewsArticlePage.css';

/** Newer / older story tiles, in the order of the news list (newest first). */
function StoryPager({ newer, older }) {
  if (!newer && !older) return null;
  return (
    <nav className="news-pager" aria-label="More stories">
      <ul className="news-pager__list">
        {newer ? (
          <li className="news-pager__item news-pager__item--newer">
            <Link to={newer.route} className="news-pager__link" rel="prev">
              <span className="news-pager__dir">
                <Icon name="arrow-left" size={14} />
                Newer story
              </span>
              <span className="news-pager__title">{newer.title}</span>
              <time className="news-pager__date" dateTime={newer.date}>
                {newer.dateDisplay}
              </time>
            </Link>
          </li>
        ) : null}
        {older ? (
          <li className="news-pager__item news-pager__item--older">
            <Link to={older.route} className="news-pager__link" rel="next">
              <span className="news-pager__dir">
                Older story
                <Icon name="arrow-right" size={14} />
              </span>
              <span className="news-pager__title">{older.title}</span>
              <time className="news-pager__date" dateTime={older.date}>
                {older.dateDisplay}
              </time>
            </Link>
          </li>
        ) : null}
      </ul>
    </nav>
  );
}

export default function NewsArticlePage() {
  const { slug } = useParams();
  const index = stories.findIndex((n) => n.slug === slug);
  if (index < 0) return <NotFoundPage />;

  const item = stories[index];
  const newer = stories[index - 1];
  const older = stories[index + 1];
  const author = byline(item);
  const lead = leadImageFor(item);
  const html = withImageAlt(item.html, item.imageAlt || item.title);
  // Only links the story text does not already carry (today every link is in the text).
  const links = linksOutsideBody(item);

  return (
    // sidebarStart="title", as on publication pages: the sidebar starts level with the kicker on
    // every story, whatever the length of its title (one line or three).
    <PageLayout
      title={item.title}
      titleSize={titleSizeFor(item.title)}
      kicker="News"
      sidebarStart="title"
      className="news-article-page"
      lead={
        <p className="news-article__meta">
          {author ? <span className="news-article__author">{author}</span> : null}
          {author ? (
            <span className="news-article__sep" aria-hidden="true">
              ·
            </span>
          ) : null}
          <time dateTime={item.date}>{item.dateDisplay}</time>
        </p>
      }
    >
      <article className="news-article" aria-label={item.title}>
        {/* On a --fill plate, blended, as the lead story on /news shows it (NewsArticlePage.css). */}
        {lead ? (
          <Img
            src={lead.src}
            alt={lead.alt}
            className="news-article__figure"
            natural
            maxHeight={600}
            rounded
            frame
            blend
            eager
          />
        ) : null}

        <Prose html={html} measure="narrow" className="news-article__body" />

        {links.length ? (
          <section className="news-article__links" aria-labelledby="story-links">
            <SectionHeader title="Related links" id="story-links" />
            <RowList density="compact">
              {links.map((link, i) => (
                <Row
                  key={`${link.href}-${i}`}
                  href={link.href}
                  titleAs="h3"
                  title={capitalize(link.label) || hostOf(link.href)}
                  meta={
                    <span className="news-article__link-host">
                      {hostOf(link.href)}
                      <Icon name="external" size={12} />
                    </span>
                  }
                />
              ))}
            </RowList>
          </section>
        ) : null}
      </article>

      <footer className="news-article__footer">
        <StoryPager newer={newer} older={older} />
        <Button
          variant="ghost"
          to={listHrefFor(index)}
          arrow={false}
          icon={<Icon name="arrow-left" size={16} />}
          className="news-article__back"
        >
          All news
        </Button>
      </footer>
    </PageLayout>
  );
}
