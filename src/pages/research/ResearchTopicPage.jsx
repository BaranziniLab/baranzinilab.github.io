import { useLocation } from 'react-router';
import { PageLayout } from '../../components';
import { sectionByKey, normalizePath } from '../../lib/site.js';

// TODO(page agent): replace this placeholder with the real research topic page.
// One component serves /research/genetics, /research/immunology and /research/data-science;
// pick the content by pathname (e.g. from src/data/research.json or pages.json).
export default function ResearchTopicPage() {
  const { pathname } = useLocation();
  const topic = sectionByKey('research').children.find((c) => normalizePath(c.href) === normalizePath(pathname));
  return (
    <PageLayout title={topic?.label || 'Research'}>
      <p>This page is being rebuilt.</p>
    </PageLayout>
  );
}
