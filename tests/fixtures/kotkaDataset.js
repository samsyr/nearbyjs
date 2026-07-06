/**
 * Synthetic OSM dataset around Kotka, Finland, used by the mock Overpass
 * server in integration tests. Approximate straight-line distances from
 * ORIGIN are noted per element.
 */

export const ORIGIN = Object.freeze({ latitude: 60.4664, longitude: 26.9458 });

export const KOTKA_ELEMENTS = [
  {
    type: "node",
    id: 1001,
    lat: 60.4673,
    lon: 26.9458,
    // ~100 m
    tags: {
      amenity: "cafe",
      name: "Café Vausti",
      "addr:street": "Satamakatu",
    },
  },
  {
    type: "node",
    id: 1002,
    lat: 60.47,
    lon: 26.95,
    // ~460 m
    tags: {
      amenity: "cafe",
      name: "Café Aurora",
      opening_hours: "Mo-Fr 08:00-18:00",
    },
  },
  {
    type: "node",
    id: 1003,
    lat: 60.469,
    lon: 26.942,
    // ~360 m
    tags: {
      amenity: "pharmacy",
      name: "Kotkan I apteekki",
      "addr:street": "Keskuskatu",
      "addr:housenumber": "9",
      opening_hours: "Mo-Fr 09:00-19:00",
    },
  },
  {
    type: "node",
    id: 1004,
    lat: 60.4685,
    lon: 26.948,
    // ~260 m — closer than K-Market, must lose the "K grocery" brand search
    tags: {
      shop: "supermarket",
      brand: "Lidl",
      name: "Lidl Kotka",
    },
  },
  {
    type: "node",
    id: 1005,
    lat: 60.479,
    lon: 26.941,
    // ~1.4 km
    tags: {
      shop: "supermarket",
      brand: "K-Market",
      name: "K-Market Hovinsaari",
      "addr:street": "Ruukinkatu",
    },
  },
  {
    type: "node",
    id: 1006,
    lat: 60.464,
    lon: 26.943,
    // ~310 m
    tags: {
      shop: "supermarket",
      brand: "S-market",
      name: "S-market Kotkansaari",
    },
  },
  {
    type: "node",
    id: 1007,
    lat: 60.498,
    lon: 26.966,
    // ~3.7 km
    tags: {
      shop: "supermarket",
      brand: "Prisma",
      name: "Prisma Kotka",
      "addr:street": "Kauppakeskuksenkatu",
    },
  },
  {
    type: "node",
    id: 1008,
    lat: 60.467,
    lon: 26.944,
    // ~120 m
    tags: {
      shop: "kiosk",
      brand: "R-kioski",
      name: "R-kioski Kotkansaari",
    },
  },
  {
    type: "node",
    id: 1009,
    lat: 60.5148,
    lon: 26.972,
    // ~5.6 km
    tags: {
      amenity: "fast_food",
      brand: "McDonald's",
      name: "McDonald's Kotka",
      "addr:street": "Jumalniementie",
    },
  },
  {
    type: "way",
    id: 2001,
    center: { lat: 60.474, lon: 26.928 },
    // ~1.3 km — way with center coordinate, exercises center parsing
    tags: {
      railway: "station",
      name: "Kotkan rautatieasema",
    },
  },
];
