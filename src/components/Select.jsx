import { useId } from 'react';
import { Icon } from './Icon.jsx';
import { Field } from './Field.jsx';
import './Select.css';

/**
 * A native <select> in the site's field style: rests on --fill (or the surface's --control-ground)
 * with a 1px --line-control edge (3:1), steps to --fill-strong on hover, turns paper with a blue edge on focus, chevron at the right.
 * 40px tall like a button, so it lines up with <SearchField size="md"> and <Button> in a filter bar.
 *
 * <Select label="Journal" value={journal} onChange={setJournal}>
 *   <option value="">All journals</option>
 *   {journals.map((j) => <option key={j.slug} value={j.slug}>{j.name}</option>)}
 * </Select>
 *
 * Props: label (visible label above, via <Field>; omit it and pass aria-label, or wrap in your own
 * Field), value + onChange(value, event) (onChange gets the VALUE first, like SearchField),
 * defaultValue, size ('md' 40px | 'sm' 32px), id (auto), hint, disabled, name, className (on the
 * outer element: the Field when there is a label); other props (aria-*, required …) go on the <select>.
 */
export function Select({
  label,
  hint,
  id,
  value,
  defaultValue,
  onChange,
  size = 'md',
  disabled = false,
  className = '',
  children,
  ...rest
}) {
  const autoId = useId();
  const selectId = id || `select-${autoId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const wrapped = Boolean(label || hint);
  const control = (
    <div className={['select', `select--${size}`, wrapped ? '' : className].filter(Boolean).join(' ')}>
      <select
        id={selectId}
        className="select__el"
        value={value}
        defaultValue={defaultValue}
        disabled={disabled}
        onChange={(e) => onChange?.(e.target.value, e)}
        {...rest}
      >
        {children}
      </select>
      <Icon name="chevron-down" size={size === 'sm' ? 14 : 16} className="select__icon" />
    </div>
  );
  if (!wrapped) return control;
  return (
    <Field label={label} htmlFor={label ? selectId : undefined} hint={hint} className={className}>
      {control}
    </Field>
  );
}

export default Select;
