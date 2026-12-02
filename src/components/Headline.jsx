import './Headline.css';

/**
 * The one two-tone headline of a page hero: first line navy, second line muted.
 * <Headline first="Exploring the genetics" second="of complex diseases." />
 * <Headline size="title" first={a} second={b} measure={24} />     caps the line length at 24ch
 * Props: as ('h1'), size ('display' | 'title'), first, second, measure (max width: a number = ch,
 * or any CSS length such as '640px'; default none), className, id.
 * Use one per page, in the hero. Inner pages get theirs from PageLayout (title + titleMuted).
 */
export function Headline({ as: Tag = 'h1', size = 'display', first, second, measure, className = '', id, children }) {
  const maxWidth = measure == null || measure === false ? undefined : typeof measure === 'number' ? `${measure}ch` : measure;
  return (
    <Tag
      className={`headline headline--${size}${className ? ` ${className}` : ''}`}
      id={id}
      style={maxWidth ? { maxWidth } : undefined}
    >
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
