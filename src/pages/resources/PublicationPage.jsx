import { useState } from 'react';
import { Link, useParams } from 'react-router';
import {
  Button,
  Card,
  Icon,
  NotFoundPage,
  PageLayout,
  Portrait,
  SectionHeader,
  SmartLink,
} from '../../components';
import { truncate } from '../../lib/text.js';
import { isUrl, journalFor, membersFor, publications } from './publicationData.js';
import './PublicationPage.css';

/** An external link that says so (icon + screen-reader note). */
function ExternalLink({ href, children, className = '' }) {
  // The icon stays on the line of the text's last characters (a long URL never leaves it alone).
  const text = typeof children === 'string' ? children : null;
  const head = text ? text.slice(0, -4) : null;
  const tail = text ? text.slice(-4) : null;
  return (
    <SmartLink href={href} className={`publication-page__ext${className ? ` ${className}` : ''}`}>
      {text ? head : children}
      <span className="publication-page__ext-tail">
        {tail}
        <Icon name="external" size={14} className="publication-page__ext-icon" />
      </span>
      <span className="sr-only"> (opens in a new tab)</span>
    </SmartLink>
  );
}

function Fact({ label, children }) {
  return (
    <div className="publication-page__fact">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

/** "Copy citation" with a short confirmation that screen readers hear too. */
function CopyCitation({ text }) {
  const [state, setState] = useState('idle');
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setState('done');
    } catch {
      setState('failed');
    }
    window.setTimeout(() => setState('idle'), 2400);
  };
  return (
    <div className="publication-page__copy">
      <Button variant="secondary" size="sm" onClick={copy}>
        Copy citation
      </Button>
      <span className="publication-page__copy-note" role="status">
        {state === 'done' ? 'Copied to the clipboard' : state === 'failed' ? 'Select the text to copy it' : ''}
      </span>
    </div>
  );
}

function PagerLink({ pub, direction }) {
  if (!pub) return <div className="publication-page__pager-empty" aria-hidden="true" />;
  const prev = direction === 'prev';
  return (
    <Card to={pub.route || `/publications/${pub.slug}`} className={`publication-page__pager-card publication-page__pager-card--${direction}`}>
      <span className="publication-page__pager-label">
        {prev ? <Icon name="arrow-left" size={14} /> : null}
        {prev ? 'Previous publication' : 'Next publication'}
        {prev ? null : <Icon name="arrow-right" size={14} />}
      </span>
      <span className="publication-page__pager-title">{pub.title}</span>
      <span className="publication-page__pager-meta">
        {pub.journal ? <cite>{pub.journal}</cite> : null}
        {pub.year ? <span className="publication-page__pager-year num">{pub.journal ? `\u00a0· ${pub.year}` : pub.year}</span> : null}
      </span>
    </Card>
  );
}

