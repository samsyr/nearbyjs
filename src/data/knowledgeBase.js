/**
 * Default knowledge base: language-independent POI concepts.
 *
 * Each concept maps a canonical key to OSM search semantics:
 *   - `tags`:   structured OSM tag filters (preferred — fast, precise)
 *   - `brands`: brand names, matched against brand / operator / name
 *   - `label`:  human-readable fallback label for unnamed POIs
 *
 * Keys are normalized on load (lower-case, hyphens -> spaces), so they can
 * be written naturally here. Localized words that lead to these concepts
 * live in src/data/languages/ — this file is language-independent.
 *
 * This is plain data by design: business logic never hardcodes mappings.
 * Pass a custom KnowledgeBase instance to findNearest() to replace or
 * extend it without touching library code.
 */
export default {
  version: "1.0.0",
  concepts: {
    // ---- Generic categories --------------------------------------------
    coffee: {
      label: "Café",
      tags: [{ amenity: "cafe" }, { shop: "coffee" }],
    },
    pharmacy: {
      label: "Pharmacy",
      tags: [{ amenity: "pharmacy" }, { healthcare: "pharmacy" }],
    },
    hospital: {
      label: "Hospital",
      tags: [{ amenity: "hospital" }, { healthcare: "hospital" }],
    },
    clinic: {
      label: "Clinic",
      tags: [{ amenity: "clinic" }, { healthcare: "clinic" }],
    },
    doctor: {
      label: "Doctor",
      tags: [{ amenity: "doctors" }, { healthcare: "doctor" }],
    },
    dentist: {
      label: "Dentist",
      tags: [{ amenity: "dentist" }],
    },
    library: {
      label: "Library",
      tags: [{ amenity: "library" }],
    },
    "train station": {
      label: "Train station",
      tags: [{ railway: "station" }],
    },
    "bus station": {
      label: "Bus station",
      tags: [{ amenity: "bus_station" }],
    },
    "bus stop": {
      label: "Bus stop",
      tags: [{ highway: "bus_stop" }],
    },
    "post office": {
      label: "Post office",
      tags: [{ amenity: "post_office" }],
    },
    atm: {
      label: "ATM",
      tags: [{ amenity: "atm" }],
    },
    bank: {
      label: "Bank",
      tags: [{ amenity: "bank" }],
    },
    grocery: {
      label: "Grocery store",
      tags: [{ shop: "supermarket" }, { shop: "convenience" }],
    },
    kiosk: {
      label: "Kiosk",
      tags: [{ shop: "kiosk" }],
    },
    bakery: {
      label: "Bakery",
      tags: [{ shop: "bakery" }],
    },
    restaurant: {
      label: "Restaurant",
      tags: [{ amenity: "restaurant" }],
    },
    "fast food": {
      label: "Fast food",
      tags: [{ amenity: "fast_food" }],
    },
    fuel: {
      label: "Fuel station",
      tags: [{ amenity: "fuel" }],
    },
    hotel: {
      label: "Hotel",
      tags: [{ tourism: "hotel" }],
    },
    parking: {
      label: "Parking",
      tags: [{ amenity: "parking" }],
    },

    // ---- Brand families -------------------------------------------------
    "k grocery": {
      label: "K grocery store",
      brands: ["K-Market", "K-Supermarket", "K-Citymarket"],
      tags: [{ shop: "supermarket" }, { shop: "convenience" }],
    },
    "s grocery": {
      label: "S grocery store",
      brands: ["Sale", "Alepa", "S-market", "Prisma"],
      tags: [{ shop: "supermarket" }, { shop: "convenience" }],
    },
    "r-kioski": {
      label: "R-kioski",
      brands: ["R-kioski"],
      tags: [{ shop: "kiosk" }],
    },
    mcdonalds: {
      label: "McDonald's",
      brands: ["McDonald's"],
      tags: [{ amenity: "fast_food" }],
    },
    "burger king": {
      label: "Burger King",
      brands: ["Burger King"],
      tags: [{ amenity: "fast_food" }],
    },
    hesburger: {
      label: "Hesburger",
      brands: ["Hesburger"],
      tags: [{ amenity: "fast_food" }],
    },
  },
};
