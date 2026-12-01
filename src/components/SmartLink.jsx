import { Link, NavLink } from 'react-router';
import { asset, isExternal, isFilePath, isInternalPath, toInternal } from '../lib/url.js';

/**
 * One link component for data-driven hrefs.
 * - "/about", "/news/x?y=1"           -> client-side <Link>
 * - "https://baranzinilab.ucsf.edu/x" -> treated as internal "/x"
 * - "/files/x.pdf", "/images/x.jpg"   -> plain <a> with the deploy base applied
 * - "https://…"                        -> <a target="_blank" rel="noopener noreferrer">
 * - "mailto:", "tel:", "#hash"         -> plain <a>
 * Pass `to` or `href` (same thing). `nav` renders a NavLink (aria-current on match).
 */
export function SmartLink({ to, href, nav = false, end, children, newTab, ...rest }) {
  const target = toInternal(to ?? href ?? '');

  if (isInternalPath(target) && !isFilePath(target)) {
    const Comp = nav ? NavLink : Link;
    return (
      <Comp to={target} end={nav ? end : undefined} {...rest}>
        {children}
      </Comp>
    );
  }

  if (isExternal(target) || newTab) {
    return (
      <a href={target} target="_blank" rel="noopener noreferrer" {...rest}>
        {children}
      </a>
    );
  }

  return (
    <a href={isFilePath(target) ? asset(target) : target} {...rest}>
      {children}
    </a>
  );
}

export default SmartLink;
