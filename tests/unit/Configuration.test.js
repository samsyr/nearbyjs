import { describe, expect, it } from "vitest";
import {
  DEFAULT_CONFIG,
  createConfiguration,
  radiusSequence,
} from "../../src/config/Configuration.js";

describe("createConfiguration", () => {
  it("returns defaults when no options given", () => {
    expect(createConfiguration()).toEqual({ ...DEFAULT_CONFIG });
  });

  it("applies valid overrides", () => {
    const config = createConfiguration({ maxDistance: 5000, retries: 0, language: "fi" });
    expect(config.maxDistance).toBe(5000);
    expect(config.retries).toBe(0);
    expect(config.language).toBe("fi");
  });

  it("silently ignores unknown options", () => {
    const config = createConfiguration({ flux: "capacitor" });
    expect(config).not.toHaveProperty("flux");
  });

  it("silently ignores invalid values", () => {
    const config = createConfiguration({
      maxDistance: "far",
      retries: -1,
      radiusMultiplier: 0.5,
      endpoints: [],
    });
    expect(config.maxDistance).toBe(DEFAULT_CONFIG.maxDistance);
    expect(config.retries).toBe(DEFAULT_CONFIG.retries);
    expect(config.radiusMultiplier).toBe(DEFAULT_CONFIG.radiusMultiplier);
    expect(config.endpoints).toBe(DEFAULT_CONFIG.endpoints);
  });
});

describe("radiusSequence", () => {
  const collect = (config) => [...radiusSequence(config)];

  it("doubles from the initial radius up to maxDistance", () => {
    expect(collect({ initialRadius: 250, radiusMultiplier: 2, maxDistance: 1000 })).toEqual([
      250, 500, 1000,
    ]);
  });

  it("caps the final radius at maxDistance", () => {
    expect(collect({ initialRadius: 250, radiusMultiplier: 2, maxDistance: 800 })).toEqual([
      250, 500, 800,
    ]);
  });

  it("starts at maxDistance when it is below the initial radius", () => {
    expect(collect({ initialRadius: 250, radiusMultiplier: 2, maxDistance: 50 })).toEqual([50]);
  });

  it("covers the default range up to 250 km", () => {
    const radii = collect(DEFAULT_CONFIG);
    expect(radii[0]).toBe(250);
    expect(radii.at(-1)).toBe(250_000);
    expect(radii).toHaveLength(11);
  });
});
