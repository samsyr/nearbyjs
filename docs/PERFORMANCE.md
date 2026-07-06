# Performance Analysis

## Latency model

Total latency ≈ *(number of radius steps until a confident hit)* × *(one
Overpass round trip)*. Everything else — normalization, dictionary lookup,
query building, ranking — is microseconds of local CPU on candidate sets
capped at `candidateLimit` (25).

A public Overpass round trip is typically **200–800 ms** (small `around`
queries are cheap for the server; network dominates). Observed request counts
against the test dataset:

| Scenario | Requests | Notes |
|---|---|---|
| Dense-urban category hit ("coffee") | 1 | found at 250 m, confident, stop |
| Suburban brand hit ("K grocery", match at 1.4 km) | 4 | 250 → 500 → 1000 → 2000 m |
| Distant brand hit at 5.6 km | 6 | stops immediately at first confident radius |
| No match anywhere | 11 | full sequence to 250 km, then `null` |
| Repeat of any search within 5 min | 0 | served from cache |

## Design choices that keep latency low

- **One HTTP request per radius.** All tag filters and brand patterns are
  unioned into a single Overpass query — never one request per tag.
- **Early termination.** The radius loop stops the moment a candidate reaches
  `confidenceThreshold` (default 0.65); a confident nearby hit costs exactly
  one round trip.
- **Small `around` queries.** Radius-limited searches with structured tag
  filters are the cheapest query class for Overpass; the server-side
  `[timeout:25]` caps worst-case evaluation.
- **`out center tags N`** limits payload size and skips full way/relation
  geometry — responses are typically a few KB.
- **Response caching** (default TTL 5 min) keyed on the exact query string;
  React re-renders and repeated lookups cost zero network.
- **Client timeout + backoff + mirror rotation** bound worst-case latency:
  a dead mirror costs one `timeout` before the next attempt goes elsewhere.

## Worst cases and mitigations

| Worst case | Cost | Mitigation |
|---|---|---|
| Nothing matches within 250 km | 11 sequential requests | lower `maxDistance`, or raise `initialRadius` |
| Overpass mirror down | `timeout` × attempts | second mirror in default `endpoints`; tune `timeout`/`retries` |
| Rate limiting (429) | backoff delays | caching, exponential backoff; self-host for volume |
| Low-confidence matches only | full radius sweep, best-so-far returned | lower `confidenceThreshold` to accept earlier |

## Suggestions for future improvements

1. **Parallel radius probing.** Speculatively fire the next radius while
   ranking the current one; cancel via AbortController on early success.
   Trades Overpass load for latency.
2. **Persistent caching** (localStorage/IndexedDB with stale-while-revalidate)
   to survive page reloads and enable offline-ish repeat lookups.
3. **Learned radius priors.** Start the radius sequence per concept — 250 m is
   right for cafés, wasteful for hospitals or train stations.
4. **Wikidata-backed brand knowledge.** Generate the brand knowledge base from
   the OSM `brand:wikidata` index (name-suggestion-index) instead of curating
   by hand; adds thousands of brands for free.
5. **Adaptive endpoint health.** Track per-mirror latency/error rates and
   order `endpoints` dynamically instead of round-robin.
6. **Result plurality.** An optional `findNearby()` returning the ranked list
   (the internals already rank all candidates) for apps that want choices.
7. **Better language identification.** A tiny n-gram model would handle
   queries with no dictionary words; the `LanguageDetector` interface already
   isolates this.
8. **Opening-hours awareness.** Parse `opening_hours` and prefer places that
   are currently open (optional ranking criterion).
9. **TypeScript declarations.** Ship `.d.ts` files for editor support without
   converting the source.
10. **Request coalescing.** Deduplicate identical in-flight searches (same
    key, not yet resolved) — complements the response cache.
