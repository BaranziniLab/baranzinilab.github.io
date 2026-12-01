import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router';
import { site, sectionForPath, currentChild, normalizePath } from '../../lib/site.js';
import { Icon } from '../Icon.jsx';
import './MainNav.css';

const HOVER_CLOSE_DELAY = 140;

function DropdownItem({ item, index, count, isOpen, isActive, onOpen, onHoverClose, onToggle, onClose, pathname }) {
  const uid = useId().replace(/:/g, '');
  const menuId = `nav-menu-${uid}`;
  const buttonRef = useRef(null);
  const listRef = useRef(null);
  const section = sectionForPath(item.href);
  const current = isActive ? currentChild(section, pathname) : null;
  const alignEnd = index >= count - 2;

  const focusItem = (which) => {
    requestAnimationFrame(() => {
      const links = [...(listRef.current?.querySelectorAll('a') || [])];
      if (!links.length) return;
      const target = which === 'last' ? links[links.length - 1] : links[0];
      target.focus();
    });
  };

  const onButtonKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      onOpen(true);
      focusItem('first');
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      onOpen(true);
      focusItem('last');
    }
  };

  const onMenuKeyDown = (e) => {
    const links = [...(listRef.current?.querySelectorAll('a') || [])];
    const i = links.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      links[(i + 1) % links.length]?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      links[(i - 1 + links.length) % links.length]?.focus();
    } else if (e.key === 'Home') {
      e.preventDefault();
      links[0]?.focus();
    } else if (e.key === 'End') {
      e.preventDefault();
      links[links.length - 1]?.focus();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      onClose();
      buttonRef.current?.focus();
    }
  };

  return (
    <li
      className={`main-nav__item has-menu${isOpen ? ' is-open' : ''}${isActive ? ' is-active' : ''}`}
      onPointerEnter={(e) => e.pointerType === 'mouse' && onOpen(false)}
      onPointerLeave={(e) => e.pointerType === 'mouse' && onHoverClose()}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) onClose();
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        className="main-nav__trigger"
        aria-expanded={isOpen}
        aria-controls={menuId}
        data-nav-key={item.href}
        onClick={onToggle}
        onKeyDown={onButtonKeyDown}
      >
        <span>{item.label}</span>
        <Icon className="main-nav__chevron" name="chevron-down" size={14} strokeWidth={2} />
      </button>
      <div className={`main-nav__menu${alignEnd ? ' main-nav__menu--end' : ''}`} id={menuId} onKeyDown={onMenuKeyDown}>
        <ul ref={listRef} className="main-nav__menu-list">
          {item.children.map((child) => {
            const isCurrent = current === child;
            const exact = normalizePath(child.href) === normalizePath(pathname);
            return (
              <li key={child.href}>
                <Link
                  to={child.href}
                  className={`main-nav__menu-link${isCurrent ? ' is-current' : ''}`}
                  aria-current={exact ? 'page' : isCurrent ? 'true' : undefined}
                  tabIndex={isOpen ? undefined : -1}
                  onClick={onClose}
                >
                  {child.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </li>
  );
}

/**
 * Desktop main navigation (≥960px). Reads site.json nav. Items with children are disclosure
 * buttons that open a dropdown on hover (mouse), click, Enter/Space or ArrowDown; Escape or an
 * outside click closes it. The active section carries a teal underline.
 */
export function MainNav() {
  const { pathname } = useLocation();
  const active = sectionForPath(pathname);
  const [openKey, setOpenKey] = useState(null);
  const pinned = useRef(false);
  const timer = useRef(0);
  const navRef = useRef(null);

  const close = useCallback(() => {
    window.clearTimeout(timer.current);
    pinned.current = false;
    setOpenKey(null);
  }, []);

  useEffect(() => close(), [pathname, close]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  useEffect(() => {
    if (!openKey) return undefined;
    const onPointerDown = (e) => {
      if (!navRef.current?.contains(e.target)) close();
    };
    const onKeyDown = (e) => {
      if (e.key !== 'Escape') return;
      const btn = navRef.current?.querySelector(`[data-nav-key="${openKey}"]`);
      close();
      btn?.focus();
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [openKey, close]);

  const count = site.nav.length;

  return (
    <nav className="main-nav" aria-label="Main" ref={navRef}>
      <ul className="main-nav__list">
        {site.nav.map((item, index) => {
          const isActive = active?.href === item.href;
          if (!item.children?.length) {
            return (
              <li key={item.href} className={`main-nav__item${isActive ? ' is-active' : ''}`}>
                <NavLink to={item.href} className="main-nav__link" aria-current={isActive ? 'page' : undefined}>
                  {item.label}
                </NavLink>
              </li>
            );
          }
          const key = item.href;
          return (
            <DropdownItem
              key={key}
              item={item}
              index={index}
              count={count}
              pathname={pathname}
              isActive={isActive}
              isOpen={openKey === key}
              onOpen={(pin) => {
                window.clearTimeout(timer.current);
                if (pin) pinned.current = true;
                else if (openKey !== key) pinned.current = false;
                setOpenKey(key);
              }}
              onHoverClose={() => {
                if (pinned.current) return;
                window.clearTimeout(timer.current);
                timer.current = window.setTimeout(() => setOpenKey((k) => (k === key ? null : k)), HOVER_CLOSE_DELAY);
              }}
              onToggle={() => {
                window.clearTimeout(timer.current);
                // A click pins a hover-opened menu; a second click closes it.
                if (openKey === key && pinned.current) close();
                else {
                  pinned.current = true;
                  setOpenKey(key);
                }
              }}
              onClose={close}
            />
          );
        })}
      </ul>
    </nav>
  );
}

export default MainNav;
