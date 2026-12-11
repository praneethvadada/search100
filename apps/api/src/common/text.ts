/** "Lakeview Public School, Kukatpally" -> "lakeview-public-school-kukatpally" */
export function slugify(input: string): string {
  return input
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 150)
    .replace(/-+$/g, '');
}

/** "Schools" -> "schools", but "MBA colleges" and "JEE coaching" keep their capitals. */
export function lowerFirst(text: string): string {
  const first = text.split(' ')[0] ?? '';
  if (first.length > 1 && first === first.toUpperCase()) return text;
  return text.charAt(0).toLowerCase() + text.slice(1);
}

/** Lower-case, single-spaced text with punctuation removed, for matching search queries. */
export function normalizeQuery(input: string): string {
  return input
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}+.\s-]/gu, ' ')
    .replace(/(^|\s)[.-]+|[.-]+(?=\s|$)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120);
}

/**
 * Counts are shown rounded down, never exact: 6 stays 6, 22 → "20+", 222 → "200+",
 * 1,234 → "1,000+". A round number stays as it is (20 → "20").
 */
export function roundCount(count: number): string {
  const whole = Math.max(0, Math.trunc(count));
  if (whole < 10) return String(whole);
  const step = 10 ** (String(whole).length - 1);
  const floor = Math.floor(whole / step) * step;
  return floor === whole ? whole.toLocaleString('en-IN') : `${floor.toLocaleString('en-IN')}+`;
}

/** "20+ schools": the count rounded as in roundCount. */
export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return `${roundCount(count)} ${count === 1 ? singular : plural}`;
}
