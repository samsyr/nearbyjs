import { describe, expect, it, vi } from "vitest";
import { OverpassProvider } from "../../src/providers/OverpassProvider.js";
import { ProviderError } from "../../src/providers/POIProvider.js";
import { Cache } from "../../src/cache/Cache.js";
import { MockOverpassServer } from "../mocks/MockOverpassServer.js";
import { KOTKA_ELEMENTS, ORIGIN } from "../fixtures/kotkaDataset.js";

const COFFEE_PLAN = {
  query: "coffee",
  tagFilters: [{ amenity: "cafe" }],
  brands: [],
  freeText: false,
};

const request = (overrides = {}) => ({
  latitude: ORIGIN.latitude,
  longitude: ORIGIN.longitude,
  radius: 500,
  plan: COFFEE_PLAN,
  limit: 25,
  ...overrides,
});

const provider = (server, options = {}) =>
  new OverpassProvider({
    endpoints: ["https://mock.example/api"],
    retryDelay: 1,
    fetchImpl: server.fetch,
    ...options,
  });

describe("OverpassProvider", () => {
  it("parses nodes and way centers into candidates with distances", async () => {
    const server = new MockOverpassServer({ elements: KOTKA_ELEMENTS });
    const candidates = await provider(server).search(
      request({
        radius: 2000,
        plan: { query: "train station", tagFilters: [{ railway: "station" }], brands: [], freeText: false },
      }),
    );
    expect(candidates).toHaveLength(1);
    expect(candidates[0].tags.name).toBe("Kotkan rautatieasema");
    expect(candidates[0].latitude).toBeCloseTo(60.474, 5);
    expect(candidates[0].distance).toBeGreaterThan(1000);
    expect(candidates[0].distance).toBeLessThan(1600);
  });

  it("retries on 500 responses and succeeds", async () => {
    const server = new MockOverpassServer({ elements: KOTKA_ELEMENTS });
    server.failNextWith(500);
    const candidates = await provider(server, { retries: 2 }).search(request());
    expect(server.requestCount).toBe(2);
    expect(candidates.length).toBeGreaterThan(0);
  });

  it("retries on 429 rate limiting", async () => {
    const server = new MockOverpassServer({ elements: KOTKA_ELEMENTS });
    server.failNextWith(429);
    const candidates = await provider(server, { retries: 1 }).search(request());
    expect(server.requestCount).toBe(2);
    expect(candidates.length).toBeGreaterThan(0);
  });

  it("exposes the Retry-After header on rate-limit errors", async () => {
    const rateLimited = new OverpassProvider({
      endpoints: ["https://x.example"],
      retries: 0,
      retryDelay: 1,
      fetchImpl: async () => ({
        ok: false,
        status: 429,
        headers: { get: (name) => (name === "retry-after" ? "5" : null) },
        json: async () => ({}),
      }),
    });
    await expect(rateLimited.search(request())).rejects.toMatchObject({
      status: 429,
      retryable: true,
      retryAfterMs: 5000,
    });
  });

  it("does not retry client errors", async () => {
    const server = new MockOverpassServer({ elements: KOTKA_ELEMENTS });
    server.failNextWith(400, 5);
    await expect(provider(server, { retries: 3 }).search(request())).rejects.toThrow(ProviderError);
    expect(server.requestCount).toBe(1);
  });

  it("gives up after exhausting retries", async () => {
    const server = new MockOverpassServer({ elements: KOTKA_ELEMENTS });
    server.failNextWith(503, 10);
    await expect(provider(server, { retries: 2 }).search(request())).rejects.toThrow(
      /status 503/,
    );
    expect(server.requestCount).toBe(3);
  });

  it("retries malformed responses", async () => {
    const server = new MockOverpassServer({ elements: KOTKA_ELEMENTS });
    server.malformedNext(1);
    const candidates = await provider(server, { retries: 1 }).search(request());
    expect(server.requestCount).toBe(2);
    expect(candidates.length).toBeGreaterThan(0);
  });

  it("times out hanging requests via AbortController and retries", async () => {
    const server = new MockOverpassServer({ elements: KOTKA_ELEMENTS });
    server.timeoutNext(1);
    const candidates = await provider(server, { timeout: 40, retries: 1 }).search(request());
    expect(server.requestCount).toBe(2);
    expect(candidates.length).toBeGreaterThan(0);
  });

  it("fails cleanly when every attempt times out", async () => {
    const server = new MockOverpassServer({ elements: KOTKA_ELEMENTS });
    server.timeoutNext(10);
    await expect(
      provider(server, { timeout: 30, retries: 1 }).search(request()),
    ).rejects.toThrow(ProviderError);
  });

  it("rotates endpoints between attempts", async () => {
    const server = new MockOverpassServer({ elements: KOTKA_ELEMENTS });
    server.failNextWith(500);
    const rotating = new OverpassProvider({
      endpoints: ["https://a.example/api", "https://b.example/api"],
      retryDelay: 1,
      retries: 1,
      fetchImpl: server.fetch,
    });
    await rotating.search(request());
    expect(server.requests[0].url).toBe("https://a.example/api");
    expect(server.requests[1].url).toBe("https://b.example/api");
  });

  it("serves repeated queries from the cache", async () => {
    const server = new MockOverpassServer({ elements: KOTKA_ELEMENTS });
    const cached = provider(server, { cache: new Cache(), cacheTtl: 60_000 });
    const first = await cached.search(request());
    const second = await cached.search(request());
    expect(server.requestCount).toBe(1);
    expect(second).toEqual(first);
  });

  it("honors caller aborts without retrying", async () => {
    const server = new MockOverpassServer({ elements: KOTKA_ELEMENTS });
    server.timeoutNext(10);
    const controller = new AbortController();
    const pending = provider(server, { timeout: 5_000, retries: 3 }).search(
      request({ signal: controller.signal }),
    );
    controller.abort();
    await expect(pending).rejects.toThrow(/aborted/i);
    expect(server.requestCount).toBe(1);
  });

  it("wraps network failures as retryable provider errors", async () => {
    let calls = 0;
    const flaky = async () => {
      calls += 1;
      if (calls === 1) throw new TypeError("fetch failed");
      return { ok: true, status: 200, json: async () => ({ elements: [] }) };
    };
    const p = new OverpassProvider({
      endpoints: ["https://x.example"],
      retries: 1,
      retryDelay: 1,
      fetchImpl: flaky,
    });
    await expect(p.search(request())).resolves.toEqual([]);
    expect(calls).toBe(2);
  });

  it("rejects unexpected response shapes", async () => {
    const p = new OverpassProvider({
      endpoints: ["https://x.example"],
      retries: 0,
      retryDelay: 1,
      fetchImpl: async () => ({ ok: true, status: 200, json: async () => ({ nope: true }) }),
    });
    await expect(p.search(request())).rejects.toThrow(/response shape/);
  });

  it("throws when no fetch implementation exists", () => {
    expect(() => new OverpassProvider({ fetchImpl: null })).toThrow(ProviderError);
  });
});
