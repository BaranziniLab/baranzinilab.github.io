// Small helpers shared by the About Us pages (/about, /openings, /openings/:slug, /contact).

/** Breadcrumbs from the data ({ label, href }) in the shape PageLayout expects ({ label, to }). */
export function toCrumbs(items) {
  if (!Array.isArray(items) || !items.length) return undefined;
  return items.map((item) => (item.href ? { label: item.label, to: item.href } : { label: item.label }));
}

/** "https://weill.ucsf.edu/" -> "weill.ucsf.edu" (shown as a quiet hint under a link). */
export function hostOf(href) {
  try {
    return new URL(href).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

/** tel: href for a US number such as "(415) 502-6865". */
export function telHref(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return undefined;
  return `tel:+${digits.length === 10 ? `1${digits}` : digits}`;
}
