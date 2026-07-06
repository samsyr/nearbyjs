import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Cache } from "../../src/cache/Cache.js";

describe("Cache", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("stores and returns values within the TTL", () => {
    const cache = new Cache();
    cache.set("key", "value", 1000);
    expect(cache.get("key")).toBe("value");
  });

  it("expires values after the TTL", () => {
    const cache = new Cache();
    cache.set("key", "value", 1000);
    vi.advanceTimersByTime(1001);
    expect(cache.get("key")).toBeUndefined();
    expect(cache.size).toBe(0);
  });

  it("ignores non-positive TTLs (caching disabled)", () => {
    const cache = new Cache();
    cache.set("key", "value", 0);
    cache.set("key2", "value", -5);
    expect(cache.get("key")).toBeUndefined();
    expect(cache.get("key2")).toBeUndefined();
  });

  it("evicts the oldest entry when full", () => {
    const cache = new Cache({ maxEntries: 2 });
    cache.set("a", 1, 60_000);
    cache.set("b", 2, 60_000);
    cache.set("c", 3, 60_000);
    expect(cache.get("a")).toBeUndefined();
    expect(cache.get("b")).toBe(2);
    expect(cache.get("c")).toBe(3);
  });

  it("clears all entries", () => {
    const cache = new Cache();
    cache.set("a", 1, 60_000);
    cache.clear();
    expect(cache.size).toBe(0);
    expect(cache.get("a")).toBeUndefined();
  });
});
