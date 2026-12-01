import { useState } from 'react';
import { site } from '../../lib/site.js';
import { asset } from '../../lib/url.js';
import './UcsfBar.css';

/** The UCSF logo: the brand SVG if it is present in public/images/brand/, else a text wordmark. */
export function UcsfLogo({ className = '' }) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <span className={`ucsf-logo ucsf-logo--text${className ? ` ${className}` : ''}`} aria-hidden="true">
        UCSF
      </span>
    );
  }
  return (
    <img
      className={`ucsf-logo${className ? ` ${className}` : ''}`}
      src={asset('/images/brand/ucsf-logo.svg')}
      alt=""
      width="41"
      height="20"
      onError={() => setFailed(true)}
    />
  );
}

/**
 * The navy University bar above the site header: UCSF logo + "University of California
 * San Francisco" at left, UCSF Health / Search UCSF / About UCSF at right.
 * (No "Give to UCSF": the lab asked for it to be removed.)
 */
export function UcsfBar() {
  const { home, links } = site.ucsfBar;
  return (
    <div className="ucsf-bar">
      <div className="wrap ucsf-bar__inner">
        <a className="ucsf-bar__home" href={home.href}>
          <UcsfLogo />
          <span className="ucsf-bar__name">{home.label}</span>
        </a>
        <nav className="ucsf-bar__nav" aria-label="University of California San Francisco">
          <ul className="ucsf-bar__links">
            {links.map((link) => (
              <li key={link.href}>
                <a className="ucsf-bar__link" href={link.href}>
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </div>
  );
}

export default UcsfBar;
