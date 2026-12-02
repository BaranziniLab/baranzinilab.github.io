import { Suspense } from 'react';
import { Outlet } from 'react-router';
import { SkipLink } from './SkipLink.jsx';
import { ScrollToTop } from './ScrollToTop.jsx';
import { RouteAnnouncer } from './RouteAnnouncer.jsx';
import { UcsfBar } from './UcsfBar.jsx';
import { SiteHeader } from './SiteHeader.jsx';
import { Footer } from './Footer.jsx';
import './Layout.css';

/** Holds the page's height while a lazily loaded page chunk arrives, so the footer does not jump. */
export function PageFallback() {
  return <div className="page-fallback" aria-busy="true" />;
}

/**
 * The app shell: skip link, UCSF bar, sticky header, <main id="main">, footer. After a client-side
 * navigation ScrollToTop moves focus to <main> and RouteAnnouncer reads the new page title.
 */
export function Layout() {
  return (
    <div className="site">
      <SkipLink />
      <ScrollToTop />
      <UcsfBar />
      <SiteHeader />
      <main id="main" className="site-main" tabIndex={-1}>
        <Suspense fallback={<PageFallback />}>
          <Outlet />
        </Suspense>
      </main>
      <Footer />
      <RouteAnnouncer />
    </div>
  );
}

export default Layout;
