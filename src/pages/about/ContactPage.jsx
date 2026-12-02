import { useMemo } from 'react';
import { PageLayout, Prose, Card, Kicker, RowList, Row, SectionHeader } from '../../components';
import { site, stripHtml as textOf } from '../../lib';
import pages from '../../data/pages.json';
import { toCrumbs, telHref } from './aboutUtils.js';
import './ContactPage.css';

const FIELD = { phone: /^(phone|tel|telephone)$/i, fax: /^fax$/i, email: /^e-?mail$/i };

/**
 * The page HTML opens with the address lines and "Phone: … / Fax: … / Email: …" separated by <br>,
 * followed by an <h2> section ("Support Our Work"). Split it into address lines, labelled fields and
 * the rest, so the contact details can be laid out while every line of the data is still shown.
 */
function parseContact(html = '') {
  const cut = html.search(/<h2[\s>]/i);
  const head = cut >= 0 ? html.slice(0, cut) : html;
  const rest = cut >= 0 ? html.slice(cut) : '';

  const lines = head
    .replace(/<\/p>\s*<p[^>]*>/gi, '<br/>')
    .replace(/<\/?p[^>]*>/gi, '')
    .split(/<br\s*\/?>/i)
    .map((line) => line.trim())
    .filter((line) => textOf(line));

  const address = [];
  const fields = {};
  for (const line of lines) {
    const m = textOf(line).match(/^([A-Za-z-]+)\s*:\s*(.+)$/);
    const key = m && Object.keys(FIELD).find((k) => FIELD[k].test(m[1]));
    if (key) {
      const mail = line.match(/href="mailto:([^"]+)"/i);
      fields[key] = { label: m[1], value: m[2].trim(), href: mail ? `mailto:${mail[1].trim()}` : undefined };
    } else {
      address.push(textOf(line));
    }
  }

  const h2 = rest.match(/^\s*<h2[^>]*>([\s\S]*?)<\/h2>/i);
  return {
    address,
    fields,
    restTitle: h2 ? textOf(h2[1]) : null,
    restHtml: (h2 ? rest.slice(h2[0].length) : rest).trim(),
  };
}

/** site.json's address (the full one, as in the footer) plus any line only the page has. */
function mergeAddress(siteLines = [], pageLines = []) {
  const seen = new Set(siteLines.map((l) => l.toLowerCase()));
  return [...siteLines, ...pageLines.filter((l) => !seen.has(l.toLowerCase()))];
}

export default function ContactPage() {
  const page = pages['/contact'];
  const { contact } = site;
  const parsed = useMemo(() => parseContact(page.html), [page.html]);

  const address = mergeAddress(contact.address, parsed.address);
  const phone = parsed.fields.phone?.value || contact.phone;
  const fax = parsed.fields.fax?.value || contact.fax;
  const email = parsed.fields.email;

  const lines = [
    phone && { key: 'phone', label: parsed.fields.phone?.label || 'Phone', value: phone, href: telHref(phone) },
    fax && { key: 'fax', label: parsed.fields.fax?.label || 'Fax', value: fax },
    email && { key: 'email', label: email.label, value: email.value, href: email.href },
  ].filter(Boolean);

  return (
    <PageLayout
      title={page.title}
      lead={page.lead}
      breadcrumbs={toCrumbs(page.breadcrumbs)}
      sidebarOmit={['support']}
      sidebarRule={false}
      className="contact-page"
    >
      <div className="contact-page__details">
        <div className="contact-page__grid">
          {address.length ? (
            <Card padding="lg" className="contact-page__visit">
              <Kicker as="h2" className="contact-page__kicker">
                Address
              </Kicker>
              <address className="contact-page__address">
                {address.map((line, i) => (
                  <span key={`${line}-${i}`} className="contact-page__address-line">
                    {line}
                  </span>
                ))}
              </address>
            </Card>
          ) : null}

          {lines.length ? (
            <RowList density="compact" className="contact-page__lines" aria-label="Phone, fax and email">
              {lines.map((line) => (
                <Row
                  key={line.key}
                  eyebrow={line.label}
                  titleAs="p"
                  title={line.value}
                  to={line.href}
                  className="contact-page__line"
                />
              ))}
            </RowList>
          ) : null}
        </div>
      </div>

      {parsed.restTitle || parsed.restHtml ? (
        <section className="contact-page__more" aria-labelledby={parsed.restTitle ? 'contact-more' : undefined}>
          {parsed.restTitle ? <SectionHeader id="contact-more" title={parsed.restTitle} variant="title" /> : null}
          {parsed.restHtml ? <Prose html={parsed.restHtml} measure className="contact-page__prose" /> : null}
        </section>
      ) : null}
    </PageLayout>
  );
}
