import { useEffect, useId, useState } from 'react';
import { useNavigate } from 'react-router';
import { useMediaQuery } from '../lib/useMediaQuery.js';
import { Icon } from './Icon.jsx';
import './SearchField.css';

// The phone breakpoint (DESIGN.md: "≤ 640"), where placeholderSm replaces a long hint.
const SM_QUERY = '(max-width: 640px)';

/**
 * Site search box. Submitting navigates to /search?q=… (or calls onSearch if given).
 *
 * <SearchField />                                         compact (header)
 * <SearchField size="lg" defaultValue={q} autoFocus />    the search page
 * <SearchField value={q} onChange={setQ} onSearch={run} /> controlled
 * <SearchField mode="filter" size="md" label="Filter alumni" value={q} onChange={setQ} />   in-page list filter
 *
 * Props: mode ('search' | 'filter'), size ('sm' 38px | 'md' 40px | 'lg' 52px), label ('Search this
 * site'; visually hidden; pass false when a <Field htmlFor={id}> labels it), placeholder,
 * placeholderSm (a shorter hint used at ≤ 640px, where a long one would not fit), defaultValue,
 * value + onChange(value) (controlled), onSearch(q), autoFocus, id, className;
 * other props (aria-controls, aria-describedby, name …) go on the <input>.
 * A hint that still does not fit (enlarged text, zoom) ends in an ellipsis, never mid-word.
 *
 * mode="filter": no form, no submit button, never navigates. Typing calls onChange(value); Escape
 * clears the field (onChange('')); Enter calls onSearch(q) if given. The search icon is decoration.
 *
 * Rests on --fill (or the --control-ground of the surface it sits on) with a 1px --line-control edge
 * (3:1, so the field's boundary is visible); focus turns it paper with a blue edge.
 */
export function SearchField({
  mode = 'search',
  size = 'sm',
  label = 'Search this site',
  placeholder = 'Search…',
  placeholderSm,
  defaultValue = '',
  value,
  onChange,
  onSearch,
  autoFocus = false,
  id,
  className = '',
  ...rest
}) {
  const navigate = useNavigate();
  const autoId = useId();
  const inputId = id || `search-${autoId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const controlled = value !== undefined;
  const filter = mode === 'filter';
  const [inner, setInner] = useState(defaultValue);
  const current = controlled ? value : inner;
  const small = useMediaQuery(placeholderSm ? SM_QUERY : null);
  const hint = small && placeholderSm ? placeholderSm : placeholder;

  useEffect(() => {
    if (!controlled) setInner(defaultValue);
  }, [defaultValue, controlled]);

  const update = (next) => {
    if (!controlled) setInner(next);
    onChange?.(next);
  };

  const submit = (e) => {
    e.preventDefault();
    const q = String(current || '').trim();
    if (onSearch) onSearch(q);
    else navigate(q ? `/search?q=${encodeURIComponent(q)}` : '/search');
  };

  const onKeyDown = (e) => {
    rest.onKeyDown?.(e);
    if (!filter || e.defaultPrevented) return;
    if (e.key === 'Escape' && current) {
      e.preventDefault();
      e.stopPropagation();
      update('');
    } else if (e.key === 'Enter') {
      e.preventDefault();
      onSearch?.(String(current || '').trim());
    }
  };

  const cls = ['search-field', `search-field--${size}`, filter ? 'search-field--filter' : '', className].filter(Boolean).join(' ');
  const input = (
    <input
      id={inputId}
      className="search-field__input"
      type="search"
      name={filter ? undefined : 'q'}
      autoComplete="off"
      enterKeyHint={filter ? 'done' : 'search'}
      placeholder={hint}
      value={current}
      autoFocus={autoFocus}
      {...rest}
      onKeyDown={onKeyDown}
      onChange={(e) => update(e.target.value)}
    />
  );
  const labelNode =
    label === false || label == null ? null : (
      <label className="sr-only" htmlFor={inputId}>
        {label}
      </label>
    );

  if (filter) {
    return (
      <div className={cls}>
        {labelNode}
        <div className="search-field__box">
          <Icon name="search" size={size === 'lg' ? 20 : 16} className="search-field__icon" />
          {input}
        </div>
      </div>
    );
  }

  return (
    <form role="search" className={cls} onSubmit={submit}>
      {labelNode}
      <div className="search-field__box">
        {input}
        <button className="search-field__submit" type="submit" aria-label="Submit search">
          <Icon name="search" size={size === 'lg' ? 20 : 18} />
        </button>
      </div>
    </form>
  );
}

export default SearchField;
