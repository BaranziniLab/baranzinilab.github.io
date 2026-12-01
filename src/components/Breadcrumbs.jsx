import { Link } from 'react-router';
import './Breadcrumbs.css';

/**
 * Home › Section › Page. The last item is the current page (not a link).
 * <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Research', to: '/research' }, { label: 'Genetics' }]} />
 * PageLayout builds these automatically; pass `breadcrumbs` to PageLayout only to override.
 */
export function Breadcrumbs({ items = [], className = '' }) {
  if (!items.length) return null;
  return (
    <nav className={`breadcrumbs${className ? ` ${className}` : ''}`} aria-label="Breadcrumb">
      <ol className="breadcrumbs__list">
        {items.map((item, i) => {
          const last = i === items.length - 1;
          return (
            <li key={`${item.label}-${i}`} className="breadcrumbs__item">
              {last || !item.to ? (
                <span className="breadcrumbs__current" aria-current={last ? 'page' : undefined}>
                  {item.label}
                </span>
              ) : (
                <Link className="breadcrumbs__link" to={item.to}>
                  {item.label}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export default Breadcrumbs;