export default function PublicationPage() {
  const { slug } = useParams();
  const index = publications.findIndex((p) => p.slug === slug);
  const pub = index >= 0 ? publications[index] : null;
  if (!pub) return <NotFoundPage />;

  const journal = journalFor(pub);
  const journalHref = `/publications?journal=${encodeURIComponent(pub.journalKey || journal?.slug || '')}`;
  const members = membersFor(pub.slug);
  const prev = publications[index - 1] || null;
  const next = publications[index + 1] || null;
  const links = (pub.links || []).filter((l) => l && l.href);
  const pubmedHref = links.find((l) => /pubmed/i.test(l.label) || /pubmed|ncbi\.nlm\.nih\.gov/i.test(l.href))?.href
    || (pub.pmid ? `https://pubmed.ncbi.nlm.nih.gov/${pub.pmid}/` : null);
  const extra = Object.entries(pub.extra || {}).filter(([, v]) => v != null && String(v).trim() !== '');

  return (
    <PageLayout
      title={pub.title}
      docTitle={pub.title}
      kicker={pub.journal || 'Publication'}
      breadcrumbs={[
        { label: 'Home', to: '/' },
        { label: 'Resources', to: '/resources' },
        { label: 'Publications', to: '/publications' },
        { label: truncate(pub.title, 64) },
      ]}
      className="publication-page"
    >
      {pub.authors ? (
        <p className="publication-page__authors">
          <span className="sr-only">Authors: </span>
          {pub.authors}
        </p>
      ) : null}

      <dl className="publication-page__facts">
        {pub.journal ? (
          <Fact label="Journal">
            <Link to={journalHref} className="publication-page__journal">
              <cite>{pub.journal}</cite>
            </Link>
            {pub.journalAbbrev && pub.journalAbbrev !== pub.journal ? (
              <span className="publication-page__abbrev"> ({pub.journalAbbrev})</span>
            ) : null}
          </Fact>
        ) : null}
        {pub.date || pub.year ? (
          <Fact label="Published">
            <span className="num">{pub.date || pub.year}</span>
          </Fact>
        ) : null}
        {pub.citation ? (
          <Fact label="Citation">
            <span className="num">{pub.citation}</span>
          </Fact>
        ) : null}
        {pub.pmid ? (
          <Fact label="PMID">
            {pubmedHref ? <ExternalLink href={pubmedHref}>{pub.pmid}</ExternalLink> : <span className="num">{pub.pmid}</span>}
          </Fact>
        ) : null}
        {pub.pmcid ? (
          <Fact label="PMCID">
            <ExternalLink href={`https://www.ncbi.nlm.nih.gov/pmc/articles/${pub.pmcid}/`}>{pub.pmcid}</ExternalLink>
          </Fact>
        ) : null}
        {pub.doi ? (
          <Fact label="DOI">
            <ExternalLink href={/^https?:/i.test(pub.doi) ? pub.doi : `https://doi.org/${pub.doi}`}>{pub.doi}</ExternalLink>
          </Fact>
        ) : null}
        {extra.map(([label, value]) => (
          <Fact key={label} label={label}>
            {isUrl(String(value)) ? <ExternalLink href={String(value).trim()}>{String(value).trim()}</ExternalLink> : String(value)}
          </Fact>
        ))}
      </dl>

      {links.length ? (
        <div className="publication-page__actions">
          {links.map((l, i) => (
            <Button key={l.href} href={l.href} variant={i === 0 ? 'primary' : 'secondary'}>
              {`View on ${l.label}`}
            </Button>
          ))}
          {pub.journal ? (
            <Button variant="ghost" to={journalHref}>
              More in {pub.journal}
            </Button>
          ) : null}
        </div>
      ) : null}

      {pub.abstract ? (
        <section className="publication-page__section" aria-labelledby="pub-abstract">
          <SectionHeader id="pub-abstract" title="Abstract" />
          <p className="publication-page__abstract">{pub.abstract}</p>
        </section>
      ) : null}

      {pub.fullCitation ? (
        <section className="publication-page__section" aria-labelledby="pub-citation">
          <SectionHeader id="pub-citation" title="Full citation" />
          <Card className="publication-page__cite" padding="md">
            <p className="publication-page__cite-text">{pub.fullCitation}</p>
          </Card>
          <CopyCitation text={pub.fullCitation} />
        </section>
      ) : null}

      {members.length ? (
        <section className="publication-page__section" aria-labelledby="pub-members">
          <SectionHeader id="pub-members" title="Lab members" />
          <ul className="publication-page__members">
            {members.map((person) => (
              <li key={person.slug} className="publication-page__member">
                <Portrait
                  src={person.photo}
                  name={person.name}
                  alt=""
                  shape="circle"
                  size={56}
                  position={person.photoPosition}
                />
                <div className="publication-page__member-text">
                  <Link to={person.route || `/people/${person.slug}`} className="publication-page__member-link">
                    {person.name}
                  </Link>
                  {person.position ? <p className="publication-page__member-role">{person.position}</p> : null}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <nav className="publication-page__pager" aria-label="Previous and next publications">
        <PagerLink pub={prev} direction="prev" />
        <PagerLink pub={next} direction="next" />
      </nav>

      <div className="publication-page__back">
        <Button variant="ghost" to="/publications" arrow={false} icon={<Icon name="arrow-left" size={16} />}>
          All publications
        </Button>
      </div>
    </PageLayout>
  );
}
