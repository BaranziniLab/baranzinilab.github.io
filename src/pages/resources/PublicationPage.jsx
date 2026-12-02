import { useState } from 'react';
import { Link, useParams } from 'react-router';
import {
  Button,
  Card,
  Icon,
  NotFoundPage,
  PageLayout,
  Row,
  RowList,
  SectionHeader,
  SmartLink,
} from '../../components';
import { slashBreaks, truncate } from '../../lib';
import { dateInYear, isUrl, journalFor, journalLabel, membersFor, publications } from './publicationData.js';
import { Authors } from './Authors.jsx';
import './PublicationPage.css';

/** A URL that wraps after the slashes of its path ("…/profile/" then "861344021"), not mid-number. */
function urlBreaks(text) {
  const m = /^(https?:\/\/)(.*)$/i.exec(text);
  return m ? (
    <>
      {m[1]}
      {slashBreaks(m[2])}
    </>
  ) : (
    slashBreaks(text)
  );
}

/** An external link that says so (icon + screen-reader note). */
function ExternalLink({ href, children, className = '' }) {
  // The icon stays on the line of the text's last characters (a long URL never leaves it alone).
  const text = typeof children === 'string' ? children : null;
  const head = text ? text.slice(0, -4) : null;
  const tail = text ? text.slice(-4) : null;
  return (
    <SmartLink href={href} className={`publication-page__ext${className ? ` ${className}` : ''}`}>
      {text ? urlBreaks(head) : children}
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
  if (!pub) return null;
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
        {pub.journal ? <cite>{journalLabel(pub.journal)}</cite> : null}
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
  // "Published" is the year the publication is listed under (on /publications, people pages and search).
  // When the PubMed issue date falls in another year (online 2025, issue "2026 Feb"), that date moves
  // into the citation, as the full citation writes it: "2026 Feb; 32(2):151-162".
  const sameYear = dateInYear(pub);
  const published = sameYear ? pub.date : pub.year != null ? String(pub.year) : pub.date || null;
  const citation = !sameYear && pub.date && pub.year != null
    ? [pub.date, pub.citation].filter(Boolean).join('; ')
    : pub.citation;

  return (
    <PageLayout
      title={pub.title}
      titleSize="long"
      docTitle={pub.title}
      kicker={journalLabel(pub.journal) || 'Publication'}
      breadcrumbs={[
        { label: 'Home', to: '/' },
        { label: 'Resources', to: '/resources' },
        { label: 'Publications', to: '/publications' },
        // The H1 right below carries the full title. Shortened, the trail stays one line from 1440px down
        // to 641px (the full title takes a line or two of its own at 1024 and 768); phones add an ellipsis.
        { label: truncate(pub.title, 64) },
      ]}
      // The sidebar starts level with the kicker/H1 block, so its top is the same on every
      // publication (and every news story) whatever the title's length.
      sidebarStart="title"
      className="publication-page"
    >
      {pub.authors ? (
        <p className="publication-page__authors">
          <span className="sr-only">Authors: </span>
          <Authors text={pub.authors} />
        </p>
      ) : null}

      <dl className="publication-page__facts">
        {pub.journal ? (
          <Fact label="Journal">
            <Link to={journalHref} className="publication-page__journal">
              <cite>{journalLabel(pub.journal)}</cite>
            </Link>
            {pub.journalAbbrev && pub.journalAbbrev !== pub.journal ? (
              <>
                {' '}
                <span className="publication-page__abbrev">({pub.journalAbbrev})</span>
              </>
            ) : null}
          </Fact>
        ) : null}
        {published ? (
          <Fact label="Published">
            <span className="num">{published}</span>
          </Fact>
        ) : null}
        {citation ? (
          <Fact label="Citation">
            <span className="num">{citation}</span>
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
            <p className="publication-page__cite-text">
              {/* The citation opens with the author list: keep each name whole there too. */}
              {pub.authors && pub.fullCitation.startsWith(pub.authors) ? (
                <>
                  <Authors text={pub.authors} />
                  {pub.fullCitation.slice(pub.authors.length)}
                </>
              ) : (
                pub.fullCitation
              )}
            </p>
          </Card>
          <CopyCitation text={pub.fullCitation} />
        </section>
      ) : null}

      {members.length ? (
        <section className="publication-page__section" aria-labelledby="pub-members">
          <SectionHeader id="pub-members" title="Lab members" />
          <RowList density="compact">
            {members.map((person) => (
              <Row
                key={person.slug}
                to={person.route || `/people/${person.slug}`}
                title={person.name}
                meta={person.position || null}
                thumb={{ name: person.name, src: person.photo, position: person.photoPosition }}
                thumbShape="circle"
                thumbSize="sm"
              />
            ))}
          </RowList>
        </section>
      ) : null}

      {prev || next ? (
        <nav
          className={`publication-page__pager${prev && next ? '' : ' publication-page__pager--single'}`}
          aria-label={prev && next ? 'Previous and next publications' : prev ? 'Previous publication' : 'Next publication'}
        >
          <PagerLink pub={prev} direction="prev" />
          <PagerLink pub={next} direction="next" />
        </nav>
      ) : null}

      <div className="publication-page__back">
        <Button variant="ghost" to="/publications" arrow={false} icon={<Icon name="arrow-left" size={16} />}>
          All publications
        </Button>
      </div>
    </PageLayout>
  );
}
