import { normalizeText, similarity } from "../utils/text.js";

/** Minimum bigram similarity for a fuzzy match ("coffe" -> "coffee"). */
const FUZZY_THRESHOLD = 0.84;

/**
 * Language-independent POI knowledge base.
 *
 * Maps canonical concept keys to OSM search semantics (tag filters and/or
 * brand lists). Resolution order for a query:
 *
 *   1. synonym-dictionary translation for the detected language
 *   2. direct concept-key lookup
 *   3. fuzzy match against concept keys and all dictionary terms
 *   4. fall back to a free-text (name/brand) search plan
 *
 * The knowledge base is versionable and extensible: construct it from any
 * data of the documented shape, or call addConcept() at runtime.
 */
export class KnowledgeBase {
  /** @type {Map<string, {key: string, label: string|null, tags: object[], brands: string[]}>} */
  #concepts = new Map();
  #version;

  /**
   * @param {{version?: string, concepts?: Record<string, object>}} [data]
   */
  constructor(data = {}) {
    this.#version = data.version ?? "0.0.0";
    for (const [key, definition] of Object.entries(data.concepts ?? {})) {
      this.addConcept(key, definition);
    }
  }

  get version() {
    return this.#version;
  }

  get size() {
    return this.#concepts.size;
  }

  /**
   * Add or replace a concept. The key is normalized, so "R-Kioski" and
   * "r kioski" address the same concept.
   *
   * @param {string} key
   * @param {{label?: string, tags?: object[], brands?: string[]}} definition
   */
  addConcept(key, { label = null, tags = [], brands = [] } = {}) {
    const normalizedKey = normalizeText(key);
    if (!normalizedKey) return;
    this.#concepts.set(normalizedKey, {
      key: normalizedKey,
      label,
      tags: [...tags],
      brands: [...brands],
    });
  }

  /**
   * @param {string} key
   * @returns {object | null} the concept, or null if unknown
   */
  get(key) {
    return this.#concepts.get(normalizeText(key)) ?? null;
  }

  /**
   * Resolve a user query into a search plan.
   *
   * @param {string} query
   * @param {{synonyms?: import("./SynonymDictionary.js").SynonymDictionary, language?: string}} [context]
   * @returns {{query: string, concept: string|null, label: string|null,
   *            tagFilters: object[], brands: string[], freeText: boolean}}
   */
  resolve(query, { synonyms = null, language = "en" } = {}) {
    const normalized = normalizeText(query);

    const canonical = synonyms?.translate(normalized, language) ?? null;
    const concept =
      (canonical ? this.#concepts.get(canonical) : null) ??
      this.#concepts.get(normalized) ??
      this.#fuzzyMatch(normalized, synonyms);

    if (concept) {
      return {
        query: normalized,
        concept: concept.key,
        label: concept.label,
        tagFilters: concept.tags,
        brands: concept.brands,
        freeText: false,
      };
    }

    // Unknown concept: fall back to a free-text name/brand search.
    return {
      query: normalized,
      concept: null,
      label: null,
      tagFilters: [],
      brands: [],
      freeText: true,
    };
  }

  #fuzzyMatch(query, synonyms) {
    if (!query) return null;
    let bestKey = null;
    let bestScore = 0;

    for (const key of this.#concepts.keys()) {
      const score = similarity(query, key);
      if (score > bestScore) {
        bestScore = score;
        bestKey = key;
      }
    }
    if (synonyms) {
      for (const { term, canonical } of synonyms.entries()) {
        const score = similarity(query, term);
        if (score > bestScore) {
          bestScore = score;
          bestKey = canonical;
        }
      }
    }

    return bestScore >= FUZZY_THRESHOLD ? this.#concepts.get(bestKey) ?? null : null;
  }
}
