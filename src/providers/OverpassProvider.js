import { POIProvider, ProviderError } from "./POIProvider.js";
import { buildOverpassQuery } from "../overpass/QueryBuilder.js";
import { haversineDistance } from "../geo/DistanceCalculator.js";
import { DEFAULT_OVERPASS_ENDPOINTS } from "../config/Configuration.js";

/**
 * POI provider backed by the public Overpass API.
 *
 * Reliability features:
 *   - per-request timeout via AbortController
 *   - retries with exponential backoff
 *   - endpoint rotation between attempts (mirror failover)
 *   - response caching with configurable TTL
 *   - defensive parsing of the Overpass JSON payload
 */
export class OverpassProvider extends POIProvider {
  /**
   * @param {object} [options]
   * @param {string[]} [options.endpoints] Overpass interpreter URLs
   * @param {number} [options.timeout] client-side timeout per attempt, ms
   * @param {number} [options.retries] retry count after the first attempt
   * @param {number} [options.retryDelay] base backoff delay, ms (doubles per retry)
   * @param {number} [options.serverTimeout] Overpass server-side timeout, seconds
   * @param {import("../cache/Cache.js").Cache | null} [options.cache]
   * @param {number} [options.cacheTtl] cache lifetime, ms
   * @param {typeof fetch} [options.fetchImpl] injectable fetch (used in tests)
   */
  constructor({
    endpoints = DEFAULT_OVERPASS_ENDPOINTS,
    timeout = 10_000,
    retries = 2,
    retryDelay = 500,
    serverTimeout = 25,
    cache = null,
    cacheTtl = 300_000,
    fetchImpl = globalThis.fetch?.bind(globalThis),
  } = {}) {
    super();
    this.endpoints = [...endpoints];
    this.timeout = timeout;
    this.retries = retries;
    this.retryDelay = retryDelay;
    this.serverTimeout = serverTimeout;
    this.cache = cache;
    this.cacheTtl = cacheTtl;
    this.fetchImpl = fetchImpl;
    if (typeof this.fetchImpl !== "function") {
      throw new ProviderError("No fetch implementation available", { retryable: false });
    }
  }

  /** @override */
  async search({ latitude, longitude, radius, plan, limit = 25, signal = null }) {
    const query = buildOverpassQuery({
      latitude,
      longitude,
      radius,
      plan,
      limit,
      serverTimeout: this.serverTimeout,
    });
    if (!query) return [];

    const cached = this.cache?.get(query);
    if (cached) return cached;

    const payload = await this.#requestWithRetry(query, signal);
    const candidates = parseElements(payload, { latitude, longitude });
    this.cache?.set(query, candidates, this.cacheTtl);
    return candidates;
  }

  async #requestWithRetry(query, signal) {
    let lastError = null;
    for (let attempt = 0; attempt <= this.retries; attempt += 1) {
      if (attempt > 0) {
        await backoffDelay(this.#retryDelayFor(attempt, lastError), signal);
      }
      throwIfAborted(signal);
      const endpoint = this.endpoints[attempt % this.endpoints.length];
      try {
        return await this.#requestOnce(endpoint, query, signal);
      } catch (error) {
        if (!(error instanceof ProviderError) || !error.retryable || signal?.aborted) {
          throw error;
        }
        lastError = error;
      }
    }
    throw lastError ?? new ProviderError("Overpass request failed");
  }

  /**
   * Exponential backoff, with rate limiting treated specially: a 429 means
   * the server's per-IP quota is exhausted, and hammering it again after
   * half a second only extends the block. Honor Retry-After when the server
   * sends it, otherwise wait 4× the normal backoff.
   */
  #retryDelayFor(attempt, lastError) {
    const base = this.retryDelay * 2 ** (attempt - 1);
    if (lastError?.status === 429) {
      return lastError.retryAfterMs ?? base * 4;
    }
    return base;
  }

  async #requestOnce(endpoint, query, signal) {
    const controller = new AbortController();
    const timer = setTimeout(
      () => controller.abort(new DOMException("Request timed out", "TimeoutError")),
      this.timeout,
    );
    const onOuterAbort = () => controller.abort(signal?.reason);
    signal?.addEventListener("abort", onOuterAbort, { once: true });

    try {
      let response;
      try {
        response = await this.fetchImpl(endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/x-www-form-urlencoded",
            Accept: "application/json",
            // Public Overpass mirrors reject anonymous default agents (406).
            // Browsers strip this forbidden header and send their own.
            "User-Agent": "NearbyJS/1.0 (+https://github.com/nearbyjs/nearbyjs)",
          },
          body: `data=${encodeURIComponent(query)}`,
          signal: controller.signal,
        });
      } catch (cause) {
        if (signal?.aborted) {
          throw new ProviderError("Search aborted by caller", { cause, retryable: false });
        }
        // Network failure or client-side timeout: worth retrying.
        throw new ProviderError(
          `Overpass request to ${endpoint} failed: ${cause?.message ?? cause}`,
          { cause, retryable: true },
        );
      }

      if (!response.ok) {
        const error = new ProviderError(`Overpass responded with status ${response.status}`, {
          status: response.status,
          retryable: response.status === 429 || response.status >= 500,
        });
        const retryAfter = Number(response.headers?.get?.("retry-after"));
        if (Number.isFinite(retryAfter) && retryAfter > 0) {
          error.retryAfterMs = retryAfter * 1000;
        }
        throw error;
      }

      let payload;
      try {
        payload = await response.json();
      } catch (cause) {
        throw new ProviderError("Malformed Overpass response body", { cause, retryable: true });
      }
      if (!payload || !Array.isArray(payload.elements)) {
        throw new ProviderError("Unexpected Overpass response shape", { retryable: true });
      }
      return payload;
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onOuterAbort);
    }
  }
}

/**
 * Convert Overpass elements into ranked-search candidates. Ways and
 * relations use their `center` coordinate; elements without a usable
 * coordinate are dropped, duplicates are deduplicated by OSM id.
 */
function parseElements(payload, origin) {
  const seen = new Set();
  const candidates = [];
  for (const element of payload.elements) {
    const latitude = element.lat ?? element.center?.lat;
    const longitude = element.lon ?? element.center?.lon;
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) continue;
    const id = `${element.type}/${element.id}`;
    if (seen.has(id)) continue;
    seen.add(id);
    candidates.push({
      id,
      latitude,
      longitude,
      tags: element.tags ?? {},
      distance: haversineDistance(origin, { latitude, longitude }),
    });
  }
  return candidates;
}

function throwIfAborted(signal) {
  if (signal?.aborted) {
    throw new ProviderError("Search aborted by caller", { retryable: false });
  }
}

function backoffDelay(milliseconds, signal) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      cleanup();
      resolve();
    }, milliseconds);
    const onAbort = () => {
      cleanup();
      reject(new ProviderError("Search aborted by caller", { retryable: false }));
    };
    const cleanup = () => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}
