import { normalizeText, similarity } from "../utils/text.js";

/**
 * Candidate ranking, per the spec's priority order:
 *
 *   1. exact brand match
 *   2. exact category (tag) match
 *   3. name similarity
 *   4. metadata completeness
 *   5. distance
 *
 * Each criterion scores in [0, 1] and is combined as a weighted average over
 * the criteria *applicable to the plan* (a plain category search has no brand
 * component, for example). The combined score doubles as the confidence value
 * used to stop the progressive radius expansion early.
 */

export const DEFAULT_WEIGHTS = Object.freeze({
  brand: 0.45,
  category: 0.3,
  name: 0.2,
  completeness: 0.05,
  proximity: 0.15,
});

export class ResultRanker {
  #weights;

  /** @param {Partial<typeof DEFAULT_WEIGHTS>} [weights] */
  constructor(weights = {}) {
    this.#weights = { ...DEFAULT_WEIGHTS, ...weights };
  }

  /**
   * Rank candidates for a plan. Returns a new array sorted by descending
   * confidence (ties broken by distance), each entry annotated with
   * a `confidence` in [0, 1].
   *
   * @param {Array<object>} candidates
   * @param {{tagFilters: object[], brands: string[], freeText: boolean, query: string}} plan
   * @param {{radius?: number}} [context]
   */
  rank(candidates, plan, { radius = 1 } = {}) {
    const scored = candidates.map((candidate) => ({
      ...candidate,
      confidence: this.#score(candidate, plan, radius),
    }));
    scored.sort((a, b) => b.confidence - a.confidence || a.distance - b.distance);
    return scored;
  }

  #score(candidate, plan, radius) {
    const parts = [];
    if (plan.brands.length > 0) {
      parts.push([this.#weights.brand, brandScore(candidate, plan)]);
    }
    if (plan.tagFilters.length > 0) {
      parts.push([this.#weights.category, categoryScore(candidate, plan)]);
    }
    // Name similarity only means something when the query itself names a
    // place (brand or free text) — a café need not be called "coffee".
    if (plan.brands.length > 0 || plan.freeText) {
      parts.push([this.#weights.name, nameScore(candidate, plan)]);
    }
    parts.push([this.#weights.completeness, completenessScore(candidate)]);
    parts.push([this.#weights.proximity, proximityScore(candidate, radius)]);

    const total = parts.reduce((sum, [weight, score]) => sum + weight * score, 0);
    const weightSum = parts.reduce((sum, [weight]) => sum + weight, 0);
    return weightSum > 0 ? total / weightSum : 0;
  }
}

function brandScore(candidate, plan) {
  const brands = plan.brands.map(normalizeText);
  const brand = normalizeText(candidate.tags.brand);
  const operator = normalizeText(candidate.tags.operator);
  const name = normalizeText(candidate.tags.name);

  if ((brand && brands.includes(brand)) || (operator && brands.includes(operator))) {
    return 1;
  }
  if (name && brands.some((target) => name === target || name.includes(target))) {
    return 0.85;
  }
  // High bar on purpose: competing chains differ by one letter ("S-market"
  // vs "K-Market" score 0.86 on bigram similarity and must not match).
  const fuzzy = Math.max(
    0,
    ...brands.map((target) => Math.max(similarity(name, target), similarity(brand, target))),
  );
  return fuzzy >= 0.9 ? 0.7 : 0;
}

function categoryScore(candidate, plan) {
  const matches = plan.tagFilters.some((filter) =>
    Object.entries(filter).every(([key, value]) => candidate.tags[key] === value),
  );
  return matches ? 1 : 0;
}

function nameScore(candidate, plan) {
  const targets = [plan.query, ...plan.brands.map(normalizeText)].filter(Boolean);
  const fields = [normalizeText(candidate.tags.name), normalizeText(candidate.tags.brand)].filter(
    Boolean,
  );
  let best = 0;
  for (const field of fields) {
    for (const target of targets) {
      if (field === target) best = Math.max(best, 1);
      else if (field.includes(target) || target.includes(field)) best = Math.max(best, 0.85);
      else best = Math.max(best, similarity(field, target));
    }
  }
  return best;
}

function completenessScore({ tags }) {
  let score = 0;
  if (tags.name) score += 0.4;
  if (tags["addr:street"]) score += 0.2;
  if (tags.brand || tags.operator) score += 0.15;
  if (tags.opening_hours) score += 0.15;
  if (tags.website || tags.phone || tags["contact:phone"] || tags["contact:website"]) score += 0.1;
  return score;
}

function proximityScore(candidate, radius) {
  return 1 - Math.min(candidate.distance / Math.max(radius, 1), 1);
}
