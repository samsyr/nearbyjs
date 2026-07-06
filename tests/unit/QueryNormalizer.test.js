import { describe, expect, it } from "vitest";
import { normalizeQuery } from "../../src/query/QueryNormalizer.js";

describe("normalizeQuery", () => {
  it("normalizes typical queries", () => {
    expect(normalizeQuery("  R-Kioski! ")).toBe("r kioski");
    expect(normalizeQuery("McDonald's")).toBe("mcdonalds");
    expect(normalizeQuery("Train  Station")).toBe("train station");
  });

  it("returns empty string for invalid input", () => {
    expect(normalizeQuery(undefined)).toBe("");
    expect(normalizeQuery(null)).toBe("");
    expect(normalizeQuery(123)).toBe("");
    expect(normalizeQuery("   ")).toBe("");
  });

  it("caps extremely long queries", () => {
    const result = normalizeQuery("a".repeat(1000));
    expect(result.length).toBeLessThanOrEqual(200);
  });
});
