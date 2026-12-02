import { useId } from 'react';
import { Link, useLocation } from 'react-router';
import { site, sectionForPath, currentChild, normalizePath } from '../lib/site.js';
import { formatDate, slashBreaks } from '../lib/text.js';
import { Kicker } from './Kicker.jsx';
import { SmartLink } from './SmartLink.jsx';
import { Button } from './Button.jsx';
import { Img } from './Img.jsx';
import { Icon } from './Icon.jsx';
import './SidebarBlocks.css';

/** A heading id unique to this block instance (useId), so a block rendered twice never repeats an id. */
function useHeadingId(prefix) {
  return `${prefix}-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
}

/**
 * The current section's pages (from site.json), current page marked by a teal rail.
 * <SectionNav />                      section from the URL
 * <SectionNav section={sectionByKey('research')} />
 * Renders nothing for sections without children (Collaborators, News & Events).
 */
export function SectionNav({ section: sectionProp, title }) {
  const { pathname } = useLocation();
  const section = sectionProp ?? sectionForPath(pathname);
  if (!section?.children?.length) return null;
  const current = currentChild(section, pathname);
  return (
    <nav className="sidebar-block section-nav" aria-label={`${section.label} pages`}>
      <Kicker as="h2" className="sidebar-block__kicker">
        {title ?? section.label}
      </Kicker>
      <ul className="section-nav__list">
        {section.children.map((child) => {
          const isCurrent = current === child;
          const exact = normalizePath(child.href) === normalizePath(pathname);
          return (
            <li key={child.href}>
              <Link
                to={child.href}
                className={`section-nav__link${isCurrent ? ' is-current' : ''}`}
                aria-current={exact ? 'page' : isCurrent ? 'true' : undefined}
              >
                {slashBreaks(child.label)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** "Support Our Work" (text only; the lab asked for no donate link). */
export function SupportBlock() {
  const { support } = site.sidebar;
  const headingId = useHeadingId('sb-support');
  return (
    <section className="sidebar-block sidebar-card" aria-labelledby={headingId}>
      <Kicker as="h2" id={headingId} className="sidebar-block__kicker">
        {support.title}
      </Kicker>
      <p className="sidebar-card__text">{support.text}</p>
    </section>
  );
}

/** "Join Our Team": the open positions from site.json, then a link to all openings. */
export function JoinBlock() {
  const { join } = site.sidebar;
  const headingId = useHeadingId('sb-join');
  return (
    <section className="sidebar-block sidebar-card" aria-labelledby={headingId}>
      <Kicker as="h2" id={headingId} className="sidebar-block__kicker">
        {join.title}
      </Kicker>
      <ul className="sidebar-links">
        {join.items.map((item) => (
          <li key={item.href}>
            <SmartLink to={item.href} className="sidebar-links__link">
              <span>{slashBreaks(item.label)}</span>
              <Icon name="arrow-right" size={14} className="sidebar-links__arrow" />
            </SmartLink>
          </li>
        ))}
      </ul>
      <Button variant="ghost" size="sm" to="/openings" className="sidebar-card__more">
        All openings
      </Button>
    </section>
  );
}

/**
 * "Research Projects": Genetics, Immunology, Bioinformatics, then "Learn more".
 * <ResearchProjectsBlock />                         ghost "Learn more →" (inner pages)
 * <ResearchProjectsBlock ctaVariant="primary" />    the home page's light-blue button
 * Props: ctaVariant ('ghost' | 'primary' | 'secondary'), ctaProps (extra Button props, e.g. { size: 'sm' }).
 * The button is 'sm' for ghost and 'md' (40px) otherwise, unless ctaProps.size says so.
 */
export function ResearchProjectsBlock({ ctaVariant = 'ghost', ctaProps = {} }) {
  const { research } = site.sidebar;
  const headingId = useHeadingId('sb-research');
  const { className: ctaClass = '', ...ctaRest } = ctaProps || {};
  return (
    <section className="sidebar-block sidebar-card" aria-labelledby={headingId}>
      <Kicker as="h2" id={headingId} className="sidebar-block__kicker">
        {research.title}
      </Kicker>
      {research.text ? <p className="sidebar-card__text">{research.text}</p> : null}
      <ul className="sidebar-links">
        {research.items.map((item) => (
          <li key={item.href}>
            <SmartLink to={item.href} className="sidebar-links__link">
              <span>{slashBreaks(item.label)}</span>
              <Icon name="arrow-right" size={14} className="sidebar-links__arrow" />
            </SmartLink>
          </li>
        ))}
      </ul>
      {research.cta ? (
        <Button
          variant={ctaVariant}
          size={ctaVariant === 'ghost' ? 'sm' : 'md'}
          to={research.cta.href}
          {...ctaRest}
          className={`sidebar-card__more${ctaVariant === 'ghost' ? '' : ' sidebar-card__more--button'}${ctaClass ? ` ${ctaClass}` : ''}`}
        >
          {research.cta.label}
        </Button>
      ) : null}
    </section>
  );
}

/**
 * Latest news, as compact rows with a small thumbnail.
 * <LatestNewsBlock items={news.slice(0, 3)} />
 * Each item: { title, route | to | href | slug, date, image | thumb, imageAlt }.
 * Props: items, title ('Latest news'), moreTo ('/news'), moreLabel ('All news').
 */
export function LatestNewsBlock({ items = [], title = 'Latest news', moreTo = '/news', moreLabel = 'All news' }) {
  const headingId = useHeadingId('sb-news');
  if (!items?.length) return null;
  return (
    <section className="sidebar-block sidebar-card" aria-labelledby={headingId}>
      <Kicker as="h2" id={headingId} className="sidebar-block__kicker">
        {title}
      </Kicker>
      <ul className="news-mini">
        {items.map((item, i) => {
          const to = item.route || item.to || item.href || (item.slug ? `/news/${item.slug}` : undefined);
          const image = item.image || item.thumb || item.thumbnail;
          return (
            <li key={`${to || item.title}-${i}`} className="news-mini__item">
              {image ? (
                <div className="news-mini__thumb">
                  <Img src={image} alt={item.imageAlt || ''} ratio="1/1" rounded="element" />
                </div>
              ) : null}
              <div className="news-mini__body">
                {item.date ? (
                  <p className="news-mini__date">
                    <time dateTime={/^\d{4}-\d{2}/.test(item.date) ? item.date : undefined}>{formatDate(item.date)}</time>
                  </p>
                ) : null}
                {to ? (
                  <SmartLink to={to} className="news-mini__title">
                    {slashBreaks(item.title)}
                  </SmartLink>
                ) : (
                  <span className="news-mini__title">{slashBreaks(item.title)}</span>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {moreTo ? (
        <Button variant="ghost" size="sm" to={moreTo} className="sidebar-card__more">
          {moreLabel}
        </Button>
      ) : null}
    </section>
  );
}

/**
 * The default inner-page sidebar: section nav, Support Our Work, Join Our Team.
 * Props: before / after (extra blocks), omit (keys to leave out: 'nav' | 'support' | 'join'),
 * e.g. <DefaultSidebar omit={['support']} /> on a page that already shows "Support Our Work".
 */
export function DefaultSidebar({ before, after, omit = [] }) {
  const skip = new Set(Array.isArray(omit) ? omit : [omit]);
  return (
    <>
      {skip.has('nav') ? null : <SectionNav />}
      {before}
      {skip.has('support') ? null : <SupportBlock />}
      {skip.has('join') ? null : <JoinBlock />}
      {after}
    </>
  );
}
