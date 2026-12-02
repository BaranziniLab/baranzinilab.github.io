import './Field.css';

/**
 * A visible label over a form control (Select, SearchField, an input), for filter bars.
 *
 * <Field label="Journal" htmlFor="pub-journal"><Select id="pub-journal" …>…</Select></Field>
 * <Field label="Title or author" htmlFor="pub-q">
 *   <SearchField id="pub-q" mode="filter" size="md" label={false} value={q} onChange={setQ} />
 * </Field>
 *
 * Props: label (node), htmlFor (the control's id: renders a real <label>; without it the label is a
 * plain caption, so give the control its own accessible name), hint (one quiet line under the
 * control), as ('div'), className, children.
 * <Select label="…"> wraps itself in a Field, so you only need Field for other controls.
 */
export function Field({ label, htmlFor, hint, as: Tag = 'div', className = '', children }) {
  return (
    <Tag className={`field${className ? ` ${className}` : ''}`}>
      {label ? (
        htmlFor ? (
          <label className="field__label" htmlFor={htmlFor}>
            {label}
          </label>
        ) : (
          <span className="field__label">{label}</span>
        )
      ) : null}
      {children}
      {hint ? <p className="field__hint">{hint}</p> : null}
    </Tag>
  );
}

export default Field;
