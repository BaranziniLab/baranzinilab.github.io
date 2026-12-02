import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import {
  Button,
  EmptyState,
  Field,
  Icon,
  Kicker,
  PageLayout,
  Pagination,
  Row,
  RowList,
  SearchField,
  Select,
  usePagination,
} from '../../components';
import {
  findJournal,
  groupByYear,
  journalLabel,
  journalOptions,
  listCitation,
  listDate,
  matchesQuery,
  publications,
  yearOptions,
} from './publicationData.js';
import { Authors } from './Authors.jsx';
import './PublicationsPage.css';

const PAGE_SIZE = 20;
const DEBOUNCE_MS = 250;

function plural(n, word) {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

/** One publication: title (to its page), authors, then journal · date · citation. */
function PublicationRow({ pub }) {
  // journal · date · citation. A separator stays at the end of the part before it, so a wrapped
  // line never starts with a dot; the date and the citation never split. The date always belongs to
  // the year group the row sits in (listDate).
  const date = listDate(pub);
  const citation = listCitation(pub);
  const parts = [
    pub.journal ? { key: 'journal', node: <cite className="publications-page__journal">{journalLabel(pub.journal)}</cite> } : null,
    date ? { key: 'date', node: <span className="publications-page__part num">{date}</span> } : null,
    citation ? { key: 'citation', node: <span className="publications-page__part num">{citation}</span> } : null,
  ].filter(Boolean);
  return (
    <Row
      to={pub.route || `/publications/${pub.slug}`}
      title={pub.title}
      meta={
        pub.authors ? (
          <span className="publications-page__authors">
            <Authors text={pub.authors} />
          </span>
        ) : null
      }
    >
      <p className="publications-page__source">
        {parts.map((part, i) => (
          <Fragment key={part.key}>
            {part.node}
            {i < parts.length - 1 ? (
              <>
                <span className="publications-page__dot" aria-hidden="true">
                  {'\u00a0·'}
                </span>{' '}
              </>
            ) : null}
          </Fragment>
        ))}
      </p>
    </Row>
  );
}

export default function PublicationsPage() {
  const [params, setParams] = useSearchParams();
  const qParam = (params.get('q') || '').trim();
  const journalParam = params.get('journal') || '';
  const yearParam = (params.get('year') || '').trim();

  // ?journal= accepts the journal key or its legacy slug (old /publications/<journal> pages).
  const journal = useMemo(() => findJournal(journalParam), [journalParam]);
  const journalValue = journal ? journal.slug : journalParam;
  const knownYear = yearOptions.some((y) => y.year === yearParam);

  // The search box is local state, written to ?q= after a short pause (instant, but one history entry).
  const [text, setText] = useState(qParam);
  const written = useRef(qParam);

  useEffect(() => {
    // The URL changed from outside (Back/Forward, a link): show its query in the box.
    if (qParam !== written.current) {
      written.current = qParam;
      setText(qParam);
    }
  }, [qParam]);

  const writeQuery = useCallback(
    (value) => {
      const next = value.trim();
      written.current = next;
      setParams(
        (prev) => {
          const out = new URLSearchParams(prev);
          if (next) out.set('q', next);
          else out.delete('q');
          out.delete('page');
          return out;
        },
        { replace: true, preventScrollReset: true },
      );
    },
    [setParams],
  );

  useEffect(() => {
    if (text.trim() === qParam) return undefined;
    const timer = setTimeout(() => writeQuery(text), DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [text, qParam, writeQuery]);

  const setFilter = (key, value) => {
    setParams(
      (prev) => {
        const out = new URLSearchParams(prev);
        if (value) out.set(key, value);
        else out.delete(key);
        out.delete('page');
        return out;
      },
      { preventScrollReset: true },
    );
  };

  const hasFilters = Boolean(qParam || journalParam || yearParam);

  const reset = () => {
    written.current = '';
    setText('');
    setParams(new URLSearchParams(), { preventScrollReset: true });
  };

  const filtered = useMemo(
    () =>
      publications.filter((pub) => {
        if (journalParam && (!journal || pub.journalKey !== journal.slug)) return false;
        if (yearParam && String(pub.year) !== yearParam) return false;
        return matchesQuery(pub, qParam);
      }),
    [journal, journalParam, yearParam, qParam],
  );

  const { page, pageCount, pageItems, start, end, total } = usePagination(filtered, PAGE_SIZE);
  const groups = useMemo(() => groupByYear(pageItems), [pageItems]);

  // usePagination clamps ?page= (0, 999, "abc"); show the page actually displayed in the URL too.
  const pageParam = params.get('page');
  useEffect(() => {
    if (pageParam == null) return;
    const shown = page > 1 ? String(page) : null;
    if (pageParam === shown) return;
    setParams(
      (prev) => {
        const out = new URLSearchParams(prev);
        if (shown) out.set('page', shown);
        else out.delete('page');
        return out;
      },
      { replace: true, preventScrollReset: true },
    );
  }, [pageParam, page, setParams]);

  const journalName = journal ? journalLabel(journal.name) : journalParam;
  const scope = [
    journalParam ? ` in ${journalName}` : '',
    yearParam ? ` from ${yearParam}` : '',
    qParam ? ` matching “${qParam}”` : '',
  ].join('');

  return (
    <PageLayout
      title="Publications"
      docTitle={`${journal ? `${journalLabel(journal.name)} · Publications` : 'Publications'}${page > 1 ? `, page ${page}` : ''}`}
      className="publications-page"
    >
      <div className="publications-page__main">
        <div className="publications-page__filters" id="publication-filters">
          <Field label="Title or author" htmlFor="publication-search" className="publications-page__filter publications-page__filter--search">
            <SearchField
              id="publication-search"
              mode="filter"
              size="md"
              label={false}
              placeholder="Search titles and authors"
              value={text}
              onChange={setText}
              onSearch={writeQuery}
              aria-controls="publication-results"
            />
          </Field>
          <Select
            label="Journal"
            id="publication-journal"
            className="publications-page__filter publications-page__filter--journal"
            value={journalValue}
            onChange={(v) => setFilter('journal', v)}
            aria-controls="publication-results"
          >
            <option value="">All journals</option>
            {journalParam && !journal ? <option value={journalParam}>{journalParam}</option> : null}
            {journalOptions
              .filter((j) => j.count > 0 || j.slug === journalValue)
              .map((j) => (
                <option key={j.slug} value={j.slug}>
                  {journalLabel(j.name)} ({j.count})
                </option>
              ))}
          </Select>
          <Select
            label="Year"
            id="publication-year"
            className="publications-page__filter publications-page__filter--year"
            value={yearParam}
            onChange={(v) => setFilter('year', v)}
            aria-controls="publication-results"
          >
            <option value="">All years</option>
            {yearParam && !knownYear ? <option value={yearParam}>{yearParam}</option> : null}
            {yearOptions.map((y) => (
              <option key={y.year} value={y.year}>
                {y.year} ({y.count})
              </option>
            ))}
          </Select>
        </div>

        <div className="publications-page__status">
          <p className="publications-page__count" aria-live="polite" aria-atomic="true">
            {total === 0 ? (
              <>No publications{scope}</>
            ) : total > PAGE_SIZE ? (
              <>
                Showing{' '}
                <strong className="num">
                  {start + 1}–{end}
                </strong>{' '}
                of <strong className="num">{total}</strong> publications{scope}
              </>
            ) : (
              <>
                <strong className="num">{total}</strong> {total === 1 ? 'publication' : 'publications'}
                {scope}
              </>
            )}
          </p>
          {hasFilters && total > 0 ? (
            <Button variant="ghost" size="sm" arrow={false} icon={<Icon name="close" size={14} />} onClick={reset}>
              Clear filters
            </Button>
          ) : null}
        </div>

        <div className="publications-page__results" id="publication-results">
          {total === 0 ? (
            <EmptyState
              title={journalParam && journal && journal.count === 0 ? `No publications from ${journalLabel(journal.name)} are listed` : 'No publications match'}
              action={
                <Button variant="secondary" onClick={reset}>
                  Clear filters
                </Button>
              }
            >
              Try another word, journal or year, or clear the filters to see all {plural(publications.length, 'publication')}.
            </EmptyState>
          ) : (
            groups.map((group) => (
              <section key={group.year} className="publications-page__year" aria-labelledby={`pub-year-${group.year}`}>
                <Kicker as="h2" id={`pub-year-${group.year}`} className="publications-page__year-label">
                  <span className="num">{group.year}</span>
                </Kicker>
                <RowList density="compact">
                  {group.items.map((pub) => (
                    <PublicationRow key={pub.slug} pub={pub} />
                  ))}
                </RowList>
              </section>
            ))
          )}
        </div>

        <Pagination page={page} pageCount={pageCount} label="Publication pages" scrollTo="#publication-filters" />
      </div>
    </PageLayout>
  );
}
