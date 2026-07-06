import { describe, expect, it } from "vitest";
import { KnowledgeBase } from "../../src/query/KnowledgeBase.js";
import { SynonymDictionary } from "../../src/query/SynonymDictionary.js";
import knowledgeBaseData from "../../src/data/knowledgeBase.js";
import { languagePacks } from "../../src/data/languages/index.js";

const knowledgeBase = new KnowledgeBase(knowledgeBaseData);
const synonyms = new SynonymDictionary(languagePacks);

describe("KnowledgeBase", () => {
  it("exposes its version", () => {
    expect(knowledgeBase.version).toBe("1.0.0");
  });

  it("resolves category concepts to OSM tags", () => {
    const plan = knowledgeBase.resolve("coffee", { synonyms, language: "en" });
    expect(plan.concept).toBe("coffee");
    expect(plan.tagFilters).toEqual([{ amenity: "cafe" }, { shop: "coffee" }]);
    expect(plan.freeText).toBe(false);
  });

  it("resolves brand families", () => {
    const plan = knowledgeBase.resolve("K grocery", { synonyms, language: "en" });
    expect(plan.brands).toEqual(["K-Market", "K-Supermarket", "K-Citymarket"]);
    expect(plan.tagFilters.length).toBeGreaterThan(0);
  });

  it("resolves localized terms through the synonym dictionary", () => {
    const finnish = knowledgeBase.resolve("apteekki", { synonyms, language: "fi" });
    expect(finnish.concept).toBe("pharmacy");
    const german = knowledgeBase.resolve("bahnhof", { synonyms, language: "de" });
    expect(german.concept).toBe("train station");
    expect(german.tagFilters).toEqual([{ railway: "station" }]);
  });

  it("normalizes brandish queries (R-kioski, McDonald's)", () => {
    const rkioski = knowledgeBase.resolve("R-kioski", { synonyms, language: "fi" });
    expect(rkioski.brands).toEqual(["R-kioski"]);
    const mcd = knowledgeBase.resolve("McDonald's", { synonyms, language: "en" });
    expect(mcd.brands).toEqual(["McDonald's"]);
  });

  it("fuzzy-matches close misspellings", () => {
    const plan = knowledgeBase.resolve("coffe", { synonyms, language: "en" });
    expect(plan.concept).toBe("coffee");
  });

  it("falls back to a free-text plan for unknown queries", () => {
    const plan = knowledgeBase.resolve("Ravintola Kairo", { synonyms, language: "fi" });
    expect(plan.concept).toBeNull();
    expect(plan.freeText).toBe(true);
    expect(plan.tagFilters).toEqual([]);
    expect(plan.brands).toEqual([]);
    expect(plan.query).toBe("ravintola kairo");
  });

  it("supports adding concepts at runtime", () => {
    const custom = new KnowledgeBase(knowledgeBaseData);
    custom.addConcept("sauna", { label: "Sauna", tags: [{ leisure: "sauna" }] });
    const plan = custom.resolve("sauna", { synonyms, language: "en" });
    expect(plan.concept).toBe("sauna");
    expect(plan.tagFilters).toEqual([{ leisure: "sauna" }]);
  });
});
