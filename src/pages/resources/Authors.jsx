import { Fragment } from 'react';
import './Authors.css';

/** Names up to this length never split between surname and initials ("Brilot / F"). */
const KEEP_WHOLE = 26;

/**
 * An author string ("Gommerman JL, Akassoglou K, Baranzini SE") with every short name kept on one
 * line; consortium names and other long entries wrap as usual.
 */
export function Authors({ text }) {
  if (!text) return null;
  const names = String(text).split(/,\s+/);
  return names.map((name, i) => (
    <Fragment key={`${name}-${i}`}>
      {name.length <= KEEP_WHOLE ? <span className="publication-author">{name}</span> : name}
      {i < names.length - 1 ? ', ' : null}
    </Fragment>
  ));
}

export default Authors;
