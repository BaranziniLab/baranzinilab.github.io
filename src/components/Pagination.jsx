import { useMemo } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router';
import { Icon } from './Icon.jsx';
import './Pagination.css';

/**
 * usePagination(items, pageSize, { param = 'page' })
 *   -> { page, pageCount, pageItems, start, end, total }
 * Reads the 1-based page from the URL (?page=2), clamps it, and slices the items.
 */
export function usePagination(items, pageSize = 20, { param = 'page' } = {}) {
  const [params] = useSearchParams();
  const total = items?.length ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const raw = parseInt(params.get(param) || '1', 10);
  const page = Math.min(Math.max(Number.isFinite(raw) ? raw : 1, 1), pageCount);
  const start = (page - 1) * pageSize;
  const end = Math.min(start + pageSize, total);
  const pageItems = useMemo(() => (items || []).slice(start, end), [items, start, end]);
  return { page, pageCount, pageItems, start, end, total };
}

function pageList(page, count) {
  // 1 … 4 5 [6] 7 8 … 20 — at most 9 slots, so the bar never wraps on a phone.
  if (count <= 7) return Array.from({ length: count }, (_, i) => i + 1);
  const pages = new Set([1, count, page, page - 1, page + 1]);
  if (page <= 3) [2, 3, 4].forEach((p) => pages.add(p));
  if (page >= count - 2) [count - 1, count - 2, count - 3].forEach((p) => pages.add(p));
  const sorted = [...pages].filter((p) => p >= 1 && p <= count).sort((a, b) => a - b);
  const out = [];
  sorted.forEach((p, i) => {
    if (i && p - sorted[i - 1] > 1) out.push('gap-' + p);
    out.push(p);
  });
  return out;
}

/**
 * Accessible page links, synced to the URL (?page=n; other params are kept).
 * <Pagination page={page} pageCount={pageCount} />
 * Props: page, pageCount, param ('page'), label ('Pagination'), scrollTo (CSS selector scrolled
 * into view after a page change; default '#main'), className.
 */
export function Pagination({ page, pageCount, param = 'page', label = 'Pagination', scrollTo = '#main', className = '' }) {
  const location = useLocation();
  const [params] = useSearchParams();
  if (!pageCount || pageCount <= 1) return null;

  const hrefFor = (p) => {
    const next = new URLSearchParams(params);
    if (p <= 1) next.delete(param);
    else next.set(param, String(p));
    const qs = next.toString();
    return `${location.pathname}${qs ? `?${qs}` : ''}`;
  };

  const onNavigate = () => {
    const el = scrollTo ? document.querySelector(scrollTo) : null;
    requestAnimationFrame(() => {
      if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: 'start' });
      else if (!el) window.scrollTo(0, 0);
    });
  };

  const items = pageList(page, pageCount);

  return (
    <nav className={`pagination${className ? ` ${className}` : ''}`} aria-label={label}>
      <ul className="pagination__list">
        <li className="pagination__step">
          {page > 1 ? (
            <Link className="pagination__link pagination__link--step" to={hrefFor(page - 1)} onClick={onNavigate} rel="prev">
              <Icon name="chevron-left" size={16} />
              <span className="pagination__step-label">Previous</span>
            </Link>
          ) : (
            <span className="pagination__link pagination__link--step is-disabled" aria-hidden="true">
              <Icon name="chevron-left" size={16} />
              <span className="pagination__step-label">Previous</span>
            </span>
          )}
        </li>
        {items.map((p) =>
          typeof p === 'string' ? (
            <li key={p} className="pagination__gap" aria-hidden="true">
              …
            </li>
          ) : (
            <li key={p}>
              <Link
                className={`pagination__link num${p === page ? ' is-current' : ''}`}
                to={hrefFor(p)}
                onClick={onNavigate}
                aria-current={p === page ? 'page' : undefined}
                aria-label={`Page ${p}`}
              >
                {p}
              </Link>
            </li>
          ),
        )}
        <li className="pagination__step">
          {page < pageCount ? (
            <Link className="pagination__link pagination__link--step" to={hrefFor(page + 1)} onClick={onNavigate} rel="next">
              <span className="pagination__step-label">Next</span>
              <Icon name="chevron-right" size={16} />
            </Link>
          ) : (
            <span className="pagination__link pagination__link--step is-disabled" aria-hidden="true">
              <span className="pagination__step-label">Next</span>
              <Icon name="chevron-right" size={16} />
            </span>
          )}
        </li>
      </ul>
    </nav>
  );
}

export default Pagination;
