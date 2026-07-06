import { escapeRegExp } from "../utils/text.js";

/**
 * Overpass QL generation.
 *
 * One search plan + one radius = one HTTP request: all tag filters and brand
 * patterns are combined into a single union query, minimizing round trips.
 *
 * `nwr` matches nodes, ways and relations in one clause; `out center` adds a
 * representative coordinate for ways/relations so every element is mappable.
 */

/**
 * Build an Overpass QL query for a search plan around a point.
 *
 * @param {object} request
 * @param {number} request.latitude
 * @param {number} request.longitude
 * @param {number} request.radius meters
 * @param {{tagFilters: object[], brands: string[], freeText: boolean, query: string}} request.plan
 * @param {number} [request.limit] maximum elements returned
 * @param {number} [request.serverTimeout] Overpass server-side timeout, seconds
 * @returns {string | null} the query, or null if the plan has nothing to search for
 */
export function buildOverpassQuery({
  latitude,
  longitude,
  radius,
  plan,
  limit = 25,
  serverTimeout = 25,
}) {
  const around = `(around:${Math.round(radius)},${latitude.toFixed(7)},${longitude.toFixed(7)})`;
  const clauses = [];

  // Structured OSM tags — preferred: precise and fast to evaluate.
  for (const filter of plan.tagFilters ?? []) {
    const selector = Object.entries(filter)
      .map(([key, value]) => `["${qlEscape(key)}"="${qlEscape(value)}"]`)
      .join("");
    if (selector) clauses.push(`nwr${selector}${around};`);
  }

  // Brand searches: exact (anchored) match on brand/operator, loose match on
  // name since OSM names usually embed the brand ("K-Market Hovinsaari").
  const brands = plan.brands ?? [];
  if (brands.length > 0) {
    const alternatives = brands.map(escapeRegExp).join("|");
    const exact = `^(${alternatives})$`;
    const loose = `(${alternatives})`;
    clauses.push(`nwr["brand"~"${qlEscape(exact)}",i]${around};`);
    clauses.push(`nwr["operator"~"${qlEscape(exact)}",i]${around};`);
    clauses.push(`nwr["name"~"${qlEscape(loose)}",i]${around};`);
  }

  // Unknown concept: free-text fallback over name and brand. Tokens may be
  // joined by a space or hyphen in OSM ("r kioski" matches "R-kioski").
  if (plan.freeText && plan.query) {
    const pattern = plan.query.split(" ").map(escapeRegExp).join("[- ]?");
    clauses.push(`nwr["name"~"${qlEscape(pattern)}",i]${around};`);
    clauses.push(`nwr["brand"~"${qlEscape(pattern)}",i]${around};`);
  }

  if (clauses.length === 0) return null;

  return `[out:json][timeout:${Math.max(1, Math.round(serverTimeout))}];(${clauses.join("")});out center tags ${Math.max(1, limit)};`;
}

/** Escape a value for use inside an Overpass QL double-quoted string. */
function qlEscape(value) {
  return String(value).replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}
