import { afterEach, describe, expect, it, vi } from "vitest";
import { LanguageDetector } from "../../src/query/LanguageDetector.js";
import { SynonymDictionary } from "../../src/query/SynonymDictionary.js";
import { languagePacks } from "../../src/data/languages/index.js";

const dictionary = new SynonymDictionary(languagePacks);
const detector = new LanguageDetector(dictionary);

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("LanguageDetector", () => {
  it("respects an explicit language selection", () => {
    expect(detector.detect("apteekki", "fi")).toBe("fi");
    expect(detector.detect("whatever", "de")).toBe("de");
    expect(detector.detect("whatever", "sv-SE")).toBe("sv");
  });

  it("detects the language from unique dictionary terms", () => {
    expect(detector.detect("apteekki", "auto")).toBe("fi");
    expect(detector.detect("apotek", "auto")).toBe("sv");
    expect(detector.detect("apotheke", "auto")).toBe("de");
    expect(detector.detect("pharmacy", "auto")).toBe("en");
    expect(detector.detect("mäkkäri", "auto")).toBe("fi");
  });

  it("breaks ties using the browser locale", () => {
    vi.stubGlobal("navigator", { language: "de-DE" });
    // "post" exists in both en and de dictionaries.
    expect(detector.detect("post", "auto")).toBe("de");
  });

  it("prefers English on unresolvable ties", () => {
    vi.stubGlobal("navigator", { language: "ja-JP" });
    expect(detector.detect("post", "auto")).toBe("en");
  });

  it("falls back to the browser locale for unknown queries", () => {
    vi.stubGlobal("navigator", { language: "fi-FI" });
    expect(detector.detect("zzqqxx", "auto")).toBe("fi");
  });

  it("falls back to English when the locale is unsupported or missing", () => {
    vi.stubGlobal("navigator", { language: "ja-JP" });
    expect(detector.detect("zzqqxx", "auto")).toBe("en");
    vi.stubGlobal("navigator", undefined);
    expect(detector.detect("zzqqxx", "auto")).toBe("en");
  });
});
