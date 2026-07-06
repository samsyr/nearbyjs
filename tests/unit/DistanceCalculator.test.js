import { describe, expect, it } from "vitest";
import { haversineDistance, isValidLocation } from "../../src/geo/DistanceCalculator.js";

describe("haversineDistance", () => {
  it("returns 0 for identical points", () => {
    const point = { latitude: 60.4664, longitude: 26.9458 };
    expect(haversineDistance(point, point)).toBe(0);
  });

  it("computes one degree of latitude as ~111.2 km", () => {
    const distance = haversineDistance(
      { latitude: 0, longitude: 0 },
      { latitude: 1, longitude: 0 },
    );
    expect(distance).toBeGreaterThan(111_000);
    expect(distance).toBeLessThan(111_400);
  });

  it("is symmetric", () => {
    const helsinki = { latitude: 60.1699, longitude: 24.9384 };
    const kotka = { latitude: 60.4664, longitude: 26.9458 };
    expect(haversineDistance(helsinki, kotka)).toBeCloseTo(haversineDistance(kotka, helsinki), 6);
  });

  it("computes Helsinki to Kotka as ~115 km", () => {
    const distance = haversineDistance(
      { latitude: 60.1699, longitude: 24.9384 },
      { latitude: 60.4664, longitude: 26.9458 },
    );
    expect(distance).toBeGreaterThan(105_000);
    expect(distance).toBeLessThan(125_000);
  });
});

describe("isValidLocation", () => {
  it("accepts valid coordinates", () => {
    expect(isValidLocation({ latitude: 60.5, longitude: 26.9 })).toBe(true);
    expect(isValidLocation({ latitude: -90, longitude: 180 })).toBe(true);
  });

  it("rejects out-of-range coordinates", () => {
    expect(isValidLocation({ latitude: 91, longitude: 0 })).toBe(false);
    expect(isValidLocation({ latitude: 0, longitude: -181 })).toBe(false);
  });

  it("rejects non-numeric and missing values", () => {
    expect(isValidLocation(null)).toBe(false);
    expect(isValidLocation({})).toBe(false);
    expect(isValidLocation({ latitude: "60", longitude: 26 })).toBe(false);
    expect(isValidLocation({ latitude: NaN, longitude: 26 })).toBe(false);
  });
});
