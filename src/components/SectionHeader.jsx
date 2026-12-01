import { SmartLink } from './SmartLink.jsx';
import { Icon } from './Icon.jsx';
import './SectionHeader.css';

/**
 * A section heading line: a hairline with a 40px teal segment at its left, a small label,
 * and an optional "see all" link at the right.
 *
 * <SectionHeader title="Latest news" link={{ to: '/news', label: 'All news' }} />
 * <SectionHeader title="Publications" variant="title" description="Selected work since 1996." />
 *
 * Props: title (required), as ('h2'), id, variant ('label' small caps | 'title' 24px),
 * description, link ({ to|href, label }), className.
 */
export function SectionHeader({ title, as: Tag = 'h2', id, variant = 'label', description, link, className = '', children }) {
  return (
    <div className={`section-header section-header--${variant}${className ? ` ${className}` : ''}`}>
      <div className="section-header__line">
        <Tag className="section-header__title" id={id}>
          {title}
        </Tag>
        {link ? (
          <SmartLink to={link.to ?? link.href} className="section-header__link">
            {link.label || 'See all'}
            <Icon name="arrow-right" size={14} />
          </SmartLink>
        ) : null}
      </div>
      {description ? <p className="section-header__desc">{description}</p> : null}
      {children}
    </div>
  );
}

export default SectionHeader;
