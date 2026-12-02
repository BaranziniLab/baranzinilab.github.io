import { SmartLink } from './SmartLink.jsx';
import './Card.css';

/**
 * A standalone object on a quiet fill (no outline, no shadow). Use for a single thing
 * that stands alone (a feature, a contact block, a callout); lists of many things are rows.
 *
 * <Card><h3>Visit us</h3><p>…</p></Card>
 * <Card to="/research/genetics" interactive>…</Card>   whole card is a link, hovers to --fill-strong
 *
 * Props: as ('div'), to | href (makes the card a link), tone ('fill' | 'wash-blue' | 'wash-teal' | 'paper'),
 * padding ('sm' 16 | 'md' 24 | 'lg' 32), className.
 * A card never sits inside a card. Controls inside a card rest on --paper.
 * Bare <h2>/<h3>/<p> children get card typography (17px title, 14px muted text); elements with a
 * class (a Kicker, a page's own element) and nested components keep their own styles.
 */
export function Card({ as: Tag = 'div', to, href, tone = 'fill', padding = 'md', className = '', children, ...rest }) {
  const target = to ?? href;
  const cls = ['card', `card--${tone}`, `card--pad-${padding}`, target ? 'card--link' : '', className]
    .filter(Boolean)
    .join(' ');
  if (target) {
    return (
      <SmartLink to={target} className={cls} {...rest}>
        {children}
      </SmartLink>
    );
  }
  return (
    <Tag className={cls} {...rest}>
      {children}
    </Tag>
  );
}

export default Card;
