# Extending NearbyJS

All extension points are data or small classes — no library code changes.

## Adding a category

Add an entry to the knowledge base (or your own copy of it):

```javascript
import { findNearest, KnowledgeBase, knowledgeBaseData } from "nearbyjs";

const kb = new KnowledgeBase(knowledgeBaseData);
kb.addConcept("sauna", {
  label: "Sauna",
  tags: [{ leisure: "sauna" }],
});

const poi = await findNearest(location, { query: "sauna", knowledgeBase: kb });
```

Rules of thumb:

- Prefer **structured tags** (`amenity`, `shop`, `railway`, `tourism`,
  `leisure`, `healthcare`, `public_transport`, `office`) — they are precise
  and fast on Overpass.
- Multiple tag objects are OR-ed; multiple keys inside one object are AND-ed:
  `tags: [{ public_transport: "station", railway: "station" }]`.
- Concept keys are normalized on load, so `"R-Kioski"` and `"r kioski"` are
  the same key.

## Adding a brand family

```javascript
kb.addConcept("lidl", {
  label: "Lidl",
  brands: ["Lidl"],
  tags: [{ shop: "supermarket" }],   // optional category constraint
});
```

`brands` are matched (case-insensitively) against the OSM `brand`, `operator`
and `name` tags. Include the category tags too when they exist — they widen
recall while exact brand matches still rank first.

## Adding a language

A language is *only a dictionary*. Create a pack and register it — the parser
never changes:

```javascript
import { SynonymDictionary, languagePacks } from "nearbyjs";

const french = {
  code: "fr",
  terms: {
    pharmacie: "pharmacy",
    café: "coffee",
    gare: "train station",
    boulangerie: "bakery",
  },
};
```

To bundle it permanently, drop the file into `src/data/languages/` and add it
to `src/data/languages/index.js`. Terms map to *canonical concept keys*, never
to OSM tags — keep the two layers separate.

## Adding a provider

Implement the `POIProvider` interface and pass an instance per call:

```javascript
import { POIProvider, findNearest } from "nearbyjs";

class MyProvider extends POIProvider {
  async search({ latitude, longitude, radius, plan, limit, signal }) {
    // return [{ id, latitude, longitude, tags, distance }, ...]
  }
}

await findNearest(location, { query: "coffee", provider: new MyProvider() });
```

The contract:

- resolve to an array of candidates with `tags` (OSM-style key/value strings)
  and `distance` in meters from the search origin;
- throw `ProviderError` (with `retryable` set appropriately) on failure;
- respect the `signal` for cancellation.

The ranking, radius strategy and result formatting are provider-agnostic.

## Tuning behaviour

Every knob is a per-call option (see README "Advanced options"): radius
sequence, timeout, retries, cache TTL, confidence thresholds, endpoints.
For custom ranking weights, construct your own pipeline from the exported
building blocks (`ResultRanker`, `buildOverpassQuery`, …).

## Self-hosting Overpass

For production traffic beyond hobby volume, run your own Overpass instance
and point the library at it:

```javascript
await findNearest(location, {
  query: "coffee",
  endpoints: ["https://overpass.internal.example.com/api/interpreter"],
});
```
