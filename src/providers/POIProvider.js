/**
 * Provider abstraction. All provider-specific logic (HTTP, query dialects,
 * response parsing) lives behind this interface, so new providers can be
 * added without touching the search pipeline.
 */
export class POIProvider {
  /**
   * Search for POI candidates around a point.
   *
   * @param {object} request
   * @param {number} request.latitude
   * @param {number} request.longitude
   * @param {number} request.radius search radius in meters
   * @param {object} request.plan resolved search plan (tag filters, brands, free text)
   * @param {number} [request.limit] maximum candidates to return
   * @param {AbortSignal} [request.signal] caller-provided cancellation signal
   * @returns {Promise<Array<{id: string, latitude: number, longitude: number,
   *   tags: Record<string, string>, distance: number}>>}
   */
  async search(request) { // eslint-disable-line no-unused-vars
    throw new Error("POIProvider.search() must be implemented by a subclass");
  }
}

/**
 * Error raised by providers. `retryable` tells the retry loop whether another
 * attempt could succeed (timeouts, 5xx, rate limiting) or not (bad request,
 * caller-initiated abort).
 */
export class ProviderError extends Error {
  /**
   * @param {string} message
   * @param {{cause?: unknown, retryable?: boolean, status?: number}} [options]
   */
  constructor(message, { cause, retryable = true, status } = {}) {
    super(message, { cause });
    this.name = "ProviderError";
    this.retryable = retryable;
    this.status = status;
  }
}
