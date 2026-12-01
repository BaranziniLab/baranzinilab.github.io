/** "sergio-baranzini-phd" -> "Sergio Baranzini Phd". For placeholders and fallbacks only. */
export function titleFromSlug(slug = '') {
  return String(slug)
    .split('-')
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}
