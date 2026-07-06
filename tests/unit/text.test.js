import { describe, expect, it } from "vitest";
import { escapeRegExp, normalizeText, similarity } from "../../src/utils/text.js";

describe("normalizeText", () => {
  it("lower-cases and trims", () => {
    expect(normalizeText("  Coffee  ")).toBe("coffee");
  });

  it("removes apostrophes", () => {
    expect(normalizeText("McDonald's")).toBe("mcdonalds");
  });

  it("converts hyphens and punctuation to spaces", () => {
    expect(normalizeText("R-Kioski!")).toBe("r kioski");
    expect(normalizeText("juna-asema, Kotka")).toBe("juna asema kotka");
  });

  it("preserves diacritics", () => {
    expect(normalizeText("Mäkkäri")).toBe("mäkkäri");
    expect(normalizeText("Kafé")).toBe("kafé");
  });

  it("returns empty string for non-strings", () => {
    expect(normalizeText(null)).toBe("");
    expect(normalizeText(42)).toBe("");
    expect(normalizeText(undefined)).toBe("");
  });
});

describe("similarity", () => {
  it("returns 1 for identical strings", () => {
    expect(similarity("coffee", "coffee")).toBe(1);
  });

  it("returns 0 for completely different strings", () => {
    expect(similarity("coffee", "zzqqxx")).toBe(0);
  });

  it("scores close misspellings high", () => {
    expect(similarity("coffe", "coffee")).toBeGreaterThan(0.84);
    expect(similarity("apteeki", "apteekki")).toBeGreaterThan(0.8);
  });

  it("handles empty and single-character input", () => {
    expect(similarity("", "coffee")).toBe(0);
    expect(similarity("a", "ab")).toBe(0);
  });
});

describe("escapeRegExp", () => {
  it("escapes regex metacharacters", () => {
    expect(escapeRegExp("A+ (Market)?")).toBe("A\\+ \\(Market\\)\\?");
  });

  it("leaves hyphens and letters alone", () => {
    expect(escapeRegExp("K-Market")).toBe("K-Market");
  });
});
