import { Headline, Img, JoinBlock, Kicker, LatestNewsBlock, Prose, Reveal, SupportBlock } from '../../components';
import { site, useDocumentTitle } from '../../lib';
import home from '../../data/home.json';
import news from '../../data/news.json';
import { HeroCarousel } from './HeroCarousel.jsx';
import { HomeResearchBlock } from './HomeResearchBlock.jsx';
import './HomePage.css';

/**
 * Split the intro sentence into the two tones of the page's one two-tone headline, at the
 * first " and " past a third of the sentence ("… the genetics" / "and molecular mechanisms …").
 * Falls back to the word boundary nearest the middle.
 */
function splitHeadline(text = '') {
  const at = text.indexOf(' and ', Math.floor(text.length / 3));
  if (at > 0) return [text.slice(0, at), text.slice(at + 1)];
  const words = text.split(' ');
  if (words.length < 4) return [text, ''];
  const half = Math.ceil(words.length / 2);
  return [words.slice(0, half).join(' '), words.slice(half).join(' ')];
}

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
  const [first, second] = splitHeadline(home.intro.headline);
  const newsItems = latestNews(news, home.newsCount || 3);
  const { figure } = home;

  return (
    <div className="home-page">
      <div className="wrap home-page__hero">
        <HeroCarousel slides={home.slides} label="Highlights" />
      </div>

      <div className="wrap home-page__body">
        <div className="home-page__main">
          <header className="home-page__intro">
            <Kicker className="home-page__kicker">{site.contact.address[0]}</Kicker>
            <Headline as="h1" size="title" first={first} second={second} className="home-page__headline" />
          </header>

          <Prose html={home.intro.html} measure className="home-page__prose" />

          {figure?.src ? (
            <Reveal className="home-page__figure">
              <Img
                src={figure.src}
                alt={figure.alt || site.labName}
                width={figure.width}
                height={figure.height}
                fit="contain"
                rounded="element"
                frame={false}
              />
            </Reveal>
          ) : null}
        </div>

        <aside className="home-page__aside" aria-label="More from the lab">
          <div className="home-page__aside-col">
            <LatestNewsBlock items={newsItems} title="News" moreTo="/news" moreLabel="All news" />
            <SupportBlock />
          </div>
          <div className="home-page__aside-col">
            <JoinBlock />
            <HomeResearchBlock />
          </div>
        </aside>
      </div>
    </div>
  );
}
