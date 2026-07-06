import { beforeEach, describe, expect, it } from "vitest";
import { clearCache, findNearest } from "../../src/index.js";
import { MockOverpassServer } from "../mocks/MockOverpassServer.js";
import { KOTKA_ELEMENTS, ORIGIN } from "../fixtures/kotkaDataset.js";

let server;

beforeEach(() => {
  clearCache();
  server = new MockOverpassServer({ elements: KOTKA_ELEMENTS });
});

const search = (query, options = {}) =>
  findNearest(ORIGIN, { query, fetch: server.fetch, retryDelay: 1, ...options });

describe("findNearest (integration)", () => {
  it("finds the nearest café with a single request", async () => {
    const result = await search("coffee");
    expect(result).not.toBeNull();
    expect(result.description).toBe("Café Vausti, Satamakatu");
    expect(result.distance).toBeGreaterThan(50);
    expect(result.distance).toBeLessThan(250);
    expect(result.latitude).toBeCloseTo(60.4673, 4);
    expect(result.longitude).toBeCloseTo(26.9458, 4);
    expect(server.requestCount).toBe(1);
  });

  it("returns the shape promised by the API", async () => {
    const result = await search("coffee");
    expect(Object.keys(result).sort()).toEqual(["description", "distance", "latitude", "longitude"]);
    expect(typeof result.distance).toBe("number");
    expect(typeof result.description).toBe("string");
  });

  it("prefers an exact brand match over a closer competitor", async () => {
    const result = await search("K grocery");
    // Lidl and S-market are closer, but the brand match wins.
    expect(result.description).toBe("K-Market Hovinsaari, Ruukinkatu");
    // Radii 250, 500, 1000 are searched before K-Market appears at 2000 m.
    expect(server.requestCount).toBe(4);
  });

  it("expands the radius progressively and stops on success", async () => {
    const result = await search("train station");
    expect(result.description).toBe("Kotkan rautatieasema");
    expect(server.requestCount).toBe(4); // 250, 500, 1000, 2000
  });

  it("understands Finnish with automatic language detection", async () => {
    const result = await search("apteekki");
    expect(result.description).toBe("Kotkan I apteekki, Keskuskatu 9");
    expect(result.distance).toBeGreaterThan(250);
    expect(result.distance).toBeLessThan(500);
  });

  it("understands Finnish slang for brands", async () => {
    const result = await search("mäkkäri");
    expect(result.description).toBe("McDonald's Kotka, Jumalniementie");
    expect(result.distance).toBeGreaterThan(5000);
  });

  it("resolves brand queries with punctuation", async () => {
    const result = await search("R-kioski");
    expect(result.description).toBe("R-kioski Kotkansaari");
    expect(server.requestCount).toBe(1);
  });

  it("respects an explicit language option", async () => {
    const result = await search("apteekki", { language: "fi" });
    expect(result.description).toContain("apteekki");
  });

  it("returns null when nothing matches", async () => {
    const result = await search("zzqqxx gibberish");
    expect(result).toBeNull();
  });

  it("returns null when the match lies beyond maxDistance", async () => {
    const result = await search("mäkkäri", { maxDistance: 3000 });
    expect(result).toBeNull();
  });

  it("shrinks the first radius to a small maxDistance", async () => {
    const result = await search("coffee", { maxDistance: 50 });
    expect(result).toBeNull();
    expect(server.requestCount).toBe(1);
  });

  it("returns null for invalid coordinates without any network traffic", async () => {
    expect(await findNearest({ latitude: 999, longitude: 0 }, { query: "coffee", fetch: server.fetch })).toBeNull();
    expect(await findNearest(null, { query: "coffee", fetch: server.fetch })).toBeNull();
    expect(server.requestCount).toBe(0);
  });

  it("returns null for invalid queries without any network traffic", async () => {
    expect(await search("")).toBeNull();
    expect(await search("   ")).toBeNull();
    expect(await findNearest(ORIGIN, { fetch: server.fetch })).toBeNull();
    expect(await findNearest(ORIGIN, { query: 42, fetch: server.fetch })).toBeNull();
    expect(server.requestCount).toBe(0);
  });

  it("ignores unsupported and invalid options", async () => {
    const result = await search("coffee", { flux: "capacitor", maxDistance: "lol", retries: "no" });
    expect(result.description).toBe("Café Vausti, Satamakatu");
  });

  it("recovers from a transient server error via retry", async () => {
    server.failNextWith(500);
    const result = await search("coffee");
    expect(result.description).toBe("Café Vausti, Satamakatu");
    expect(server.requestCount).toBe(2);
  });

  it("recovers from a hung request via timeout + retry", async () => {
    server.timeoutNext(1);
    const result = await search("coffee", { timeout: 40, retries: 1 });
    expect(result.description).toBe("Café Vausti, Satamakatu");
    expect(server.requestCount).toBe(2);
  });

  it("returns null when the provider stays down", async () => {
    server.failNextWith(500, 20);
    const result = await search("coffee", { retries: 1 });
    expect(result).toBeNull();
    expect(server.requestCount).toBe(2);
  });

  it("returns null on persistently malformed responses", async () => {
    server.malformedNext(20);
    const result = await search("coffee", { retries: 1 });
    expect(result).toBeNull();
  });

  it("serves repeated searches from the cache", async () => {
    const first = await search("coffee");
    const requestsAfterFirst = server.requestCount;
    const second = await search("coffee");
    expect(second).toEqual(first);
    expect(server.requestCount).toBe(requestsAfterFirst);
  });

  it("can be cancelled with an AbortSignal", async () => {
    const controller = new AbortController();
    controller.abort();
    const result = await search("coffee", { signal: controller.signal });
    expect(result).toBeNull();
    expect(server.requestCount).toBe(0);
  });

  it("falls back to free-text search for unknown place names", async () => {
    const result = await search("Prisma Kotka");
    expect(result.description).toBe("Prisma Kotka, Kauppakeskuksenkatu");
  });

  it("reports straight-line distance in meters", async () => {
    const result = await search("coffee");
    // Café Vausti sits ~100 m north of the origin.
    expect(result.distance).toBeGreaterThan(80);
    expect(result.distance).toBeLessThan(120);
    expect(Number.isInteger(result.distance)).toBe(true);
  });
});

describe("findNearest (multilingual)", () => {
  const cases = [
    ["en", "pharmacy"],
    ["fi", "apteekki"],
    ["sv", "apotek"],
    ["de", "apotheke"],
  ];

  it.each(cases)("finds the pharmacy for %s query %s", async (_language, query) => {
    const result = await search(query);
    expect(result).not.toBeNull();
    expect(result.description).toBe("Kotkan I apteekki, Keskuskatu 9");
  });

  it("resolves German transit vocabulary", async () => {
    const result = await search("bahnhof");
    expect(result.description).toBe("Kotkan rautatieasema");
  });

  it("resolves Swedish grocery vocabulary", async () => {
    const result = await search("mataffär");
    expect(result).not.toBeNull();
    expect(["Lidl Kotka", "S-market Kotkansaari"]).toContain(result.description);
  });
});
