import { SmartLink } from './SmartLink.jsx';
import { Img } from './Img.jsx';
import { Portrait } from './Portrait.jsx';
import { isExternal } from '../lib/url.js';
import { slashBreaks } from '../lib/text.js';
import './RowList.css';

/**
 * Anything enumerable (publications, news, alumni, search results) is a list of ROWS
 * separated by hairlines, not a grid of cards.
 *
 * <RowList>
 *   <Row to={`/news/${n.slug}`} title={n.title} meta={n.date}
 *        thumb={{ src: n.image, alt: '' }} thumbSize="md">{n.summary}</Row>
 * </RowList>
 *
 * RowList props: as ('ul' | 'ol'), density ('default' | 'compact'), flush (no top hairline), label (aria-label), className.
 */
export function RowList({ as: Tag = 'ul', density = 'default', flush = false, label, className = '', children, ...rest }) {
  const cls = ['row-list', `row-list--${density}`, flush ? 'row-list--flush' : '', className].filter(Boolean).join(' ');
  return (
    <Tag className={cls} aria-label={label} {...rest}>
      {children}
    </Tag>
  );
}

/**
 * Row props:
 *   title       node (required)            the row's primary line
 *   to | href   link target for the title (internal, external or file); omit for a static row
 *   titleAs     'h3' (heading level for the title; 'p' or 'div' when the list has no outline)
 *   eyebrow     node: small uppercase label above the title (e.g. journal, category)
 *   meta        node: one quiet line under the title (date · author · journal)
 *   children    description / extra content (prose-sized, muted)
 *   thumb       { src, alt, ratio?, fit?, position? } image at the left; or { name, src, position? } with
 *               thumbShape="circle" for people. position is the object-position of the crop
 *               (e.g. people[].photoPosition, 'center 20%'); circles default to 'center 25%'.
 *   thumbSize   'sm' (64) | 'md' (128) | 'lg' (200)
 *   thumbShape  'rect' (default) | 'square' | 'circle' (renders a Portrait with initials fallback)
 *   aside       node at the right (a year, a chip, a button); wraps under the body on phones
 *   asideInline true keeps the aside at the right on phones too (for a small trailing icon, arrow or
 *               year). Keep such an aside narrow: it never wraps.
 *   stretched   true (default when linked): the whole row is clickable. Links inside meta/children/aside
 *               still work on their own.
 *   id, className, as ('li')
 * A string title wraps after slashes ("Immunology/Microbiology") instead of mid-word.
 */
export function Row({
  as: Tag = 'li',
  title,
  to,
  href,
  titleAs: TitleTag = 'h3',
  eyebrow,
  meta,
  children,
  thumb,
  thumbSize = 'md',
  thumbShape = 'rect',
  aside,
  asideInline = false,
  stretched = true,
  id,
  className = '',
}) {
  const target = to ?? href;
  const external = target ? isExternal(target) : false;
  const hasThumb = Boolean(thumb && (thumb.src || thumbShape === 'circle'));
  const cls = [
    'row',
    hasThumb ? `row--thumb-${thumbSize}` : '',
    target && stretched ? 'row--stretched' : '',
    target ? 'row--linked' : '',
    aside && asideInline ? 'row--aside-inline' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  let thumbNode = null;
  if (hasThumb) {
    if (thumbShape === 'circle') {
      thumbNode = (
        <Portrait
          src={thumb.src}
          name={thumb.name || (typeof title === 'string' ? title : '')}
          alt=""
          shape="circle"
          position={thumb.position || undefined}
        />
      );
    } else {
      thumbNode = (
        <Img
          src={thumb.src}
          alt={thumb.alt ?? ''}
          ratio={thumb.ratio ?? (thumbShape === 'square' ? '1/1' : '4/3')}
          fit={thumb.fit ?? 'cover'}
          position={thumb.position || undefined}
          rounded="element"
        />
      );
    }
  }

  return (
    <Tag className={cls} id={id}>
      {thumbNode ? <div className="row__thumb">{thumbNode}</div> : null}
      <div className="row__body">
        {eyebrow ? <p className="row__eyebrow">{eyebrow}</p> : null}
        <TitleTag className="row__title">
          {target ? (
            <SmartLink to={target} className="row__link">
              {slashBreaks(title)}
              {external ? <span className="sr-only"> (opens in a new tab)</span> : null}
            </SmartLink>
          ) : (
            slashBreaks(title)
          )}
        </TitleTag>
        {meta ? <div className="row__meta">{meta}</div> : null}
        {children ? <div className="row__desc">{children}</div> : null}
      </div>
      {aside ? <div className="row__aside">{aside}</div> : null}
    </Tag>
  );
}

export default RowList;
