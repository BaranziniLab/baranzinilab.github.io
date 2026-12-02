import { useMemo } from 'react';
import { useLocation } from 'react-router';
import { NotFoundPage, PageLayout } from '../../components';
import { sectionByKey, normalizePath } from '../../lib/site.js';
import pages from '../../data/pages.json';
import { parseArticle } from './researchContent.js';
import { ArticleBlocks, ArticleSection, TopicPager } from './ResearchArticle.jsx';

/**
 * /research/genetics, /research/immunology, /research/data-science.
 * One component; the content comes from pages.json by pathname. The page's HTML is laid out as
 * an editorial article: intro prose, then one section per <h2> with its figures and captions,
 * then links to the previous and next pages of the Research section (wrapping around).
 */
export default function ResearchTopicPage() {
  const { pathname } = useLocation();
  const path = normalizePath(pathname);
  const page = pages[path];
  const article = useMemo(() => (page ? parseArticle(page.html) : null), [page]);

  if (!page || !article) return <NotFoundPage />;

  // The section's pages form a loop (Overview → Genetics → Immunology → Data Science → Overview),
  // so every topic page has both a previous and a next page and the pager never shows a lone card.
  const pagesInSection = sectionByKey('research')?.children ?? [];
  const count = pagesInSection.length;
  const index = pagesInSection.findIndex((child) => normalizePath(child.href) === path);
  const prev = index >= 0 && count > 1 ? pagesInSection[(index - 1 + count) % count] : null;
  const next = index >= 0 && count > 2 ? pagesInSection[(index + 1) % count] : null;

  // sidebarStart="title": the sidebar starts level with the kicker, beside the H1 and lead, as on
  // the original site (no empty band to the right of a long lead).
  return (
    <PageLayout title={page.title} lead={page.lead || undefined} sidebarStart="title" className="topic-page">
      <article className="research-article topic-page__article" aria-label={page.title}>
        {article.intro.length ? (
          <div className="research-article__flow topic-page__intro">
            <ArticleBlocks blocks={article.intro} fallbackAlt={page.title} />
          </div>
        ) : null}
        {article.sections.map((section) => (
          <ArticleSection key={section.id} section={section} />
        ))}
        <TopicPager prev={prev} next={next} />
      </article>
    </PageLayout>
  );
}
