/**
 * Normalizes apostrophes, dashes, diacritics, whitespace, and casing
 * for stable IDs and canonical lookup matching.
 */
export function normalizeLookupText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase()
    .replace(/[\u2018\u2019']/g, "'")
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\s+/g, " ");
}

/**
 * Produces a punctuation-folded search string so queries without colons,
 * periods, or hyphens (e.g. "SHIELD", "Spider Man", "Avengers Doomsday")
 * match dotted or hyphenated canon titles cleanly.
 */
export function normalizeSearchText(value: string): string {
  return normalizeLookupText(value)
    .replace(/\./g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Generates deterministic, URL-safe slug identifiers from media type + title.
 * Example: ("Film", "Avengers: Doomsday") -> "film-avengers-doomsday"
 */
export function generateEntryId(type: string, title: string): string {
  return `${type}-${title}`
    .toLowerCase()
    .replace(/[\u2018\u2019']/g, "")
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
