import {
  Headline,
  JoinBlock,
  Kicker,
  LatestNewsBlock,
  Prose,
  ResearchProjectsBlock,
  Reveal,
  SupportBlock,
} from '../../components';
import { site, useDocumentTitle } from '../../lib';
import home from '../../data/home.json';
import news from '../../data/news.json';
import { HeroCarousel } from './HeroCarousel.jsx';
import LabNetworkDiagram from './LabNetworkDiagram.jsx';
import biorouterThumb from './biorouter-v1-94-6-thumb.png';
import './HomePage.css';

/**
 * Art direction for the sidebar's 64px square news thumbnails (page-local; news.json carries no
 * thumbnail crops). A story image listed here is shown through a square crop of the same picture.
 * The Biorouter story's image is a wide, mostly white screenshot of biorouter.ucsf.edu: its centre
 * at 64px is blank paper with a few specks of text, so the crop keeps the page's headline and
 * download button instead.
 */
const NEWS_THUMBS = {
  '/images/news/biorouter-v1-94-6.png': biorouterThumb,
};

const withNewsThumb = (item) => (NEWS_THUMBS[item.image] ? { ...item, image: NEWS_THUMBS[item.image] } : item);

/** Newest first; stable for equal dates (news.json order breaks ties). */
function latestNews(items, n) {
  return items
    .map((item, i) => ({ item, i }))
    .sort((a, b) => String(b.item.date || '').localeCompare(String(a.item.date || '')) || a.i - b.i)
    .slice(0, n)
    .map(({ item }) => item);
}

export default function HomePage() {
  useDocumentTitle('');
  const newsItems = latestNews(news, home.newsCount || 3).map(withNewsThumb);

  return (
    <div className="home-page">
      <div className="wrap home-page__hero">
        <HeroCarousel slides={home.slides} label="Highlights" />
      </div>

      <div className="wrap home-page__body">
        <div className="home-page__main">
          <header className="home-page__intro">
            <Kicker className="home-page__kicker">{site.contact.address[0]}</Kicker>
            {/* One idea, one colour: the genetics and molecular mechanisms are a single subject. */}
            <Headline as="h1" size="title" first={home.intro.headline} measure={26} />
          </header>

          <Prose html={home.intro.html} measure className="home-page__prose" />

          <Reveal className="home-page__figure">
            <LabNetworkDiagram />
          </Reveal>
        </div>

        <aside className="home-page__aside" aria-label="More from the lab">
          <div className="home-page__aside-col">
            <LatestNewsBlock items={newsItems} title="News" moreTo="/news" moreLabel="All news" />
            <SupportBlock />
          </div>
          <div className="home-page__aside-col">
            <JoinBlock />
            <ResearchProjectsBlock ctaVariant="primary" />
          </div>
        </aside>
      </div>
    </div>
  );
}
