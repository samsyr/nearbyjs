import { describe, expect, it } from "vitest";
import { ResultRanker } from "../../src/ranking/ResultRanker.js";

const ranker = new ResultRanker();

const candidate = (overrides) => ({
  id: "node/1",
  latitude: 60,
  longitude: 26,
  distance: 100,
  tags: {},
  ...overrides,
});

describe("ResultRanker", () => {
  it("ranks an exact brand match above a closer generic category match", () => {
    const plan = {
      query: "k grocery",
      tagFilters: [{ shop: "supermarket" }],
      brands: ["K-Market", "K-Supermarket", "K-Citymarket"],
      freeText: false,
    };
    const lidl = candidate({
      id: "node/lidl",
      distance: 200,
      tags: { shop: "supermarket", brand: "Lidl", name: "Lidl Kotka" },
    });
    const kMarket = candidate({
      id: "node/kmarket",
      distance: 1400,
      tags: { shop: "supermarket", brand: "K-Market", name: "K-Market Hovinsaari" },
    });

    const ranked = ranker.rank([lidl, kMarket], plan, { radius: 2000 });
    expect(ranked[0].id).toBe("node/kmarket");
    expect(ranked[0].confidence).toBeGreaterThan(ranked[1].confidence);
  });

  it("matches brands via the name tag when brand/operator are missing", () => {
    const plan = { query: "r kioski", tagFilters: [], brands: ["R-kioski"], freeText: false };
    const named = candidate({ tags: { name: "R-kioski Kotkansaari" } });
    const [top] = ranker.rank([named], plan, { radius: 500 });
    expect(top.confidence).toBeGreaterThan(0.5);
  });

  it("breaks category ties by distance", () => {
    const plan = { query: "coffee", tagFilters: [{ amenity: "cafe" }], brands: [], freeText: false };
    const near = candidate({ id: "node/near", distance: 100, tags: { amenity: "cafe", name: "A" } });
    const far = candidate({ id: "node/far", distance: 400, tags: { amenity: "cafe", name: "B" } });
    const ranked = ranker.rank([far, near], plan, { radius: 500 });
    expect(ranked[0].id).toBe("node/near");
  });

  it("rewards metadata completeness", () => {
    const plan = { query: "coffee", tagFilters: [{ amenity: "cafe" }], brands: [], freeText: false };
    const rich = candidate({
      id: "node/rich",
      tags: {
        amenity: "cafe",
        name: "Café A",
        "addr:street": "Satamakatu",
        opening_hours: "Mo-Su 09:00-18:00",
        website: "https://example.com",
      },
    });
    const bare = candidate({ id: "node/bare", tags: { amenity: "cafe" } });
    const ranked = ranker.rank([bare, rich], plan, { radius: 500 });
    expect(ranked[0].id).toBe("node/rich");
  });

  it("uses name similarity for free-text plans", () => {
    const plan = { query: "kairo", tagFilters: [], brands: [], freeText: true };
    const match = candidate({ id: "node/kairo", tags: { name: "Ravintola Kairo" } });
    const other = candidate({ id: "node/other", tags: { name: "Pizzeria Milano" } });
    const ranked = ranker.rank([other, match], plan, { radius: 500 });
    expect(ranked[0].id).toBe("node/kairo");
  });

  it("produces confidences in [0, 1]", () => {
    const plan = { query: "coffee", tagFilters: [{ amenity: "cafe" }], brands: [], freeText: false };
    const [top] = ranker.rank(
      [candidate({ tags: { amenity: "cafe", name: "Café", "addr:street": "X" }, distance: 0 })],
      plan,
      { radius: 250 },
    );
    expect(top.confidence).toBeGreaterThan(0);
    expect(top.confidence).toBeLessThanOrEqual(1);
  });
});
