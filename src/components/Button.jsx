import { SmartLink } from './SmartLink.jsx';
import { Icon } from './Icon.jsx';
import { isExternal } from '../lib/url.js';
import './Button.css';

/**
 * One button, three looks.
 *   primary   — --cta solid, white text. One per view: the main action.
 *   secondary — rests on --fill (no outline), steps to --fill-strong on hover.
 *   ghost     — text in --blue with a trailing arrow; for "Learn more", "All news".
 * Sizes: 'md' (40px, default) and 'sm' (32px).
 *
 * <Button to="/openings">See openings</Button>                     (internal link)
 * <Button href="https://…" variant="secondary">bioRxiv</Button>      (external, new tab, ↗)
 * <Button variant="ghost" to="/research">Learn more</Button>        (→ arrow)
 * <Button onClick={fn} type="button" variant="secondary" size="sm">Reset</Button>
 *
 * Props: variant, size, to | href, icon (node, leading), arrow (bool; default true for ghost),
 * block (full width), type ('button'), disabled, className, ...rest.
 */
export function Button({
  variant = 'primary',
  size = 'md',
  to,
  href,
  icon,
  arrow,
  block = false,
  className = '',
  children,
  type = 'button',
  ...rest
}) {
  const target = to ?? href;
  const external = target ? isExternal(target) : false;
  const showArrow = arrow ?? variant === 'ghost';
  const cls = [
    'button',
    `button--${variant}`,
    `button--${size}`,
    block ? 'button--block' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  const content = (
    <>
      {icon ? <span className="button__icon">{icon}</span> : null}
      <span className="button__label">{children}</span>
      {showArrow ? (
        <Icon className="button__arrow" name={external ? 'external' : 'arrow-right'} size={16} />
      ) : external && variant !== 'primary' ? (
        <Icon className="button__ext" name="external" size={14} />
      ) : null}
      {external ? <span className="sr-only"> (opens in a new tab)</span> : null}
    </>
  );

  if (target) {
    return (
      <SmartLink to={target} className={cls} {...rest}>
        {content}
      </SmartLink>
    );
  }
  return (
    <button type={type} className={cls} {...rest}>
      {content}
    </button>
  );
}

export default Button;
