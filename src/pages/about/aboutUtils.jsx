// Small helpers shared by the About Us pages (/about, /openings, /openings/:slug, /contact).

/** Breadcrumbs from the data ({ label, href }) in the shape PageLayout expects ({ label, to }). */
export function toCrumbs(items) {
  if (!Array.isArray(items) || !items.length) return undefined;
  return items.map((item) => (item.href ? { label: item.label, to: item.href } : { label: item.label }));
}

/**
 * Let long slash-joined titles ("Immunology/Microbiology/Molecular Biology") wrap after each
 * slash instead of overflowing a phone screen. Returns the string unchanged when there is no slash.
 */
export function slashBreaks(text) {
  if (typeof text !== 'string' || !text.includes('/')) return text;
  return text.split('/').flatMap((part, i) => (i ? ['/', <wbr key={i} />, part] : [part]));
}

/** "https://weill.ucsf.edu/" -> "weill.ucsf.edu" (shown as a quiet hint under a link). */
export function hostOf(href) {
  try {
    return new URL(href).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

/** Decode the few HTML entities that appear in link labels and plain-text fragments. */
export function decodeEntities(text) {
  return String(text || '')
    .replace(/&(amp|lt|gt|quot|apos|nbsp);/g, (_, name) => ENTITIES[name])
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
}

/** Plain text of an inline HTML fragment (tags dropped, entities decoded, whitespace collapsed). */
export function textOf(html) {
  return decodeEntities(String(html || '').replace(/<[^>]+>/g, ''))
    .replace(/\s+/g, ' ')
    .trim();
}

/** tel: href for a US number such as "(415) 502-6865". */
export function telHref(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return undefined;
  return `tel:+${digits.length === 10 ? `1${digits}` : digits}`;
}

/**
 * A label whose trailing icon is glued to its last word, so the icon never wraps onto a line
 * by itself. Slashes in the label stay break points (see slashBreaks).
 * <TrailingIcon text="UCSF EPIC Study" icon={<Icon name="external" />} />
 */
export function TrailingIcon({ text, icon, className = 'about-trailing' }) {
  const label = String(text ?? '');
  const at = label.lastIndexOf(' ');
  const head = at > 0 ? label.slice(0, at + 1) : '';
  const tail = at > 0 ? label.slice(at + 1) : label;
  return (
    <>
      {slashBreaks(head)}
      <span className={className}>
        {slashBreaks(tail)}
        {icon}
      </span>
    </>
  );
}
