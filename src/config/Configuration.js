/**
 * Central configuration: defaults, validation and the progressive search
 * radius sequence. Every tunable of the library lives here so behaviour can
 * be changed per call without code modifications.
 */

export const DEFAULT_OVERPASS_ENDPOINTS = Object.freeze([
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
]);

export const DEFAULT_CONFIG = Object.freeze({
  /** "auto" or an ISO 639-1 language code ("en", "fi", "sv", "de", ...). */
  language: "auto",
  /** Maximum search distance in meters. */
  maxDistance: 250_000,
  /** Number of results requested by the caller. The public API always
   *  returns a single best result; this only widens the internal
   *  candidate pool. */
  maxResults: 1,
  /** First search radius in meters. */
  initialRadius: 250,
  /** Growth factor between successive radii. */
  radiusMultiplier: 2,
  /** Per-request timeout in milliseconds (enforced with AbortController). */
  timeout: 10_000,
  /** Number of retries after a failed request (with exponential backoff). */
  retries: 2,
  /** Base backoff delay in milliseconds; doubles per retry. */
  retryDelay: 500,
  /** Cache lifetime for Overpass responses, in milliseconds. */
  cacheTtl: 300_000,
  /** Stop expanding the radius once the best candidate scores at least this. */
  confidenceThreshold: 0.65,
  /** Discard results scoring below this; return null instead. */
  minimumConfidence: 0.1,
  /** Maximum number of raw candidates requested per Overpass query. */
  candidateLimit: 25,
  /** Overpass API endpoints, rotated between retries. */
  endpoints: DEFAULT_OVERPASS_ENDPOINTS,
});

const isPositiveNumber = (value) => Number.isFinite(value) && value > 0;
const isNonNegativeNumber = (value) => Number.isFinite(value) && value >= 0;
const isRatio = (value) => Number.isFinite(value) && value >= 0 && value <= 1;

const VALIDATORS = {
  language: (value) => typeof value === "string" && value.length > 0,
  maxDistance: isPositiveNumber,
  maxResults: (value) => Number.isInteger(value) && value > 0,
  initialRadius: isPositiveNumber,
  radiusMultiplier: (value) => Number.isFinite(value) && value > 1,
  timeout: isPositiveNumber,
  retries: (value) => Number.isInteger(value) && value >= 0,
  retryDelay: isNonNegativeNumber,
  cacheTtl: isNonNegativeNumber,
  confidenceThreshold: isRatio,
  minimumConfidence: isRatio,
  candidateLimit: (value) => Number.isInteger(value) && value > 0,
  endpoints: (value) =>
    Array.isArray(value) && value.length > 0 && value.every((endpoint) => typeof endpoint === "string"),
};

/**
 * Merge user options over the defaults. Unknown options and options with
 * invalid types are silently ignored, as required by the spec.
 *
 * @param {object} [options]
 * @returns {object} a complete, validated configuration
 */
export function createConfiguration(options = {}) {
  const config = { ...DEFAULT_CONFIG };
  if (options === null || typeof options !== "object") return config;
  for (const [key, isValid] of Object.entries(VALIDATORS)) {
    if (key in options && isValid(options[key])) {
      config[key] = options[key];
    }
  }
  return config;
}

/**
 * Progressive radii: initialRadius, then × radiusMultiplier each step,
 * capped at (and always ending exactly on) maxDistance.
 *
 * @param {{initialRadius: number, radiusMultiplier: number, maxDistance: number}} config
 * @yields {number} radius in meters
 */
export function* radiusSequence({ initialRadius, radiusMultiplier, maxDistance }) {
  let radius = Math.min(initialRadius, maxDistance);
  for (;;) {
    yield radius;
    if (radius >= maxDistance) return;
    radius = Math.min(radius * radiusMultiplier, maxDistance);
  }
}
