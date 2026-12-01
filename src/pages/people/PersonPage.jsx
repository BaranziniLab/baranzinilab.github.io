import { useParams } from 'react-router';
import { PageLayout } from '../../components';
import { titleFromSlug } from '../../lib/slug.js';

// TODO(page agent): replace this placeholder with the real detail page.
// Route /people/:slug — portrait, role, bio, publications (src/data/people.json).
// Look the record up by slug in its data file, e.g.
//   import people from '../../data/people.json';
//   const person = people.find((p) => p.slug === slug);
// and render <NotFoundPage /> when it is missing.
export default function PersonPage() {
  const { slug } = useParams();
  return (
    <PageLayout title={titleFromSlug(slug)}>
      <p>This page is being rebuilt.</p>
    </PageLayout>
  );
}
