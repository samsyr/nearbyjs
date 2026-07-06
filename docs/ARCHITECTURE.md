# NearbyJS Architecture

## Overview

NearbyJS is a small pipeline that turns *(coordinate, natural-language query)*
into *(single best POI or null)*. Every stage has one responsibility and is
independently testable:

```
                       ┌─────────────────────────────────────────────┐
 user query ──────────►│ QueryNormalizer   lower-case, strip punct.  │
                       └──────────────┬──────────────────────────────┘
                                      ▼
                       ┌─────────────────────────────────────────────┐
                       │ LanguageDetector  dictionary-driven scoring │
                       └──────────────┬──────────────────────────────┘
                                      ▼
                       ┌─────────────────────────────────────────────┐
                       │ SynonymDictionary  "apteekki" → "pharmacy"  │
                       └──────────────┬──────────────────────────────┘
                                      ▼
                       ┌─────────────────────────────────────────────┐
                       │ KnowledgeBase   concept → tags / brands     │
                       │ (fuzzy match, free-text fallback)           │
                       └──────────────┬──────────────────────────────┘
                                      ▼  search plan
                       ┌─────────────────────────────────────────────┐
 findNearest ─────────►│ radius loop: 250 m ×2 … maxDistance         │
 (orchestrator)        │   ┌───────────────────────────────────────┐ │
                       │   │ POIProvider (interface)               │ │
                       │   │  └─ OverpassProvider                  │ │
                       │   │      QueryBuilder → HTTP → parse      │ │
                       │   │      timeout · retry · cache · mirror │ │
                       │   └──────────────────┬────────────────────┘ │
                       │                      ▼ candidates           │
                       │   ResultRanker  brand > category > name     │
                       │                 > completeness > distance   │
                       │                      │                      │
                       │   confident? ──yes──► stop                  │
                       └──────────────────────┬──────────────────────┘
                                              ▼
                                 { latitude, longitude,
                                   distance, description } | null
```

## Module responsibilities (SOLID)

| Module | Single responsibility |
|---|---|
| `findNearest.js` | Orchestration only: validate, plan, loop radii, pick winner, format |
| `query/QueryNormalizer.js` | Text canonicalization of user input |
| `query/LanguageDetector.js` | Resolve `"auto"` to a concrete language code |
| `query/SynonymDictionary.js` | Localized term → canonical concept key |
| `query/KnowledgeBase.js` | Canonical concept → OSM search semantics |
| `overpass/QueryBuilder.js` | Search plan + radius → Overpass QL string |
| `providers/POIProvider.js` | Provider interface + typed `ProviderError` |
| `providers/OverpassProvider.js` | HTTP transport, retry/timeout/cache, response parsing |
| `ranking/ResultRanker.js` | Candidate scoring and ordering |
| `geo/DistanceCalculator.js` | Haversine distance, coordinate validation |
| `cache/Cache.js` | Generic TTL cache |
| `config/Configuration.js` | Defaults, option validation, radius sequence |
| `data/` | *Pure data*: knowledge base + language dictionaries |

Open/closed in practice:

- **New provider** → subclass `POIProvider`; nothing else changes.
- **New language** → new dictionary data file; the parser is untouched.
- **New category/brand** → new knowledge-base entry; no logic changes.
- **Different ranking** → construct `ResultRanker` with custom weights.

Dependency inversion: `findNearest` depends on the `POIProvider` abstraction
and accepts injected `provider`, `knowledgeBase` and `fetch` instances — which
is also how the test suite runs fully offline.

## Search algorithm

1. **Validate** the coordinate (WGS84 bounds) and query (non-empty string).
   Invalid input → `null`, no network traffic.
2. **Normalize** the query: NFKC, lower-case, apostrophes removed, hyphens and
   punctuation to spaces (`"R-Kioski!"` → `"r kioski"`). Diacritics are kept —
   Finnish/Swedish/German terms need them.
3. **Detect language** (when `language: "auto"`): each dictionary scores the
   query (whole-query match 3 points, per-token matches 1 point); ties break
   to the browser locale, then English.
4. **Resolve a search plan** through the knowledge base:
   1. synonym translation in the detected language (then English, then all),
   2. direct concept lookup,
   3. fuzzy match (bigram similarity ≥ 0.84 — catches "coffe"),
   4. otherwise a **free-text plan** matching OSM `name`/`brand`.
5. **Progressive radius search**: 250 m, 500 m, 1 km, … capped at
   `maxDistance` (default 250 km, ≤ 11 requests total). Per radius, one
   Overpass request fetches all candidates.
6. **Rank** candidates (below) and keep the best seen so far.
7. **Terminate early** once the best confidence ≥ `confidenceThreshold`
   (default 0.65), or when `maxDistance` is exhausted. Return the best result,
   or `null` if none reached `minimumConfidence`.

