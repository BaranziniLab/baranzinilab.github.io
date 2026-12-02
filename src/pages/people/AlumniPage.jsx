import { useId } from 'react';
import { useSearchParams, Link } from 'react-router';
import { PageLayout, Pagination, usePagination, SearchField, EmptyState, Button, Chip } from '../../components';
import alumni from '../../data/alumni.json';
import { fold } from '../../lib/text.js';
import { fieldValue } from './peopleUtils.js';
import './AlumniPage.css';

// Original: /alumni (two pages: 30 + 25). Wide list (a container query in the CSS): aligned,
// table-like rows under column heads (Name, Years, Position, Location). Narrow: stacked rows,
// name / position · institution / years · location. Cells are in reading order for the stacked
// layout; the wide grid places them in columns.
const PAGE_SIZE = 30;
const ROTATION_FIELD = 'iPQB Rotation Program Only';

const ROWS = alumni.map((a) => {
  const fields = a.fields || {};
  const institution = fields.Institution ? fieldValue(fields.Institution) : null;
  const rotation = a.rotation ?? fields[ROTATION_FIELD] ?? null;
  return {
    slug: a.slug,
    route: a.route || `/alumni/${a.slug}`,
    name: a.name,
    years: a.years || fields['Year/s in Baranzini Lab'] || null,
    position: a.position || fields['Current Position'] || null,
    // Some records repeat the institution as the position ("University of Genoa, Italy").
    institution: institution && institution !== a.position ? institution : null,
    location: a.location || fields['Current Location'] || null,
    rotation: rotation ? fieldValue(rotation) : null,
    haystack: fold([a.name, a.position, institution, a.location, a.years, rotation].filter(Boolean).join(' ')),
  };
});

function RotationChip({ value }) {
  return (
    <Chip size="sm" className="alumni-page__rotation">
      {value === 'Yes' ? 'iPQB rotation' : `iPQB rotation · ${value}`}
    </Chip>
  );
}

function AlumnusRow({ row }) {
  const hasPosition = row.position || row.institution;
  return (
    <li className="alumni-page__row">
      <div className="alumni-page__who">
        <h2 className="alumni-page__name">
          <Link to={row.route}>{row.name}</Link>
        </h2>
        {row.rotation ? <RotationChip value={row.rotation} /> : null}
      </div>
      <dl className="alumni-page__cells">
        <div className={`alumni-page__cell alumni-page__cell--position${hasPosition ? '' : ' is-empty'}`}>
          <dt className="sr-only">Current position</dt>
          <dd>
            {row.position ? <span className="alumni-page__position">{row.position}</span> : null}
            {row.institution ? <span className="alumni-page__institution">{row.institution}</span> : null}
            {!hasPosition ? <span className="alumni-page__none" aria-hidden="true">–</span> : null}
          </dd>
        </div>
        <div className="alumni-page__cell alumni-page__cell--years">
          <dt className="sr-only">Years in the lab</dt>
          <dd className="num">{row.years || <span className="alumni-page__none" aria-hidden="true">–</span>}</dd>
        </div>
        <div className={`alumni-page__cell alumni-page__cell--location${row.location ? '' : ' is-empty'}`}>
          <dt className="sr-only">Current location</dt>
          <dd>{row.location || <span className="alumni-page__none" aria-hidden="true">–</span>}</dd>
        </div>
      </dl>
    </li>
  );
}

export default function AlumniPage() {
  const resultsId = useId();
  const [params, setParams] = useSearchParams();
  const query = params.get('q') || '';
  const q = fold(query.trim());
  const filtered = q ? ROWS.filter((r) => r.haystack.includes(q)) : ROWS;
  const { page, pageCount, pageItems, start, end, total } = usePagination(filtered, PAGE_SIZE);

  const setQuery = (value) => {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value) next.set('q', value);
        else next.delete('q');
        next.delete('page');
        return next;
      },
      { replace: true, preventScrollReset: true },
    );
  };

  const status = q
    ? `${total} of ${ROWS.length} alumni match`
    : pageCount > 1
      ? `Showing ${start + 1}–${end} of ${total} alumni`
      : `${total} alumni`;

  return (
    // A single page of results ends on the list's own hairline, so the stacked sidebar (< 1024px)
    // drops its rule; above the pagination it keeps it.
    <PageLayout title="Alumni" docTitle={page > 1 ? `Alumni, page ${page}` : 'Alumni'} className="alumni-page" sidebarRule={pageCount > 1 || !pageItems.length ? 'auto' : false}>
      <div className="alumni-page__tools">
        <SearchField
          mode="filter"
          size="md"
          className="alumni-page__filter"
          label="Filter alumni"
          placeholder="Filter by name, position or place"
          value={query}
          onChange={setQuery}
          aria-controls={resultsId}
        />
        <p className="alumni-page__status num" aria-live="polite">
          {status}
        </p>
      </div>

      <div id={resultsId} className="alumni-page__results">
        {pageItems.length ? (
          <div className="alumni-page__table">
            <div className="alumni-page__head" aria-hidden="true">
              <div className="alumni-page__who">Name</div>
              <div className="alumni-page__cells">
                <div className="alumni-page__cell">Years in lab</div>
                <div className="alumni-page__cell">Current position</div>
                <div className="alumni-page__cell">Location</div>
              </div>
            </div>
            <ul className="alumni-page__list" aria-label={pageCount > 1 ? `Alumni, page ${page} of ${pageCount}` : 'Alumni'}>
              {pageItems.map((row) => (
                <AlumnusRow key={row.slug} row={row} />
              ))}
            </ul>
          </div>
        ) : (
          <EmptyState
            title={`No alumni match “${query.trim()}”`}
            action={
              <Button variant="secondary" size="sm" onClick={() => setQuery('')}>
                Clear filter
              </Button>
            }
          >
            Try part of a name, a position, an institution or a city.
          </EmptyState>
        )}
      </div>

      <Pagination page={page} pageCount={pageCount} label="Alumni pages" />
    </PageLayout>
  );
}
