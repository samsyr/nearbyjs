import { describe, expect, it } from "vitest";
import { SynonymDictionary } from "../../src/query/SynonymDictionary.js";
import { languagePacks } from "../../src/data/languages/index.js";

describe("SynonymDictionary", () => {
  const dictionary = new SynonymDictionary(languagePacks);

  it("registers all bundled languages", () => {
    expect(dictionary.codes).toEqual(expect.arrayContaining(["en", "fi", "sv", "de"]));
  });

  it("translates terms in the preferred language", () => {
    expect(dictionary.translate("apteekki", "fi")).toBe("pharmacy");
    expect(dictionary.translate("apotek", "sv")).toBe("pharmacy");
    expect(dictionary.translate("apotheke", "de")).toBe("pharmacy");
    expect(dictionary.translate("pharmacy", "en")).toBe("pharmacy");
  });

  it("falls back to other languages when the preferred one misses", () => {
    // English word while Finnish is preferred still resolves.
    expect(dictionary.translate("coffee", "fi")).toBe("coffee");
    // Finnish word while English is preferred still resolves.
    expect(dictionary.translate("rautatieasema", "en")).toBe("train station");
  });

  it("normalizes terms on lookup", () => {
    expect(dictionary.translate("R-Kioski", "fi")).toBe("r kioski");
    expect(dictionary.translate("Juna-Asema", "fi")).toBe("train station");
  });

  it("returns null for unknown terms", () => {
    expect(dictionary.translate("zzqqxx", "en")).toBeNull();
    expect(dictionary.translate("", "en")).toBeNull();
  });

  it("supports adding languages at runtime without parser changes", () => {
    const extended = new SynonymDictionary(languagePacks);
    extended.addLanguage({ code: "fr", terms: { pharmacie: "pharmacy" } });
    expect(extended.translate("pharmacie", "fr")).toBe("pharmacy");
    expect(extended.codes).toContain("fr");
  });

  it("iterates all entries", () => {
    const entries = [...dictionary.entries()];
    expect(entries.length).toBeGreaterThan(50);
    expect(entries[0]).toHaveProperty("term");
    expect(entries[0]).toHaveProperty("canonical");
    expect(entries[0]).toHaveProperty("language");
  });
});
