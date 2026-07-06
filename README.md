# NearbyJS

Find the **single best nearby point of interest** from a coordinate and a
natural-language query — powered entirely by free, public OpenStreetMap data
via the Overpass API. No API keys, no commercial services, no build step.

```javascript
import { findNearest } from "nearbyjs";

const poi = await findNearest(
  { latitude: 60.4736672, longitude: 26.9257498 },
  { query: "coffee" },
);
// → { latitude: 60.474, longitude: 26.928, distance: 182, description: "Café Vausti, Satamakatu" }
```

The library hides all OpenStreetMap and Overpass complexity: it understands
natural language in English, Finnish, Swedish and German, translates queries
into optimized Overpass tag searches, expands the search radius progressively,
ranks every candidate, and returns exactly one result — or `null`.

## Highlights

- **One function.** `findNearest(location, options)` → result or `null`.
- **Natural language.** "pharmacy", "apteekki", "K grocery", "mäkkäri",
  "bahnhof" — no OSM tag knowledge needed.
- **Free data only.** Overpass API on OpenStreetMap; no keys, no billing.
- **Production hardening.** Timeouts (AbortController), retries with
  exponential backoff, endpoint failover, response caching, defensive parsing.
- **Never throws.** All recoverable failures resolve to `null`.
- **Zero runtime dependencies.** Plain ES2022 modules, browser-first.
- **Extensible.** Data-driven knowledge base and language dictionaries;
  pluggable provider architecture.

## Installation

The library is plain ES modules with no runtime dependencies:

```bash
npm install nearbyjs        # once published
# or vendor it: copy src/ into your project and import src/index.js
```

## Usage

### Basic

```javascript
const result = await findNearest(
  { latitude: 60.4736672, longitude: 26.9257498 },
  { query: "R-kioski" },
);

if (result) {
  console.log(result.description); // "R-kioski Kotkansaari"
  console.log(result.distance);    // 143 (meters, straight line)
} else {
  console.log("Nothing found");
}
```

### In a React component

```javascript
import { useEffect, useState } from "react";
import { findNearest } from "nearbyjs";

function NearestCafe({ latitude, longitude }) {
  const [poi, setPoi] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    findNearest({ latitude, longitude }, { query: "coffee", signal: controller.signal })
      .then(setPoi);
    return () => controller.abort();
  }, [latitude, longitude]);

  return poi ? <p>{poi.description} — {poi.distance} m</p> : <p>Searching…</p>;
}
```

A complete no-build example app lives in [`example/`](example/) — serve the
repository root (`npx serve .`) and open `/example/`.

## API

### `findNearest(location, options)`

| Parameter | Type | Description |
|---|---|---|
| `location` | `{ latitude: Number, longitude: Number }` | WGS84 coordinate to search around |
| `options.query` | `String` (**required**) | Natural-language query |
| `options.language` | `"auto"` \| ISO code | Query language; `"auto"` detects it (default `"auto"`) |
| `options.maxDistance` | `Number` | Maximum search distance in meters (default `250000`) |
| `options.maxResults` | `Number` | Candidate-pool size hint; the API always returns one result (default `1`) |

Returns a `Promise` resolving to:

```javascript
{
  latitude: Number,     // best match position
  longitude: Number,
  distance: Number,     // straight-line distance in meters (Haversine)
  description: String   // e.g. "K-Market Hovinsaari, Ruukinkatu"
}
```

or **`null`** when nothing suitable exists within `maxDistance`, the input is
invalid, or the provider is unreachable. `findNearest` **never throws**.
Unsupported options are silently ignored.

### Advanced options

Everything in the default configuration can be overridden per call:

| Option | Default | Description |
|---|---|---|
| `initialRadius` | `250` | First search radius, meters |
| `radiusMultiplier` | `2` | Radius growth factor per step |
| `timeout` | `10000` | Per-request timeout, ms |
| `retries` | `2` | Retries per Overpass request |
| `retryDelay` | `500` | Base backoff delay, ms (doubles per retry) |
| `cacheTtl` | `300000` | Response cache lifetime, ms (`0` disables) |
| `confidenceThreshold` | `0.65` | Stop expanding once the best candidate scores this |
| `minimumConfidence` | `0.1` | Discard results scoring below this |
| `candidateLimit` | `25` | Raw candidates fetched per query |
| `endpoints` | two public mirrors | Overpass interpreter URLs (rotated on failure) |
| `signal` | — | `AbortSignal` to cancel the search |
| `provider` | — | Custom `POIProvider` instance |
| `knowledgeBase` | — | Custom `KnowledgeBase` instance |
| `fetch` | `globalThis.fetch` | Custom fetch implementation |

## How it works

```
query ──► normalize ──► detect language ──► synonym dictionary ──► knowledge base
                                                                        │
                                                              search plan (tags / brands)
                                                                        │
              ┌──────────── progressive radii: 250 m × 2 … maxDistance ─┘
              ▼
      Overpass query (one HTTP request per radius)
              │
              ▼
      rank candidates (brand > category > name > completeness > distance)
              │
              ▼
   confident enough? ──yes──► return single best result
              │no
              └──► expand radius … or return best-so-far / null
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the full design,
[docs/EXTENDING.md](docs/EXTENDING.md) for adding categories, languages and
providers, and [docs/PERFORMANCE.md](docs/PERFORMANCE.md) for the performance
analysis and future-work list.

## Languages

Bundled dictionaries: **English, Finnish, Swedish, German** — including
colloquialisms ("mäkkäri" → McDonald's, "ärrä" → R-kioski). With
`language: "auto"` the language is inferred from the query itself, falling
back to the browser locale, then English. A language is *only* a dictionary
file; see [docs/EXTENDING.md](docs/EXTENDING.md).

## Limitations

- **Data quality is OSM data quality.** Unmapped places cannot be found;
  mistagged places rank lower.
- **Straight-line distance only.** No routing, travel time or navigation.
- **Public Overpass mirrors are shared infrastructure.** They are rate-limited
  and unsuitable for very high-volume production traffic — run your own
  Overpass instance and pass it via `endpoints` for serious loads.
- **Free-text fallback is literal.** Unknown queries match against OSM
  `name`/`brand` values; misspelled place names may miss.
- **Language detection is dictionary-based.** Queries with no dictionary words
  fall back to the browser locale rather than true language identification.

## Project structure

```
src/
  findNearest.js            orchestration + public entry point
  index.js                  public exports
  providers/                POIProvider interface + OverpassProvider
  query/                    QueryNormalizer, LanguageDetector,
                            SynonymDictionary, KnowledgeBase
  overpass/QueryBuilder.js  Overpass QL generation
  ranking/ResultRanker.js   candidate scoring
  geo/DistanceCalculator.js Haversine + validation
  cache/Cache.js            TTL cache
  config/Configuration.js   defaults + validation + radius sequence
  data/                     knowledge base + language dictionaries
  utils/                    text normalization, similarity
tests/
  unit/  integration/  mocks/  fixtures/
example/                    no-build React demo app
docs/                       architecture, extending, performance
```

## Development

```bash
npm install
npm test              # run all 110 unit + integration tests
npm run test:coverage # coverage report (~98% statements)
```

Tests run entirely offline against a mock Overpass server
(`tests/mocks/MockOverpassServer.js`) that parses the generated Overpass QL
and answers from a fixture dataset.

## License

MIT
