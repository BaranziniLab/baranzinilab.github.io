import { isRouteErrorResponse, useRouteError } from 'react-router';
import { PageLayout } from './PageLayout.jsx';
import { Button } from './Button.jsx';
import { NotFoundPage } from './NotFoundPage.jsx';

/** Shown inside the shell when a page throws (or its code chunk fails to load after a deploy). */
export function RouteError() {
  const error = useRouteError();
  if (isRouteErrorResponse(error) && error.status === 404) return <NotFoundPage />;
  if (import.meta.env.DEV) console.error(error);
  return (
    <PageLayout
      title="Something went wrong"
      kicker="Error"
      breadcrumbs={false}
      sidebar={false}
      lead="This page could not be displayed. Reloading usually fixes it; if not, please let us know."
    >
      <div className="cluster" style={{ gap: 'var(--space-3)' }}>
        <Button onClick={() => window.location.reload()}>Reload the page</Button>
        <Button to="/" variant="secondary">
          Go to the home page
        </Button>
      </div>
    </PageLayout>
  );
}

export default RouteError;
