import { useMemo } from 'react';
import { Img, PageLayout } from '../../components';
import pages from '../../data/pages.json';
import { parseArticle } from './researchContent.js';
import { ArticleBlocks, ArticleSection } from './ResearchArticle.jsx';

/**
 * /research (Overview), laid out as on the original site: lead, the full-width hero photo, then the
 * overview's Genetics / Immunology / Bioinformatics sections, each ending in its "Learn More" button
 * to the topic page. The section's pages are also in the sidebar (chips below 1024px).
 */
export default function ResearchPage() {
  const page = pages['/research'];
  const article = useMemo(() => parseArticle(page.html), [page.html]);
  const hero = page.heroImage;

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
        {article.intro.length ? (
          <div className="research-article__flow research-page__intro">
            <ArticleBlocks blocks={article.intro} fallbackAlt={page.title} ctaVariant="primary" />
          </div>
        ) : null}

        {article.sections.map((section) => (
          <ArticleSection key={section.id} section={section} ctaVariant="primary" />
        ))}
      </div>
    </PageLayout>
  );
}
