/**
 * Small in-memory TTL cache with FIFO eviction.
 *
 * Overpass responses for a given (query, radius, location) are immutable for
 * practical purposes over short time spans, so a simple time-based cache
 * removes most duplicate HTTP traffic — e.g. re-running the same search from
 * a React component that re-renders.
 */
export class Cache {
  #store = new Map();
  #maxEntries;

  /**
   * @param {{maxEntries?: number}} [options]
   */
  constructor({ maxEntries = 100 } = {}) {
    this.#maxEntries = Math.max(1, maxEntries);
  }

  /**
   * @param {string} key
   * @returns {unknown | undefined} the cached value, or undefined if absent/expired
   */
  get(key) {
    const entry = this.#store.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt <= Date.now()) {
      this.#store.delete(key);
      return undefined;
    }
    return entry.value;
  }

  /**
   * Store a value. A non-positive ttl disables caching for the entry.
   *
   * @param {string} key
   * @param {unknown} value
   * @param {number} ttl lifetime in milliseconds
   */
  set(key, value, ttl) {
    if (!Number.isFinite(ttl) || ttl <= 0) return;
    if (this.#store.has(key)) {
      this.#store.delete(key);
    } else if (this.#store.size >= this.#maxEntries) {
      const oldestKey = this.#store.keys().next().value;
      this.#store.delete(oldestKey);
    }
    this.#store.set(key, { value, expiresAt: Date.now() + ttl });
  }

  /** @param {string} key */
  delete(key) {
    return this.#store.delete(key);
  }

  clear() {
    this.#store.clear();
  }

  /** Number of non-expired entries. */
  get size() {
    const now = Date.now();
    let count = 0;
    for (const [key, entry] of this.#store) {
      if (entry.expiresAt <= now) this.#store.delete(key);
      else count += 1;
    }
    return count;
  }
}
