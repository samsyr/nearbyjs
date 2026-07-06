import { normalizeText } from "../utils/text.js";

/**
 * Multilingual synonym dictionary.
 *
 * Holds one term map per language, each mapping a normalized localized term
 * ("apteekki", "geldautomat") to a canonical knowledge-base concept key
 * ("pharmacy", "atm"). Languages are pure data — see src/data/languages/.
 */
export class SynonymDictionary {
  /** @type {Map<string, Map<string, string>>} language code -> (term -> canonical) */
  #languages = new Map();

  /**
   * @param {Array<{code: string, terms: Record<string, string>}>} [languagePacks]
   */
  constructor(languagePacks = []) {
    for (const pack of languagePacks) this.addLanguage(pack);
  }

  /**
   * Register (or extend) a language. Terms and canonical keys are normalized
   * on load, so packs can be written naturally ("juna-asema", "R-kioski").
   *
   * @param {{code: string, terms?: Record<string, string>}} pack
   */
  addLanguage({ code, terms = {} }) {
    const languageCode = normalizeLanguageCode(code);
    if (!languageCode) return;
    const map = this.#languages.get(languageCode) ?? new Map();
    for (const [term, canonical] of Object.entries(terms)) {
      const normalizedTerm = normalizeText(term);
      const normalizedCanonical = normalizeText(canonical);
      if (normalizedTerm && normalizedCanonical) {
        map.set(normalizedTerm, normalizedCanonical);
      }
    }
    this.#languages.set(languageCode, map);
  }

  /** @returns {string[]} registered language codes */
  get codes() {
    return [...this.#languages.keys()];
  }

  /** @param {string} code */
  has(code) {
    return this.#languages.has(normalizeLanguageCode(code));
  }

  /**
   * @param {string} code
   * @returns {Map<string, string>} term map for a language (empty if unknown)
   */
  termsFor(code) {
    return this.#languages.get(normalizeLanguageCode(code)) ?? new Map();
  }

  /**
   * Translate a query to a canonical concept key. Looks in the preferred
   * language first, then English, then all remaining languages, so a Finnish
   * user typing an English word still gets a match.
   *
   * @param {string} query normalized query
   * @param {string} [language] preferred language code
   * @returns {string | null} canonical concept key, or null if unknown
   */
  translate(query, language = "en") {
    const normalized = normalizeText(query);
    if (!normalized) return null;
    const preferred = normalizeLanguageCode(language);
    const order = [
      preferred,
      "en",
      ...this.codes.filter((code) => code !== preferred && code !== "en"),
    ];
    for (const code of order) {
      const canonical = this.#languages.get(code)?.get(normalized);
      if (canonical) return canonical;
    }
    return null;
  }

  /**
   * Iterate every (term, canonical, language) triple. Used for fuzzy matching.
   */
  *entries() {
    for (const [language, terms] of this.#languages) {
      for (const [term, canonical] of terms) {
        yield { term, canonical, language };
      }
    }
  }
}

function normalizeLanguageCode(code) {
  if (typeof code !== "string") return "";
  return code.trim().slice(0, 2).toLowerCase();
}
