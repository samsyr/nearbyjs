import { describe, expect, it } from "vitest";
import { buildOverpassQuery } from "../../src/overpass/QueryBuilder.js";

const base = { latitude: 60.4664, longitude: 26.9458, radius: 500, limit: 25 };

describe("buildOverpassQuery", () => {
  it("builds a single union query for category plans", () => {
    const query = buildOverpassQuery({
      ...base,
      plan: {
        tagFilters: [{ amenity: "cafe" }, { shop: "coffee" }],
        brands: [],
        freeText: false,
        query: "coffee",
      },
    });
    expect(query).toContain("[out:json]");
    expect(query).toContain('nwr["amenity"="cafe"](around:500,60.4664000,26.9458000);');
    expect(query).toContain('nwr["shop"="coffee"](around:500,60.4664000,26.9458000);');
    expect(query).toContain("out center tags 25;");
    // Everything in one request: a single union block.
    expect(query.match(/\(\s*nwr/g)).toHaveLength(1);
  });

  it("adds brand, operator and name clauses for brand plans", () => {
    const query = buildOverpassQuery({
      ...base,
      plan: {
        tagFilters: [],
        brands: ["K-Market", "K-Supermarket"],
        freeText: false,
        query: "k grocery",
      },
    });
    expect(query).toContain('nwr["brand"~"^(K-Market|K-Supermarket)$",i]');
    expect(query).toContain('nwr["operator"~"^(K-Market|K-Supermarket)$",i]');
    expect(query).toContain('nwr["name"~"(K-Market|K-Supermarket)",i]');
  });

  it("escapes regex metacharacters in brand names", () => {
    const query = buildOverpassQuery({
      ...base,
      plan: { tagFilters: [], brands: ["A+ (Market)"], freeText: false, query: "a market" },
    });
    // Regex-escaped, then QL-escaped: backslashes are doubled inside the QL string.
    expect(query).toContain("A\\\\+ \\\\(Market\\\\)");
  });

  it("builds tolerant free-text patterns", () => {
    const query = buildOverpassQuery({
      ...base,
      plan: { tagFilters: [], brands: [], freeText: true, query: "r kioski" },
    });
    expect(query).toContain('nwr["name"~"r[- ]?kioski",i]');
    expect(query).toContain('nwr["brand"~"r[- ]?kioski",i]');
  });

  it("supports multi-tag AND filters", () => {
    const query = buildOverpassQuery({
      ...base,
      plan: {
        tagFilters: [{ public_transport: "station", railway: "station" }],
        brands: [],
        freeText: false,
        query: "station",
      },
    });
    expect(query).toContain('nwr["public_transport"="station"]["railway"="station"](around:');
  });

  it("returns null when there is nothing to search for", () => {
    const query = buildOverpassQuery({
      ...base,
      plan: { tagFilters: [], brands: [], freeText: false, query: "" },
    });
    expect(query).toBeNull();
  });

  it("rounds the radius and honors the server timeout", () => {
    const query = buildOverpassQuery({
      ...base,
      radius: 333.7,
      serverTimeout: 8,
      plan: { tagFilters: [{ amenity: "atm" }], brands: [], freeText: false, query: "atm" },
    });
    expect(query).toContain("[timeout:8]");
    expect(query).toContain("(around:334,");
  });
});
