# NearbyJS - Implementation Meta Prompt

## Objective

Design and implement a production-quality JavaScript library for React applications that finds the **single best nearby Point of Interest (POI)** from a geographic coordinate and a natural-language search query.

The library should hide all OpenStreetMap and Overpass complexity behind a small, elegant API.

The implementation should emphasize:

- Simplicity
- Reliability
- Maintainability
- Extensibility
- Low latency
- Production readiness

---

# Target Environment

- JavaScript (ES2022+)
- Browser
- React
- Fetch API
- AbortController
- async / await
- No Node.js-specific APIs
- No proprietary SDKs
- No API keys

Use **only free, public, non-commercial OpenStreetMap-based services.**

---

# Public API

Expose one primary function.

```javascript
const result = await findNearest(location, {
    query: "coffee",
    language: "auto",
    maxDistance: 250000,
    maxResults: 1
});
```

where

```javascript
location = {
    latitude: Number,
    longitude: Number
}
```

Example

```javascript
const poi = await findNearest(
    {
        latitude: 60.4736672,
        longitude: 26.9257498
    },
    {
        query: "R-kioski"
    }
);
```

---

# Returned Result

The function returns

```javascript
{
    latitude: Number,
    longitude: Number,
    distance: Number,
    description: String
}
```

or

```javascript
null
```

Only one destination shall ever be returned.

---

# Options

Support

```javascript
{
    query: String,

    language: "auto" | ISO language code,

    maxDistance: Number,

    maxResults: Number
}
```

Defaults

```javascript
{
    language: "auto",
    maxDistance: 250000,
    maxResults: 1
}
```

The library should ignore unsupported options without failing.

---

# Functional Requirements

The library shall

1. Receive a coordinate.

2. Receive a natural-language query.

3. Detect or use the selected language.

4. Normalize the query.

5. Convert it into OpenStreetMap search semantics.

6. Generate one or more optimized Overpass queries.

7. Search nearby locations.

8. Rank all candidates.

9. Return exactly one best result.

---

# Search Provider

Use **Overpass API** as the only search provider.

Do not use

- Google Places
- Mapbox
- HERE
- TomTom
- Nominatim
- OpenRouteService
- Any commercial API

Provider-specific logic must be isolated.

Architecture

```
POIProvider

└── OverpassProvider
```

Future providers should be easy to add.

---

# Search Radius Strategy

Search progressively larger radii.

Start from 250 meters, than progressively larger radii by factor of two.
Stop immediately after finding a sufficiently confident candidate. Stop
also when options.maxDistance is exceeded.

Return `null` if nothing suitable exists within the maximum distance.

---

# Natural Language Processing

Users should never need to know OpenStreetMap tags.

Examples

"K grocery"

↓

K-Market

K-Supermarket

K-Citymarket

---

"S grocery"

↓

Sale

Alepa

S-market

Prisma

---

"coffee"

↓

amenity=cafe

shop=coffee

---

"pharmacy"

↓

amenity=pharmacy

---

"hospital"

↓

amenity=hospital

---

"library"

↓

amenity=library

---

"train station"

↓

railway=station

---

"bus station"

↓

amenity=bus_station

---

"post office"

↓

amenity=post_office

---

"ATM"

↓

amenity=atm

---

"McDonalds"

↓

McDonald's

---

The translation logic must be data-driven.

Never hardcode mappings inside business logic.

---

# Multilingual Support

Support at least

- English
- Finnish
- Swedish
- German

The architecture must allow adding new languages without modifying parser logic.

Each language should consist only of a dictionary.

---

# Knowledge Base

Implement a reusable knowledge base.

Example

```javascript
{
    "coffee": {
        tags: [
            { amenity: "cafe" },
            { shop: "coffee" }
        ]
    },

    "train station": {
        tags: [
            { railway: "station" }
        ]
    },

    "k grocery": {
        brands: [
            "K-Market",
            "K-Supermarket",
            "K-Citymarket"
        ]
    },

    "r-kioski": {
        brands: [
            "R-kioski"
        ]
    }
}
```

The knowledge base should be

- multilingual
- versionable
- configurable
- extensible
- independent of search implementation

---

# Overpass Query Builder

Generate optimized Overpass queries.

Prefer structured OSM tags over free-text search.

Use

- amenity
- shop
- railway
- tourism
- leisure
- office
- healthcare
- public_transport

For brand searches use

- brand
- operator
- network
- name
- brand:wikidata
- brand:wikipedia

Generate as few HTTP requests as possible.

---

# Candidate Ranking

Multiple candidates may be returned.

Rank them by

1. Exact brand match

2. Exact category match

3. Name similarity

4. Metadata completeness

5. Distance

Return only the highest ranked candidate.

---

# Distance

Calculate distance using the Haversine formula.

Return meters.

No routing.

No navigation.

No estimated travel time.

---

# Returned Description

Return a concise human-readable description.

Examples

- K-Market Hovinsaari
- McDonald's Kotka
- Kotka Railway Station
- R-kioski Kotkansaari

Append street name if available.

---

# Performance

Implement

- request timeout
- AbortController
- retry
- exponential backoff
- browser cache
- configurable cache lifetime

Terminate search immediately after a high-confidence candidate has been found.

Avoid unnecessary Overpass requests.

---

# Error Handling

Gracefully handle

- timeout
- network failure
- malformed response
- provider unavailable
- rate limiting
- invalid coordinates
- invalid query
- empty results

Never throw uncaught exceptions.

Return

```javascript
null
```

for all recoverable failures.

---

# Project Structure

```
src/

    findNearest.js

    providers/
        OverpassProvider.js

    query/
        QueryNormalizer.js
        LanguageDetector.js
        SynonymDictionary.js
        KnowledgeBase.js

    overpass/
        QueryBuilder.js

    ranking/
        ResultRanker.js

    geo/
        DistanceCalculator.js

    cache/
        Cache.js

    config/
        Configuration.js

    utils/

tests/
```

Each module should have one responsibility.

Follow SOLID principles.

---

# Configuration

Allow configuring

- search radius sequence
- timeout
- retries
- cache duration
- confidence threshold
- language
- maximum search distance

without code modifications.

---

# Testing

Generate

- unit tests
- integration tests
- multilingual tests
- ranking tests
- timeout tests
- retry tests
- cache tests
- mock Overpass server

Target high code coverage.

---

# Documentation

Document

- architecture
- public API
- search algorithm
- language normalization
- knowledge base
- Overpass query generation
- ranking algorithm
- OpenStreetMap tagging strategy
- performance considerations
- limitations
- extending categories
- extending languages

---

# Code Quality

The implementation should be

- production ready
- modular
- lightweight
- dependency-minimal
- maintainable
- well documented
- thoroughly tested
- easy to extend

Avoid duplicate logic.

Prefer readability over cleverness.

---

# Deliverables

Produce

1. Complete source code.
2. Folder structure.
3. Configuration files.
4. Unit tests.
5. Integration tests.
6. Mock Overpass server.
7. Example React application.
8. API documentation.
9. Architecture documentation.
10. Performance analysis.
11. Suggestions for future improvements.

---

# Overall Goal

Create an open-source JavaScript library that enables developers to find the nearest Point of Interest with a single, intuitive function call:

```javascript
const poi = await findNearest(location, {
    query: "coffee"
});
```

The library should hide all OpenStreetMap and Overpass complexity, require no API keys, use only free and public geospatial data, support multiple languages, and return the single most probable nearby destination with minimal latency and high confidence.

