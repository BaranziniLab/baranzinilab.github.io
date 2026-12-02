import { useState } from 'react';
import { asset } from '../lib/url.js';
import './Img.css';

const CONTAINER_STEPS = [480, 560, 600, 640, 720];

/**
 * A lazy image in a fixed aspect-ratio box, so the page never shifts while it loads.
 * If the file is missing or fails to load, the whole figure is removed (no broken icon).
 *
 * <Img src="/images/home/lab.jpg" alt="The lab at Mission Bay" ratio="16/9" />
 * <Img src={p.image} alt="" width={900} height={677} caption="SPOKE connects …" />
 * <Img src={logo} alt="UCSF" ratio="3/2" fit="contain" rounded={false} />
 * <Img src="/images/news/logo.png" alt="ECTRIMS" natural />                  never enlarged
 * <Img src={fig.src} alt={fig.alt} width={900} height={626} blend />          white figure on the fill
 * <Img src={hero} alt="" ratio="16/9" ratioSm="4/3" ratioSmBy="container" />  ratioSm by column width
 *
 * Props: src (root-relative paths get the deploy base), alt (required: "" for decorative),
 * ratio ('16/9', '4/3', 1, …) or width + height (intrinsic size -> ratio), ratioSm (ratio for narrow
 * layouts, e.g. a 21/8 hero that becomes 4/3 on phones),
 * ratioSmBy ('viewport' = window ≤ 640px, the default | 'container' = the space the image sits in is
 * ≤ ratioSmAt px wide; ratioSmAt: 480 | 560 | 600 | 640 (default) | 720),
 * fit ('cover' | 'contain'), position (object-position), rounded (true = 12px | 'surface' 16px |
 * 'element' 8px | false; default true, false when natural), caption, credit, eager (above the fold: no
 * lazy load, high priority), frame (true: show --fill behind letterboxed/transparent images; default
 * true, false when natural),
 * natural (true: show the file at its own size, never upscaled: width auto, max-width 100%; ignores
 * ratio; pass width/height of the file so it reserves its space), maxHeight (natural only: cap, e.g. 520),
 * blend (true: mix-blend-mode multiply, so a white-background figure takes the colour of the plate
 * behind it: the frame's --fill, or a page's own fill plate when frame={false}),
 * className (on the image box), imgClassName, sizes.
 */
export function Img({
  src,
  alt = '',
  ratio,
  ratioSm,
  ratioSmBy = 'viewport',
  ratioSmAt = 640,
  width,
  height,
  fit = 'cover',
  position,
  rounded,
  caption,
  credit,
  eager = false,
  frame,
  natural = false,
  maxHeight,
  blend = false,
  className = '',
  imgClassName = '',
  sizes,
  style,
  onError,
  ...rest
}) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) return null;

  const showFrame = frame ?? !natural;
  const round = rounded ?? !natural;
  const ar = natural ? undefined : ratio ?? (width && height ? `${width} / ${height}` : undefined);
  const css = (r) => (r == null ? undefined : String(r).replace('/', ' / '));
  const radius =
    round === false ? 'none' : round === 'surface' ? 'surface' : round === 'element' ? 'element' : 'container';
  const smByContainer = Boolean(ar && ratioSm && ratioSmBy === 'container');
  const step = CONTAINER_STEPS.includes(Number(ratioSmAt)) ? Number(ratioSmAt) : 640;
  const cap = maxHeight == null ? undefined : typeof maxHeight === 'number' ? `${maxHeight}px` : maxHeight;

  const imgStyle = {
    ...(position ? { objectPosition: position } : null),
    // natural: reserve the file's own width (the height follows from width/height), never more than the column
    ...(natural && width ? { width: `${width}px` } : null),
    ...(natural && cap ? { maxHeight: cap } : null),
  };

  let box = (
    <div
      className={[
        'img',
        `img--r-${radius}`,
        ar ? 'img--ratio' : '',
        ar && ratioSm && !smByContainer ? 'img--ratio-sm' : '',
        smByContainer ? `img--ratio-cq img--ratio-cq-${step}` : '',
        natural ? 'img--natural' : '',
        blend ? 'img--blend' : '',
        showFrame ? 'img--frame' : '',
        className,
      ]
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
        style={Object.keys(imgStyle).length ? imgStyle : undefined}
        onError={(e) => {
          setFailed(true);
          onError?.(e);
        }}
        {...rest}
      />
    </div>
  );

  // A container query needs an ancestor to measure: this wrapper fills the space the image sits in.
  if (smByContainer) box = <div className="img-cq">{box}</div>;

  if (!caption && !credit) return box;
  return (
    <figure className={`img-figure${natural ? ' img-figure--natural' : ''}`}>
      {box}
      <figcaption className="img-figure__caption">
        {caption}
        {credit ? <span className="img-figure__credit">{credit}</span> : null}
      </figcaption>
    </figure>
  );
}

export default Img;
