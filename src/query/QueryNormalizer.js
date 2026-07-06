import { normalizeText } from "../utils/text.js";

const MAX_QUERY_LENGTH = 200;

/**
 * Normalize a user query for matching: validates the type, caps the length
 * and applies the shared text normalization ("R-Kioski!" -> "r kioski").
 *
 * @param {unknown} query
 * @returns {string} normalized query, or "" if the input is unusable
 */
export function normalizeQuery(query) {
  if (typeof query !== "string") return "";
  return normalizeText(query.slice(0, MAX_QUERY_LENGTH));
}
