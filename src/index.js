/**
 * NearbyJS — find the single best nearby point of interest from a coordinate
 * and a natural-language query, powered by OpenStreetMap + Overpass.
 *
 * Primary API:
 *   const poi = await findNearest({ latitude, longitude }, { query: "coffee" });
 */
export { findNearest, clearCache } from "./findNearest.js";

// Extension points (custom providers, knowledge bases, languages).
export { POIProvider, ProviderError } from "./providers/POIProvider.js";
export { OverpassProvider } from "./providers/OverpassProvider.js";
export { KnowledgeBase } from "./query/KnowledgeBase.js";
export { SynonymDictionary } from "./query/SynonymDictionary.js";
export { LanguageDetector } from "./query/LanguageDetector.js";
export { ResultRanker, DEFAULT_WEIGHTS } from "./ranking/ResultRanker.js";
export { Cache } from "./cache/Cache.js";

// Building blocks and data, exposed for customization and tooling.
export { buildOverpassQuery } from "./overpass/QueryBuilder.js";
export { haversineDistance, isValidLocation } from "./geo/DistanceCalculator.js";
export { normalizeQuery } from "./query/QueryNormalizer.js";
export {
  DEFAULT_CONFIG,
  DEFAULT_OVERPASS_ENDPOINTS,
  createConfiguration,
} from "./config/Configuration.js";
export { default as knowledgeBaseData } from "./data/knowledgeBase.js";
export { languagePacks } from "./data/languages/index.js";
