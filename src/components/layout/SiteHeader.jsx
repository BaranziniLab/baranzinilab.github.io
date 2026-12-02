import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { site } from '../../lib/site.js';
import { Icon } from '../Icon.jsx';
import { SearchField } from '../SearchField.jsx';
import { MainNav } from './MainNav.jsx';
import { MobileNav } from './MobileNav.jsx';
import './SiteHeader.css';

const MOBILE_QUERY = '(max-width: 959px)';

/**
 * The site header. Desktop (≥960px): wordmark + search on the first row, main nav on the second.
 * It is sticky with a negative top, so once scrolled only the nav row stays, gains a compact
 * wordmark and a hairline. Below 960px: one row with the wordmark, a search link and a 44px
 * menu button that opens <MobileNav>. While the menu is open, everything in the shell outside the
 * header (skip link, UCSF bar, <main>, footer) is inert, so Tab stays in the header and the panel.
 */
export function SiteHeader() {
  const { pathname, search } = useLocation();
  const headerRef = useRef(null);
  const buttonRef = useRef(null);
  const [stuck, setStuck] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [panelTop, setPanelTop] = useState(0);

  // Stuck state: the header's top has reached its sticky offset.
  useEffect(() => {
    const el = headerRef.current;
    if (!el) return undefined;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const stickyTop = parseFloat(getComputedStyle(el).top) || 0;
      const top = el.getBoundingClientRect().top;
      setStuck(window.scrollY > 0 && top <= stickyTop + 0.5);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  const closeMenu = useCallback(() => setMenuOpen(false), []);

  // Close on navigation, in the same render as the new location: the commit that shows the new
  // page then also lifts the inert below, before ScrollToTop moves focus to <main>.
  const locationKey = `${pathname}${search}`;
  const [menuLocation, setMenuLocation] = useState(locationKey);
  if (menuLocation !== locationKey) {
    setMenuLocation(locationKey);
    setMenuOpen(false);
  }

  // Close when the viewport grows past the mobile breakpoint.
  useEffect(() => {
    const mq = window.matchMedia(MOBILE_QUERY);
    const onChange = () => {
      if (!mq.matches) closeMenu();
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [closeMenu]);

  // While open: everything outside the header is inert (a layout effect, so the cleanup that lifts
  // it runs in the commit's mutation phase, before any layout effect such as ScrollToTop's).
  useLayoutEffect(() => {
    const header = headerRef.current;
    if (!menuOpen || !header?.parentElement) return undefined;
    const outside = [...header.parentElement.children].filter((el) => el !== header && !el.inert);
    outside.forEach((el) => {
      el.inert = true;
    });
    return () =>
      outside.forEach((el) => {
        el.inert = false;
      });
  }, [menuOpen]);

  // While open: lock page scroll, close on Escape.
  useEffect(() => {
    if (!menuOpen) return undefined;
    const root = document.documentElement;
    root.classList.add('is-scroll-locked');
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      root.classList.remove('is-scroll-locked');
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  const toggleMenu = () => {
    if (!menuOpen && headerRef.current) setPanelTop(Math.max(0, headerRef.current.getBoundingClientRect().bottom));
    setMenuOpen((v) => !v);
  };

  return (
    <header ref={headerRef} className={`site-header${stuck ? ' is-stuck' : ''}${menuOpen ? ' is-menu-open' : ''}`}>
      <div className="site-header__top">
        <div className="wrap site-header__top-inner">
          <Link to="/" className="wordmark" aria-label={`${site.labName}, home`}>
            {site.labName}
          </Link>
          <SearchField className="site-header__search" />
          <div className="site-header__actions">
            <Link to="/search" className="site-header__icon-btn" aria-label="Search">
              <Icon name="search" size={20} />
            </Link>
            <button
              ref={buttonRef}
              type="button"
              className="site-header__icon-btn site-header__menu-btn"
              aria-expanded={menuOpen}
              aria-controls="mobile-nav"
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              onClick={toggleMenu}
            >
              <Icon name={menuOpen ? 'close' : 'menu'} size={22} />
            </button>
          </div>
        </div>
      </div>
      <div className="site-header__nav-row">
        <div className="wrap site-header__nav-inner">
          <Link to="/" className="wordmark wordmark--compact" tabIndex={stuck ? undefined : -1} aria-hidden={!stuck}>
            {site.labName}
          </Link>
          <MainNav />
        </div>
      </div>
      <MobileNav id="mobile-nav" open={menuOpen} onClose={closeMenu} top={panelTop} />
    </header>
  );
}

export default SiteHeader;
