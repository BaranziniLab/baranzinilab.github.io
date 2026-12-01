import './Headline.css';

/**
 * The one two-tone headline of a page hero: first line navy, second line muted.
 * <Headline first="Exploring the genetics" second="of complex diseases." />
 * Props: as ('h1'), size ('display' | 'title'), first, second, className, id.
 * Use one per page, in the hero. Inner pages get theirs from PageLayout (title + titleMuted).
 */
export function Headline({ as: Tag = 'h1', size = 'display', first, second, className = '', id, children }) {
  return (
    <Tag className={`headline headline--${size}${className ? ` ${className}` : ''}`} id={id}>
      {first ?? children}
      {second ? (
        <>
          {' '}
          <span className="headline__soft">{second}</span>
        </>
      ) : null}
    </Tag>
  );
}

export default Headline;
