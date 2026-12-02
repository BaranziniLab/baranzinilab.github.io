import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigationType } from 'react-router';
import { TITLE_EVENT, documentTitleSetFor } from '../../lib/useDocumentTitle.js';

/**
 * A visually hidden polite live region that reads the new page's title after each client-side
 * navigation ("Contact Us | Baranzini Lab"), the way a full page load would; Back/Forward included.
 * Not on first load, nor for a legacy redirect during it.
 * Pages set their title in an effect, sometimes only after their lazy chunk arrives, so it waits
 * for useDocumentTitle; a page that sets none is announced with the current title after a pause.
 */
export function RouteAnnouncer() {
  const { pathname } = useLocation();
  const navType = useNavigationType();
  const [message, setMessage] = useState('');
  const announcedPath = useRef(pathname);
  const navigated = useRef(false);

  useEffect(() => {
    if (announcedPath.current === pathname) return undefined; // first load (and StrictMode's re-run)
    announcedPath.current = pathname;
    if (navType !== 'REPLACE') navigated.current = true;
    if (!navigated.current) return undefined; // a redirect before the visitor has navigated
    let timer = 0;
    const announce = () => {
      const text = document.title;
      // A repeated message would not be re-read: make it differ by a trailing no-break space.
      setMessage((prev) => (prev === text ? `${text}\u00a0` : text));
    };
    const soon = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(announce, 150);
    };
    window.addEventListener(TITLE_EVENT, soon);
    if (documentTitleSetFor(window.location.pathname)) soon();
    else timer = window.setTimeout(announce, 2500);
    return () => {
      window.removeEventListener(TITLE_EVENT, soon);
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  return (
    <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
      {message}
    </div>
  );
}

export default RouteAnnouncer;
