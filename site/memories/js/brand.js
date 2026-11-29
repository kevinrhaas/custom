// brand.js — the album's name line in the top bar. Pure, so tests can hold it.
/**
 * The small line under the album's name in the top bar: its people's first names
 * ("Kevin & Lee"), or nothing when that would only repeat the title. A name like
 * "The Polecat Family" is kept whole, never cut to "The".
 */
const ARTICLES = new Set(['the', 'a', 'an']);
/** "Kevin Haas" → "Kevin"; "The Polecat Family" stays whole. */
export function shortName(name = '') {
  const n = String(name || '').trim();
  const first = n.split(/\s+/)[0];
  return ARTICLES.has(first.toLowerCase()) ? n : first;
}

export function brandSubtitle(title = '', honorees = []) {
  const names = honorees.map((h) => String(h?.name || '').trim()).filter(Boolean).map(shortName);
  const line = names.join(' & ');
  const t = String(title || '').toLowerCase();
  if (!line || names.every((n) => t.includes(n.toLowerCase()))) return '';
  return line;
}
