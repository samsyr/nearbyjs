/**
 * Language detection for search queries.
 *
 * Detection is dictionary-driven: the language whose term map best explains
 * the query wins. Ties are broken by the browser locale, then English.
 * When the query matches no dictionary at all, the browser locale is used
 * if supported, falling back to English.
 */
export class LanguageDetector {
  #dictionary;

  /**
   * @param {import("./SynonymDictionary.js").SynonymDictionary} dictionary
   */
  constructor(dictionary) {
    this.#dictionary = dictionary;
  }

  /**
   * @param {string} query normalized query
   * @param {string} [requested] "auto" or an ISO language code
   * @returns {string} resolved two-letter language code
   */
  detect(query, requested = "auto") {
    if (typeof requested === "string" && requested !== "auto" && requested.trim()) {
      return requested.trim().slice(0, 2).toLowerCase();
    }

    const scores = new Map();
    const tokens = typeof query === "string" ? query.split(" ") : [];
    for (const code of this.#dictionary.codes) {
      const terms = this.#dictionary.termsFor(code);
      let score = 0;
      if (terms.has(query)) score += 3;
      for (const token of tokens) {
        if (token.length > 1 && terms.has(token)) score += 1;
      }
      if (score > 0) scores.set(code, score);
    }

    if (scores.size > 0) {
      const maxScore = Math.max(...scores.values());
      const top = [...scores]
        .filter(([, score]) => score === maxScore)
        .map(([code]) => code);
      if (top.length === 1) return top[0];
      const system = systemLanguage();
      if (system && top.includes(system)) return system;
      if (top.includes("en")) return "en";
      return top[0];
    }

    const system = systemLanguage();
    return system && this.#dictionary.has(system) ? system : "en";
  }
}

function systemLanguage() {
  const language = globalThis.navigator?.language;
  return typeof language === "string" && language ? language.slice(0, 2).toLowerCase() : null;
}
