import { useState } from 'react';
import { asset } from '../lib/url.js';
import { initials } from '../lib/text.js';
import './Portrait.css';

/**
 * A person's photo in a fixed aspect-ratio box (lazy). Without a photo, or if it fails,
 * the person's initials sit on a light blue wash.
 *
 * <Portrait src={p.photo} name={p.name} />                     square, rounded 12px, fills its column
 * <Portrait src={p.photo} name={p.name} ratio="4/5" />          taller crop for a team grid
 * <Portrait name="Sara Smith" shape="circle" size={56} />       circle avatar for rows
 *
 * Props: src, name (used for alt text and initials), alt (override; "" if the name is printed beside it
 * and you want to avoid repetition), ratio ('1/1'), shape ('rounded' | 'circle'), size (px width; omit to fill),
 * position (object-position, default 'center 25%' to keep faces in frame), eager, className.
 */
export function Portrait({
  src,
  name = '',
  alt,
  ratio = '1/1',
  shape = 'rounded',
  size,
  position = 'center 25%',
  eager = false,
  className = '',
}) {
  const [failed, setFailed] = useState(false);
  const showImage = src && !failed;
  const cls = ['portrait', `portrait--${shape}`, className].filter(Boolean).join(' ');
  const style = {
    aspectRatio: shape === 'circle' ? '1 / 1' : String(ratio).replace('/', ' / '),
    width: size ? `${size}px` : undefined,
  };

  return (
    <div className={cls} style={style}>
      {showImage ? (
        <img
          className="portrait__img"
          src={asset(src)}
          alt={alt ?? name}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          style={{ objectPosition: position }}
          onError={() => setFailed(true)}
        />
      ) : (
        <span className="portrait__initials" role={alt === '' ? undefined : 'img'} aria-label={alt === '' ? undefined : alt || name || undefined} aria-hidden={alt === '' ? true : undefined}>
          <span aria-hidden="true">{initials(name)}</span>
        </span>
      )}
    </div>
  );
}

export default Portrait;
