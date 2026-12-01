import { useMemo } from 'react';
import { Card, Icon, Img, PageLayout } from '../../components';
import { sectionByKey, normalizePath } from '../../lib/site.js';
import pages from '../../data/pages.json';
import { parseArticle, topicBlurb } from './researchContent.js';
import { ArticleBlocks, ArticleSection } from './ResearchArticle.jsx';
import './ResearchPage.css';

/**
 * /research (Overview): lead, hero photo, a quiet row of links to the three topic pages
 * (their nav titles + the first sentence of each topic page's own text), then the overview's
 * Genetics / Immunology / Bioinformatics sections, each ending in its "Learn More" link.
 */
export default function ResearchPage() {
  const page = pages['/research'];
  const article = useMemo(() => parseArticle(page.html), [page.html]);
  const hero = page.heroImage;

  const topics = useMemo(
    () =>
      (sectionByKey('research')?.children ?? [])
        .filter((child) => normalizePath(child.href) !== '/research')
        .map((child) => ({ ...child, blurb: topicBlurb(pages[normalizePath(child.href)]) })),
    [],
  );

  return (
    <PageLayout
      title={page.title}
      lead={page.lead}
      className="research-page"
      hero={
        hero ? (
          <Img
            src={hero.src}
            alt={hero.alt || ''}
            width={hero.width}
            height={hero.height}
            ratio="21/8"
            ratioSm="3/2"
            position="center 22%"
            rounded="surface"
            eager
          />
        ) : null
      }
    >
      <div className="research-article research-page__article">
        {topics.length ? (
          <nav className="research-page__topics" aria-label="Research topics">
            <ul className="research-page__topic-list">
              {topics.map((topic) => (
                <li key={topic.href} className="research-page__topic-item">
                  <Card to={topic.href} className="research-page__topic">
                    <span className="research-page__topic-head">
                      <span className="research-page__topic-title">{topic.label}</span>
                      <Icon name="arrow-right" size={16} className="research-page__topic-arrow" />
                    </span>
                    {topic.blurb ? <span className="research-page__topic-blurb">{topic.blurb}</span> : null}
                  </Card>
                </li>
              ))}
            </ul>
          </nav>
        ) : null}

        {article.intro.length ? (
          <div className="research-article__flow research-page__intro">
            <ArticleBlocks blocks={article.intro} fallbackAlt={page.title} />
          </div>
        ) : null}

        {article.sections.map((section) => (
          <ArticleSection key={section.id} section={section} />
        ))}
      </div>
    </PageLayout>
  );
}
