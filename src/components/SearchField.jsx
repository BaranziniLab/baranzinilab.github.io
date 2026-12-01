import { useEffect, useId, useState } from 'react';
import { useNavigate } from 'react-router';
import { Icon } from './Icon.jsx';
import './SearchField.css';

/**
 * Site search box. Submitting navigates to /search?q=… (or calls onSearch if given).
 *
 * <SearchField />                                         compact (header)
 * <SearchField size="lg" defaultValue={q} autoFocus />    the search page
 * <SearchField value={q} onChange={setQ} onSearch={run} /> controlled
 *
 * Props: size ('sm' 36px | 'lg' 48px), label ('Search this site'; visually hidden), placeholder,
 * defaultValue, value + onChange (controlled), onSearch(q), autoFocus, id, className.
 * Rests on --fill (or the --control-ground of the surface it sits on); no outline.
 */
export function SearchField({
  size = 'sm',
  label = 'Search this site',
  placeholder = 'Search…',
  defaultValue = '',
  value,
  onChange,
  onSearch,
  autoFocus = false,
  id,
  className = '',
}) {
  const navigate = useNavigate();
  const autoId = useId();
  const inputId = id || `search-${autoId.replace(/:/g, '')}`;
  const controlled = value !== undefined;
  const [inner, setInner] = useState(defaultValue);
  const current = controlled ? value : inner;

  useEffect(() => {
    if (!controlled) setInner(defaultValue);
  }, [defaultValue, controlled]);

  const submit = (e) => {
    e.preventDefault();
    const q = String(current || '').trim();
    if (onSearch) onSearch(q);
    else navigate(q ? `/search?q=${encodeURIComponent(q)}` : '/search');
  };

  return (
    <form role="search" className={`search-field search-field--${size}${className ? ` ${className}` : ''}`} onSubmit={submit}>
      <label className="sr-only" htmlFor={inputId}>
        {label}
      </label>
      <div className="search-field__box">
        <input
          id={inputId}
          className="search-field__input"
          type="search"
          name="q"
          autoComplete="off"
          enterKeyHint="search"
          placeholder={placeholder}
          value={current}
          autoFocus={autoFocus}
          onChange={(e) => {
            if (!controlled) setInner(e.target.value);
            onChange?.(e.target.value);
          }}
        />
        <button className="search-field__submit" type="submit" aria-label="Submit search">
          <Icon name="search" size={size === 'lg' ? 20 : 18} />
        </button>
      </div>
    </form>
  );
}

export default SearchField;
