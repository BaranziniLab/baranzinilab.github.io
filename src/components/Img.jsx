import { useState } from 'react';
import { asset } from '../lib/url.js';
import './Img.css';

/**
 * A lazy image in a fixed aspect-ratio box, so the page never shifts while it loads.
 * If the file is missing or fails to load, the whole figure is removed (no broken icon).
 *
 * <Img src="/images/home/lab.jpg" alt="The lab at Mission Bay" ratio="16/9" />
 * <Img src={p.image} alt="" width={900} height={677} caption="SPOKE connects …" />
 * <Img src={logo} alt="UCSF" ratio="3/2" fit="contain" rounded={false} />
 *
 * Props: src (root-relative paths get the deploy base), alt (required: "" for decorative),
 * ratio ('16/9', '4/3', 1, …) or width + height (intrinsic size -> ratio), ratioSm (ratio below 640px,
 * e.g. a 21/8 hero that becomes 4/3 on phones),
 * fit ('cover' | 'contain'), position (object-position), rounded (true = 12px | 'surface' 16px |
 * 'element' 8px | false), caption, credit, eager (above the fold: no lazy load, high priority),
 * frame (true: show --fill behind letterboxed/transparent images), className, imgClassName, sizes.
 */
export function Img({
  src,
  alt = '',
  ratio,
  ratioSm,
  width,
  height,
  fit = 'cover',
  position,
  rounded = true,
  caption,
  credit,
  eager = false,
  frame = true,
  className = '',
  imgClassName = '',
  sizes,
  style,
  onError,
  ...rest
}) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) return null;

  const ar = ratio ?? (width && height ? `${width} / ${height}` : undefined);
  const css = (r) => (r == null ? undefined : String(r).replace('/', ' / '));
  const radius =
    rounded === false ? 'none' : rounded === 'surface' ? 'surface' : rounded === 'element' ? 'element' : 'container';

  const box = (
    <div
      className={['img', `img--r-${radius}`, ar ? 'img--ratio' : '', ar && ratioSm ? 'img--ratio-sm' : '', frame ? 'img--frame' : '', className]
        .filter(Boolean)
        .join(' ')}
      style={{ '--img-ratio': css(ar), '--img-ratio-sm': css(ratioSm), ...style }}
    >
      <img
        className={['img__el', `img__el--${fit}`, imgClassName].filter(Boolean).join(' ')}
        src={asset(src)}
        alt={alt}
        width={width}
        height={height}
        sizes={sizes}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        fetchPriority={eager ? 'high' : undefined}
        style={position ? { objectPosition: position } : undefined}
        onError={(e) => {
          setFailed(true);
          onError?.(e);
        }}
        {...rest}
      />
    </div>
  );

  if (!caption && !credit) return box;
  return (
    <figure className="img-figure">
      {box}
      <figcaption className="img-figure__caption">
        {caption}
        {credit ? <span className="img-figure__credit">{credit}</span> : null}
      </figcaption>
    </figure>
  );
}

export default Img;
