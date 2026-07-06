/**
 * Text utilities shared across the library.
 *
 * All matching in NearbyJS happens on *normalized* text so that user input,
 * dictionary terms, knowledge-base keys and OSM tag values compare cleanly
 * regardless of case, punctuation or hyphenation.
 */

/**
 * Normalize free text for matching.
 *
 * - Unicode NFKC normalization
 * - lower-cases
 * - removes apostrophes ("McDonald's" -> "mcdonalds")
 * - converts hyphens and most punctuation to spaces ("R-kioski" -> "r kioski")
 * - collapses whitespace
 *
 * Diacritics are intentionally preserved: Finnish, Swedish and German
 * dictionary terms rely on them ("mäkkäri", "kafé", "bäckerei").
 *
 * @param {unknown} input
 * @returns {string}
 */
export function normalizeText(input) {
  if (typeof input !== "string") return "";
  return input
    .normalize("NFKC")
    .toLowerCase()
    .replace(/['’`´]/g, "")
    .replace(/[-_/\\.,!?()[\]{}&+:;"“”*#@]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Sørensen–Dice bigram similarity between two strings, in [0, 1].
 * Cheap, dependency-free and good enough for fuzzy dictionary lookups
 * and name ranking.
 *
 * @param {string} a
 * @param {string} b
 * @returns {number}
 */
export function similarity(a, b) {
  if (!a || !b) return 0;
  if (a === b) return 1;
  if (a.length < 2 || b.length < 2) return 0;
  const bigrams = new Map();
  for (let i = 0; i < a.length - 1; i += 1) {
    const bigram = a.slice(i, i + 2);
    bigrams.set(bigram, (bigrams.get(bigram) ?? 0) + 1);
  }
  let matches = 0;
  for (let i = 0; i < b.length - 1; i += 1) {
    const bigram = b.slice(i, i + 2);
    const count = bigrams.get(bigram) ?? 0;
    if (count > 0) {
      bigrams.set(bigram, count - 1);
      matches += 1;
    }
  }
  return (2 * matches) / (a.length + b.length - 2);
}

/**
 * Escape a string for literal use inside a regular expression.
 *
 * @param {string} value
 * @returns {string}
 */
export function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
