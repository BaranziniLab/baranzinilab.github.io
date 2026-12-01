import { useEffect, useId, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { site, sectionForPath, currentChild, normalizePath } from '../../lib/site.js';
import { Icon } from '../Icon.jsx';
import { SearchField } from '../SearchField.jsx';
import './MobileNav.css';

function Section({ item, pathname, defaultOpen, onNavigate }) {
  const uid = useId().replace(/:/g, '');
  const [open, setOpen] = useState(defaultOpen);
  const section = sectionForPath(item.href);
  const active = sectionForPath(pathname)?.href === item.href;
  const current = active ? currentChild(section, pathname) : null;

  useEffect(() => setOpen(defaultOpen), [defaultOpen]);

  if (!item.children?.length) {
    return (
      <li className={`mobile-nav__section${active ? ' is-active' : ''}`}>
        <Link className="mobile-nav__top" to={item.href} aria-current={active ? 'page' : undefined} onClick={onNavigate}>
          {item.label}
        </Link>
      </li>
    );
  }

  return (
    <li className={`mobile-nav__section${active ? ' is-active' : ''}${open ? ' is-open' : ''}`}>
      <button
        type="button"
        className="mobile-nav__top"
        aria-expanded={open}
        aria-controls={`mnav-${uid}`}
        onClick={() => setOpen((v) => !v)}
      >
        <span>{item.label}</span>
        <Icon className="mobile-nav__chevron" name="chevron-down" size={18} />
      </button>
      <ul className="mobile-nav__sub" id={`mnav-${uid}`} hidden={!open}>
        {item.children.map((child) => {
          const isCurrent = current === child;
          return (
            <li key={child.href}>
              <Link
                to={child.href}
                className={`mobile-nav__link${isCurrent ? ' is-current' : ''}`}
                aria-current={normalizePath(child.href) === normalizePath(pathname) ? 'page' : isCurrent ? 'true' : undefined}
                onClick={onNavigate}
              >
                {child.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </li>
  );
}

/**
 * The phone/tablet menu (<960px): a full-width panel under the header with the site search,
 * accordion sections (the current one open) and the UCSF links. Controlled by SiteHeader.
 */
export function MobileNav({ id = 'mobile-nav', open, onClose, top = 0 }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const activeHref = sectionForPath(pathname)?.href;

  return (
    <div
      id={id}
      className={`mobile-nav${open ? ' is-open' : ''}`}
      style={{ '--mobile-nav-top': `${top}px` }}
      inert={!open}
      aria-hidden={!open}
    >
      <div className="mobile-nav__scroll">
        <div className="wrap mobile-nav__inner">
          <SearchField
            size="lg"
            className="mobile-nav__search"
            onSearch={(q) => {
              onClose();
              navigate(q ? `/search?q=${encodeURIComponent(q)}` : '/search');
            }}
          />
          <nav aria-label="Main">
            <ul className="mobile-nav__list">
              {site.nav.map((item) => (
                <Section
                  key={item.href}
                  item={item}
                  pathname={pathname}
                  defaultOpen={activeHref === item.href}
                  onNavigate={onClose}
                />
              ))}
            </ul>
          </nav>
          <ul className="mobile-nav__ucsf" aria-label="UCSF">
            <li>
              <a href={site.ucsfBar.home.href}>UCSF.edu</a>
            </li>
            {site.ucsfBar.links.map((link) => (
              <li key={link.href}>
                <a href={link.href}>{link.label}</a>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

export default MobileNav;
