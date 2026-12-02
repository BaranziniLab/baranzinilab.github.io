import { Fragment, useEffect, useId, useMemo, useRef, useState } from 'react';
import { SectionHeader, RowList, Row, SearchField, Button, EmptyState } from '../../components';
import publications from '../../data/publications.json';
import { fold } from '../../lib/text.js';
import { surnameKey } from './peopleUtils.js';

const INITIAL = 20;
const bySlug = new Map(publications.map((p) => [p.slug, p]));

/** "Bellucci G, Gu W, Rose PW, Baranzini SE" with this person's own entry set in semibold. */
function Authors({ text, surname }) {
  if (!text) return null;
  const parts = text.split(', ');
  return parts.map((part, i) => {
    const own = surname && fold(part).replace(/[^a-z ]/g, '').startsWith(`${surname} `);
    return (
      <Fragment key={i}>
        {i ? ', ' : ''}
        {own ? <strong className="person-page__pubs-self">{part}</strong> : part}
      </Fragment>
    );
  });
}

/**
 * The person's full publication list, in the original order. The first 20 show; a disclosure
 * button reveals the rest, and a filter searches all of them (title, journal, authors).
 * Journal and year come from the publication record when there is one (the profile's own
 * journal field is often blank on the old site).
 */
export default function PersonPublications({ person }) {
  const listId = useId();
  const resultsId = useId();
  const statusId = useId();
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState(false);
  const revealRef = useRef(false);
  const listRef = useRef(null);
  const surname = surnameKey(person.name);

  const items = useMemo(
    () =>
      (person.publicationList || []).map((item, index) => {
        const record = item.slug ? bySlug.get(item.slug) : null;
        const journal = record?.journal || item.journal || '';
        const year = record?.year || null;
        const to = record ? record.route : item.slug ? `/publications/${item.slug}` : item.href;
        const authors = item.authors || record?.authors || '';
        return {
          key: `${index}-${item.slug || item.href}`,
          title: item.title,
          to,
          journal,
          year,
          authors,
          haystack: fold(`${item.title} ${journal} ${authors} ${year || ''}`),
        };
      }),
    [person.publicationList],
  );

  const q = fold(query.trim());
  const matches = q ? items.filter((it) => it.haystack.includes(q)) : items;
  const filtering = q.length > 0;
  const collapsible = !filtering && items.length > INITIAL;
  const visible = filtering || expanded ? matches : matches.slice(0, INITIAL);

  // After "Show all", move focus to the first newly revealed publication.
  useEffect(() => {
    if (!revealRef.current) return;
    revealRef.current = false;
    const link = listRef.current?.querySelectorAll('.row__link')[INITIAL];
    link?.focus({ preventScroll: false });
  }, [expanded]);

  const toggle = () => {
    if (expanded) {
      setExpanded(false);
      // Collapsing from the bottom of a long list: bring the section back into view.
      requestAnimationFrame(() => document.getElementById('publications')?.scrollIntoView({ block: 'start' }));
    } else {
      revealRef.current = true;
      setExpanded(true);
    }
  };

  const total = items.length;
  const status = filtering
    ? `${matches.length} of ${total} ${total === 1 ? 'publication' : 'publications'} match`
    : `Showing ${visible.length} of ${total}`;

  return (
    <section className="person-page__pubs page-section" aria-labelledby="publications">
      <SectionHeader title="Publications" id="publications" variant="title" />

      {total > INITIAL ? (
        <div className="person-page__pubs-tools">
          <SearchField
            mode="filter"
            size="md"
            className="person-page__pubs-filter"
            label="Filter publications"
            placeholder="Filter by title, journal or author"
            value={query}
            onChange={setQuery}
            aria-controls={resultsId}
          />
          <p className="person-page__pubs-status num" id={statusId} aria-live="polite">
            {status}
          </p>
        </div>
      ) : null}

      {/* Without the filter bar the list sits right under the section rule: no second hairline. */}
      <div id={resultsId} ref={listRef}>
        {visible.length ? (
          <RowList
            id={listId}
            density="compact"
            flush={total <= INITIAL}
            className="person-page__pubs-list"
            aria-describedby={total > INITIAL ? statusId : undefined}
          >
            {visible.map((it) => (
              <Row
                key={it.key}
                title={it.title}
                to={it.to}
                meta={
                  it.journal || it.year ? (
                    <>
                      {it.journal ? <cite className="person-page__pubs-journal">{it.journal}</cite> : null}
                      {it.journal && it.year ? <span aria-hidden="true"> · </span> : null}
                      {it.year ? <span className="num">{it.year}</span> : null}
                    </>
                  ) : null
                }
              >
                {it.authors ? <Authors text={it.authors} surname={surname} /> : null}
              </Row>
            ))}
          </RowList>
        ) : (
          <EmptyState
            title={`No publications match “${query.trim()}”`}
            action={
              <Button variant="secondary" size="sm" onClick={() => setQuery('')}>
                Clear filter
              </Button>
            }
          >
            Try a word from the title, a journal or an author’s surname.
          </EmptyState>
        )}
      </div>

      {collapsible ? (
        <div className="person-page__pubs-more">
          <Button variant="secondary" onClick={toggle} aria-expanded={expanded} aria-controls={listId}>
            {expanded ? `Show the first ${INITIAL} only` : `Show all ${total} publications`}
          </Button>
        </div>
      ) : null}
    </section>
  );
}
