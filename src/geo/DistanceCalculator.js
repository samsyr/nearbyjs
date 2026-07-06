/**
 * Great-circle distance calculations. No routing, no travel time —
 * straight-line ("as the crow flies") distance only, per the library spec.
 */

const EARTH_RADIUS_METERS = 6371008.8; // mean Earth radius (IUGG)

const toRadians = (degrees) => (degrees * Math.PI) / 180;

/**
 * Haversine distance between two coordinates, in meters.
 *
 * @param {{latitude: number, longitude: number}} from
 * @param {{latitude: number, longitude: number}} to
 * @returns {number} distance in meters
 */
export function haversineDistance(from, to) {
  const latitude1 = toRadians(from.latitude);
  const latitude2 = toRadians(to.latitude);
  const deltaLatitude = toRadians(to.latitude - from.latitude);
  const deltaLongitude = toRadians(to.longitude - from.longitude);

  const a =
    Math.sin(deltaLatitude / 2) ** 2 +
    Math.cos(latitude1) * Math.cos(latitude2) * Math.sin(deltaLongitude / 2) ** 2;

  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.min(1, Math.sqrt(a)));
}

/**
 * Validate a location object: finite numbers within WGS84 bounds.
 *
 * @param {unknown} location
 * @returns {boolean}
 */
export function isValidLocation(location) {
  return (
    location != null &&
    typeof location === "object" &&
    Number.isFinite(location.latitude) &&
    Number.isFinite(location.longitude) &&
    Math.abs(location.latitude) <= 90 &&
    Math.abs(location.longitude) <= 180
  );
}
