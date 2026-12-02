import { Link } from 'react-router';
import { slashBreaks } from '../lib/text.js';
import './Breadcrumbs.css';

/**
 * Home › Section › Page. The last item is the current page (not a link).
 * <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Research', to: '/research' }, { label: 'Genetics' }]} />
 * PageLayout builds these automatically; pass `breadcrumbs` to PageLayout only to override.
 *
 * Props: items ([{ label, to }]), label (the nav's accessible name, 'Breadcrumb'), className.
 * Separators lead each crumb and the one at the start of a wrapped line is clipped away, so no line
 * ends or starts with a stranded "/" (separators are hidden from screen readers). Labels wrap after
 * slashes ("Immunology/Microbiology"). Below 640px the current crumb is one line with an ellipsis
 * (its full text is in the title attribute and stays in the accessible name).
 */
export function Breadcrumbs({ items = [], label = 'Breadcrumb', className = '' }) {
  if (!items.length) return null;
  return (
    <nav className={`breadcrumbs${className ? ` ${className}` : ''}`} aria-label={label}>
      <ol className="breadcrumbs__list">
        {items.map((item, i) => {
          const last = i === items.length - 1;
          const text = typeof item.label === 'string' ? item.label : undefined;
          return (
            <li key={`${text ?? 'crumb'}-${i}`} className="breadcrumbs__item">
              {last || !item.to ? (
                <span className="breadcrumbs__current" aria-current={last ? 'page' : undefined} title={last ? text : undefined}>
                  {slashBreaks(item.label)}
                </span>
              ) : (
                <Link className="breadcrumbs__link" to={item.to}>
                  {slashBreaks(item.label)}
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
