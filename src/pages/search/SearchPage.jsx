import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { useSearchParams } from 'react-router';
import {
  PageLayout,
  SearchField,
  SectionHeader,
  RowList,
  Row,
  Chip,
  ChipRow,
  Button,
  EmptyState,
} from '../../components';
import { site } from '../../lib/site.js';
import { GROUPS, highlightParts, search, snippet } from './searchIndex.js';
import './SearchPage.css';

const PER_GROUP = 8;

// The long hint needs ~345px at the field's 17px size; on phones (the 640px row breakpoint) the
// input has 190–330px, so it would be cut mid-word. Below that width a short hint is used.
const NARROW = '(max-width: 640px)';
const PLACEHOLDER = 'Search people, research, news, publications…';
const PLACEHOLDER_SHORT = 'Search the site';

function subscribeNarrow(onChange) {
  const mq = window.matchMedia?.(NARROW);
  if (!mq) return () => {};
  mq.addEventListener('change', onChange);
  return () => mq.removeEventListener('change', onChange);
}
const isNarrow = () => Boolean(window.matchMedia?.(NARROW).matches);

function Highlight({ text, query }) {
  return highlightParts(text, query).map((p, i) => (p.hit ? <mark key={i}>{p.text}</mark> : <span key={i}>{p.text}</span>));
}

export default function SearchPage() {
  const [params, setParams] = useSearchParams();
  const urlQuery = params.get('q') || '';
  const type = params.get('type') || '';
  const [query, setQuery] = useState(urlQuery);
  const [expanded, setExpanded] = useState({});
  const timer = useRef(0);
  const narrow = useSyncExternalStore(subscribeNarrow, isNarrow, () => false);

  // Keep the field in step with Back/Forward and with header searches.
  useEffect(() => setQuery(urlQuery), [urlQuery]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const writeUrl = (q, nextType = type) => {
    const next = new URLSearchParams();
    if (q.trim()) next.set('q', q.trim());
    if (nextType) next.set('type', nextType);
    setParams(next, { replace: true, preventScrollReset: true });
  };

  const onChange = (q) => {
    setQuery(q);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => writeUrl(q), 250);
  };

  const results = useMemo(() => search(urlQuery), [urlQuery]);
  const groups = useMemo(
    () => GROUPS.map((g) => ({ ...g, items: results.filter((r) => r.type === g.type) })).filter((g) => g.items.length),
    [results],
  );
  const visibleGroups = type ? groups.filter((g) => g.type === type) : groups;
  const total = results.length;

  return (
    <PageLayout title="Search" sidebar={false} className="search-page" docTitle={urlQuery ? `Search: ${urlQuery}` : 'Search'}>
      <div className="search-page__field">
        <SearchField
          size="lg"
          value={query}
          onChange={onChange}
          onSearch={(q) => {
            window.clearTimeout(timer.current);
            writeUrl(q);
          }}
          label="Search the Baranzini Lab site"
          placeholder={narrow ? PLACEHOLDER_SHORT : PLACEHOLDER}
          autoFocus={!urlQuery}
        />
      </div>

      <p className="search-page__summary" role="status" aria-live="polite">
        {urlQuery
          ? total
            ? `${total} result${total === 1 ? '' : 's'} for “${urlQuery}”`
            : `No results for “${urlQuery}”`
          : 'Type a name, a topic or a journal.'}
      </p>

      {groups.length > 1 ? (
        <ChipRow className="search-page__filters" label="Filter results">
          <Chip onClick={() => writeUrl(urlQuery, '')} active={!type} count={total}>
            All
          </Chip>
          {groups.map((g) => (
            <Chip key={g.type} onClick={() => writeUrl(urlQuery, g.type === type ? '' : g.type)} active={type === g.type} count={g.items.length}>
              {g.label}
            </Chip>
          ))}
        </ChipRow>
      ) : null}

      {!urlQuery ? (
        <div className="search-page__browse">
          <SectionHeader title="Browse the site" />
          <ChipRow>
            {site.nav.map((item) => (
              <Chip key={item.href} to={item.href}>
                {item.label}
              </Chip>
            ))}
            <Chip to="/publications">Publications</Chip>
            <Chip to="/alumni">Alumni</Chip>
          </ChipRow>
        </div>
      ) : null}

      {urlQuery && !total ? (
        <EmptyState
          title="Nothing matched"
          action={
            <>
              <Button to="/people" variant="secondary">
                Lab team
              </Button>
              <Button to="/publications" variant="secondary">
                Publications
              </Button>
            </>
          }
        >
          Try a shorter word, a last name, or check the spelling.
        </EmptyState>
      ) : null}

      {visibleGroups.map((g) => {
        const showAll = expanded[g.type] || type === g.type;
        const items = showAll ? g.items : g.items.slice(0, PER_GROUP);
        return (
          <section key={g.type} className="search-page__group" aria-labelledby={`results-${g.type}`}>
            <SectionHeader id={`results-${g.type}`} title={`${g.label} (${g.items.length})`} />
            <RowList density="compact" flush>
              {items.map((rec) => (
                <Row
                  key={`${rec.type}-${rec.route}`}
                  to={rec.route}
                  title={<Highlight text={rec.title} query={urlQuery} />}
                  meta={rec.meta || undefined}
                  thumb={
                    rec.type === 'people' || rec.type === 'alumni'
                      ? { src: rec.image, name: rec.title, position: rec.imagePosition || undefined }
                      : undefined
                  }
                  thumbShape="circle"
                  thumbSize="sm"
                >
                  {rec.text && rec.text.length > 40 ? <Highlight text={snippet(rec, urlQuery)} query={urlQuery} /> : null}
                </Row>
              ))}
            </RowList>
            {!showAll && g.items.length > PER_GROUP ? (
              <Button
                variant="secondary"
                size="sm"
                className="search-page__more"
                onClick={() => setExpanded((e) => ({ ...e, [g.type]: true }))}
              >
                Show all {g.items.length} {g.label.toLowerCase()}
              </Button>
            ) : null}
          </section>
        );
      })}
    </PageLayout>
  );
}
