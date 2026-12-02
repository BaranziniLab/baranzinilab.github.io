import { useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router';

/**
 * Scrolls to the top when the pathname changes (or to #hash when there is one) and, after a link
 * was followed, moves keyboard focus to <main id="main"> (tabIndex -1, no ring), so keyboard and
 * screen-reader users start on the new page instead of on a stale link or <body>.
 * Query-string changes (filters, ?page=) neither scroll nor move focus; Back/Forward keeps the
 * browser's position; the first page load (and a legacy redirect during it) leaves focus alone.
 *
 * Runs in a layout effect before <main>'s subtree commits, so a page that focuses something itself
 * (an autoFocus field) still wins. SiteHeader lifts the open menu's `inert` from <main> in the
 * commit's mutation phase, before this runs.
 */
export function ScrollToTop({ focusTarget = 'main' }) {
  const { pathname, hash } = useLocation();
  const navType = useNavigationType();
  const followedLink = useRef(false);

  useLayoutEffect(() => {
    if (navType === 'PUSH') followedLink.current = true;
    if (navType === 'POP') return;
    if (hash) {
      const id = decodeURIComponent(hash.slice(1));
      const el = document.getElementById(id);
      if (el) {
        el.scrollIntoView({ block: 'start' });
        return;
      }
    }
    window.scrollTo(0, 0);
    if (followedLink.current) document.getElementById(focusTarget)?.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  return null;
}

export default ScrollToTop;
