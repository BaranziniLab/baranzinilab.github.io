import { Navigate, useLocation } from 'react-router';
import legacy from '../data/legacy-redirects.json';
import { normalizePath } from '../lib/site.js';
import { PageLayout } from './PageLayout.jsx';
import { Button } from './Button.jsx';
import { SearchField } from './SearchField.jsx';
import './NotFoundPage.css';

const LEGACY = Object.fromEntries(Object.entries(legacy).map(([from, to]) => [normalizePath(from), to]));

/**
 * The 404 page. Before giving up it tries the legacy-redirect table again with a normalised
 * path (trailing slash, upper case), so old links such as /Node/36/ still land.
 */
export function NotFoundPage() {
  const { pathname } = useLocation();
  const target = LEGACY[normalizePath(pathname)];
  if (target) return <Navigate to={target} replace />;

  return (
    <PageLayout
      title="Page not found"
      kicker="Error 404"
      breadcrumbs={false}
      sidebar={false}
      lead="The page you were looking for has moved or no longer exists. The lab’s site was rebuilt, so an old link may point somewhere new."
      className="not-found-page"
    >
      <div className="not-found-page__search">
        <SearchField
          size="lg"
          label="Search the Baranzini Lab site"
          placeholder="Search people, research, publications…"
          placeholderSm="Search the site"
        />
      </div>
      <div className="cluster not-found-page__actions">
        <Button to="/">Go to the home page</Button>
        <Button to="/research" variant="secondary">
          Our research
        </Button>
        <Button to="/contact" variant="secondary">
          Contact us
        </Button>
      </div>
    </PageLayout>
  );
}

export default NotFoundPage;
