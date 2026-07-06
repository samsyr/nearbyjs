# NearbyJS demo app

A minimal, dependency-installed demo of [NearbyJS](https://github.com/samsyr/nearbyjs).
It is intentionally separate from the library source: `nearbyjs` is pulled in
as a normal npm dependency, exactly as any other project would consume it.

## Run

```bash
npm install
npm start        # serves this folder; open the printed URL
```

## Use

- **Home coordinates** — starting point (default `60.256969, 25.066412`).
- **Geolocation search** — type a query ("coffee", "apteekki", "K grocery");
  the search runs automatically when you pause typing, on Enter, or via the
  **Search** button.
- **Search button** — doubles as the state indicator: green and enabled when
  a search can be started, gray and disabled while one is running.
- **Query parameters** (side panel) — every `findNearest` option, prefilled
  with the library defaults; edit them to see the effect on the next search.

No build step: the browser loads `nearbyjs` from `node_modules` via an
import map.
