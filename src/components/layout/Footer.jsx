import { Link } from 'react-router';
import { site } from '../../lib/site.js';
import { SmartLink } from '../SmartLink.jsx';
import { Kicker } from '../Kicker.jsx';
import './Footer.css';

const tel = (s) => `tel:+1${String(s).replace(/\D/g, '')}`;

/** Navy footer: lab name + tagline, address, phone/fax/email, then © and the legal links. */
export function Footer() {
  const { contact } = site;
  return (
    <footer className="site-footer">
      <div className="wrap site-footer__main">
        <div className="site-footer__brand">
          <Link to="/" className="site-footer__name">
            {site.footerName}
          </Link>
          <p className="site-footer__tagline">{site.tagline}</p>
        </div>
        <div className="site-footer__col">
          <Kicker as="h2" tone="on-dark">
            Visit
          </Kicker>
          <address className="site-footer__address">
            {contact.address.map((line, i) => (
              <span key={i}>{line}</span>
            ))}
          </address>
        </div>
        <div className="site-footer__col">
          <Kicker as="h2" tone="on-dark">
            Contact
          </Kicker>
          <dl className="site-footer__contact">
            <div>
              <dt>Phone</dt>
              <dd>
                <a href={tel(contact.phone)}>{contact.phone}</a>
              </dd>
            </div>
            <div>
              <dt>Fax</dt>
              <dd>{contact.fax}</dd>
            </div>
            <div>
              <dt>Email</dt>
              <dd>
                <SmartLink to={contact.email.href}>{contact.email.label}</SmartLink>
              </dd>
            </div>
          </dl>
        </div>
      </div>
      <div className="wrap site-footer__legal">
        <p className="site-footer__copy">{site.copyright}</p>
        <ul className="site-footer__legal-links">
          {site.legal.map((link) => (
            <li key={link.label}>
              <SmartLink to={link.href}>
                {link.label}
              </SmartLink>
            </li>
          ))}
        </ul>
      </div>
    </footer>
  );
}

export default Footer;