## Language normalization

Language support is *data only*. A language pack is:

```javascript
export default {
  code: "fi",
  terms: { apteekki: "pharmacy", "juna asema": "train station", mäkkäri: "mcdonalds" },
};
```

Terms map to canonical knowledge-base keys, never to OSM tags directly — so
tag strategy changes never touch dictionaries, and dictionaries never touch
parser logic. Terms and keys are normalized on load, so packs can be written
naturally ("juna-asema", "R-kioski").

## Knowledge base

Concepts are language-independent and versionable:

```javascript
{
  version: "1.0.0",
  concepts: {
    coffee:      { label: "Café", tags: [{ amenity: "cafe" }, { shop: "coffee" }] },
    "k grocery": { brands: ["K-Market", "K-Supermarket", "K-Citymarket"],
                   tags: [{ shop: "supermarket" }, { shop: "convenience" }] },
  },
}
```

- `tags` — structured OSM tag filters (preferred: precise, fast).
- `brands` — brand names matched against `brand`, `operator` and `name`.
- Both may coexist: a brand-family search still constrains by category, and
  the ranker prefers exact brand hits within it.

## Overpass query generation

One radius = **one HTTP request**: all tag filters and brand patterns are
unioned in a single query.

```
[out:json][timeout:25];
(
  nwr["shop"="supermarket"](around:500,60.4664000,26.9458000);
  nwr["shop"="convenience"](around:500,60.4664000,26.9458000);
  nwr["brand"~"^(K-Market|K-Supermarket|K-Citymarket)$",i](around:500,…);
  nwr["operator"~"^(K-Market|K-Supermarket|K-Citymarket)$",i](around:500,…);
  nwr["name"~"(K-Market|K-Supermarket|K-Citymarket)",i](around:500,…);
);
out center tags 25;
```

Details:

- `nwr` covers nodes, ways and relations in one clause; `out center` gives
  ways/relations a representative coordinate.
- Brand/operator use anchored case-insensitive regexes; `name` uses a loose
  regex because OSM names embed brands ("K-Market Hovinsaari").
- Free-text patterns join tokens with `[- ]?`, so "r kioski" matches
  "R-kioski".
- Brand names are regex-escaped, then QL-string-escaped.
- Requests are `POST` (`data=<urlencoded>`), avoiding URL-length limits.

### OSM tagging strategy

Structured tags searched: `amenity`, `shop`, `railway`, `tourism`, `leisure`,
`office`, `healthcare`, `public_transport`, `highway` (bus stops). Brand
searches target `brand`, `operator`, `name`. Free-text search is the fallback
of last resort — structured tags are preferred wherever the knowledge base can
resolve the concept.

## Ranking

Spec priority: **1) exact brand · 2) exact category · 3) name similarity ·
4) metadata completeness · 5) distance.** Implemented as a weighted average of
per-criterion scores in [0, 1]:

| Criterion | Weight | Applies when | Score |
|---|---|---|---|
| Brand | 0.45 | plan has brands | exact `brand`/`operator` = 1; brand in `name` = 0.85; fuzzy ≥ 0.9 = 0.7 |
| Category | 0.30 | plan has tag filters | any tag filter fully matches = 1 |
| Name | 0.20 | brand or free-text plan | exact = 1, substring = 0.85, else bigram similarity |
| Completeness | 0.05 | always | name/street/brand/opening_hours/contact present |
| Proximity | 0.15 | always | `1 − distance/radius` |

The average is taken over *applicable* criteria only, so a plain category
search is not penalized for lacking a brand. The combined score doubles as
the **confidence** that stops the radius expansion. The fuzzy-brand bar is
deliberately high (0.9): one-letter chain names ("S-market" vs "K-Market")
score 0.86 on bigram similarity and must not cross-match. Ties break by
distance; exactly one result is ever returned.

## Error handling

`findNearest` never throws. Providers signal failures with `ProviderError`
carrying a `retryable` flag:

| Failure | Handling |
|---|---|
| Timeout | AbortController per attempt; retryable |
| Network failure | retryable |
| HTTP 429 / 5xx | retryable (429 = rate limiting) |
| HTTP 4xx (other) | not retryable |
| Malformed / unexpected JSON | retryable (a mirror may be degraded) |
| Caller abort | not retryable, propagates as `null` |
| Invalid coordinates / query | `null` before any network traffic |
| Empty results | radius expansion continues; eventually `null` |

Retries use exponential backoff (`retryDelay × 2^attempt`) and rotate across
endpoint mirrors. If a request still fails after retries, the search returns
the best candidate found at smaller radii, or `null`.

## Caching

A shared in-memory TTL cache (default 5 min, FIFO eviction) keys on the exact
Overpass QL string — which encodes query semantics, radius, location and
limit. Repeated searches (typical with React re-renders) hit zero network.
