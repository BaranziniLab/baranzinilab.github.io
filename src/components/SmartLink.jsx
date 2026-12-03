import { Link, NavLink } from 'react-router';
import { asset, isExternal, isFilePath, isInternalPath, isSiblingSite, siblingHref, toInternal } from '../lib/url.js';

/**
 * One link component for data-driven hrefs.
 * - "/about", "/news/x?y=1"            -> client-side <Link>
 * - "https://baranzinilab.ucsf.edu/x"  -> treated as internal "/x"
 * - "/files/x.pdf", "/images/x.jpg"    -> plain <a> with the deploy base applied
 * - "/pkoi/", "/tkoi/", "/MedCP/", …   -> the org's other Pages sites on our host (isSiblingSite):
 *                                         <a target="_blank">, never a router <Link> (that would show the
 *                                         not-found page); /pkoi/ gets the deploy base (it is in dist/)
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
      <a href={isSiblingSite(target) ? siblingHref(target) : target} target="_blank" rel="noopener noreferrer" {...rest}>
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
