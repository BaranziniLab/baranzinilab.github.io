import { SmartLink } from './SmartLink.jsx';
import './Chip.css';

/**
 * A small filled pill: a tag, a filter, or a link in a chip row.
 * <Chip>Genetics</Chip>                             static label
 * <Chip to="/publications?journal=cell">Cell</Chip>  link
 * <Chip onClick={…} active>2024</Chip>               toggle (aria-pressed)
 * Props: to | href, onClick, active (selected/current: navy fill), size ('sm' 24 | 'md' 32), count, className.
 * Wrap several in <ChipRow> (flex, wraps, never overflows).
 */
export function Chip({ to, href, onClick, active = false, size = 'md', count, className = '', children, ...rest }) {
  const cls = ['chip', `chip--${size}`, active ? 'is-active' : '', (to ?? href) || onClick ? 'chip--interactive' : '', className]
    .filter(Boolean)
    .join(' ');
  const inner = (
    <>
      <span className="chip__label">{children}</span>
      {count != null ? <span className="chip__count num">{count}</span> : null}
    </>
  );
  const target = to ?? href;
  if (target) {
    return (
      <SmartLink to={target} className={cls} aria-current={active ? 'page' : undefined} {...rest}>
        {inner}
      </SmartLink>
    );
  }
  if (onClick) {
    return (
      <button type="button" className={cls} onClick={onClick} aria-pressed={active} {...rest}>
        {inner}
      </button>
    );
  }
  return (
    <span className={cls} {...rest}>
      {inner}
    </span>
  );
}

/** A wrapping row of chips. Props: as ('div'), label (accessible name, renders role="group"), className. */
export function ChipRow({ as: Tag = 'div', label, className = '', children }) {
  return (
    <Tag className={`chip-row${className ? ` ${className}` : ''}`} role={label ? 'group' : undefined} aria-label={label}>
      {children}
    </Tag>
  );
}

export default Chip;
