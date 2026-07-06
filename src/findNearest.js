import { createConfiguration, radiusSequence } from "./config/Configuration.js";
import { isValidLocation } from "./geo/DistanceCalculator.js";
import { normalizeQuery } from "./query/QueryNormalizer.js";
import { LanguageDetector } from "./query/LanguageDetector.js";
import { SynonymDictionary } from "./query/SynonymDictionary.js";
import { KnowledgeBase } from "./query/KnowledgeBase.js";
import { ResultRanker } from "./ranking/ResultRanker.js";
import { POIProvider } from "./providers/POIProvider.js";
import { OverpassProvider } from "./providers/OverpassProvider.js";
import { Cache } from "./cache/Cache.js";
import knowledgeBaseData from "./data/knowledgeBase.js";
import { languagePacks } from "./data/languages/index.js";

// Shared default pipeline. All of these are stateless (or, for the cache,
// safely shared), so building them once keeps repeated calls cheap.
const synonyms = new SynonymDictionary(languagePacks);
const detector = new LanguageDetector(synonyms);
const defaultKnowledgeBase = new KnowledgeBase(knowledgeBaseData);
const ranker = new ResultRanker();
const sharedCache = new Cache({ maxEntries: 200 });

/**
 * Find the single best nearby point of interest.
 *
 * Never throws: every recoverable failure (network errors, timeouts,
 * malformed responses, invalid input, no matches) resolves to `null`.
 *
 * @param {{latitude: number, longitude: number}} location
 * @param {object} options
 * @param {string} options.query natural-language search query
 * @param {string} [options.language="auto"] "auto" or ISO language code
 * @param {number} [options.maxDistance=250000] max search distance, meters
 * @param {number} [options.maxResults=1] internal candidate pool size hint
 * @param {AbortSignal} [options.signal] cancel the search
 * @param {POIProvider} [options.provider] custom provider (advanced)
 * @param {KnowledgeBase} [options.knowledgeBase] custom knowledge base (advanced)
 * @param {typeof fetch} [options.fetch] custom fetch implementation (advanced)
 * @returns {Promise<{latitude: number, longitude: number, distance: number, description: string} | null>}
 */
export async function findNearest(location, options = {}) {
  try {
    return await search(location, options ?? {});
  } catch {
    // Contract: no uncaught exceptions — recoverable failures return null.
    return null;
  }
}

/** Drop all cached provider responses (mainly useful in tests). */
export function clearCache() {
  sharedCache.clear();
}

async function search(location, options) {
  if (!isValidLocation(location)) return null;
  const query = normalizeQuery(options.query);
  if (!query) return null;

  const config = createConfiguration(options);
  const language = detector.detect(query, config.language);
  const knowledgeBase =
    options.knowledgeBase instanceof KnowledgeBase ? options.knowledgeBase : defaultKnowledgeBase;
  const plan = knowledgeBase.resolve(query, { synonyms, language });
  const provider = options.provider instanceof POIProvider ? options.provider : createProvider(config, options);
  const signal = options.signal ?? null;
  const limit = Math.max(config.candidateLimit, config.maxResults);

  let best = null;
  for (const radius of radiusSequence(config)) {
    if (signal?.aborted) break;

    let candidates;
    try {
      candidates = await provider.search({
        latitude: location.latitude,
        longitude: location.longitude,
        radius,
        plan,
        limit,
        signal,
      });
    } catch {
      // The provider already retried with backoff; a persistent failure at
      // this radius will not heal at a larger one. Fall back to the best
      // candidate found so far.
      break;
    }

    const inRange = candidates.filter((candidate) => candidate.distance <= config.maxDistance);
    if (inRange.length > 0) {
      const [top] = ranker.rank(inRange, plan, { radius });
      if (
        !best ||
        top.confidence > best.confidence ||
        (top.confidence === best.confidence && top.distance < best.distance)
      ) {
        best = top;
      }
      // Terminate immediately once a candidate is confident enough.
      if (best.confidence >= config.confidenceThreshold) break;
    }
  }

  if (!best || best.confidence < config.minimumConfidence) return null;
  return formatResult(best, plan);
}

function createProvider(config, options) {
  return new OverpassProvider({
    endpoints: config.endpoints,
    timeout: config.timeout,
    retries: config.retries,
    retryDelay: config.retryDelay,
    cache: sharedCache,
    cacheTtl: config.cacheTtl,
    ...(typeof options.fetch === "function" ? { fetchImpl: options.fetch } : {}),
  });
}

function formatResult(candidate, plan) {
  return {
    latitude: candidate.latitude,
    longitude: candidate.longitude,
    distance: Math.round(candidate.distance),
    description: buildDescription(candidate, plan),
  };
}

function buildDescription(candidate, plan) {
  const tags = candidate.tags;
  const name = tags.name || tags.brand || tags.operator || plan.label || "Unnamed place";
  const street = tags["addr:street"];
  if (!street) return name;
  const houseNumber = tags["addr:housenumber"];
  return `${name}, ${street}${houseNumber ? ` ${houseNumber}` : ""}`;
}
