/**
 * NearbyJS demo app.
 *
 * Deliberately independent of the library source: NearbyJS is consumed as an
 * installed npm dependency (see package.json) through the import map in
 * index.html, exactly as another project would use it.
 *
 * Run:  npm install && npm start   (then open the printed URL)
 */
import { findNearest, DEFAULT_CONFIG } from "nearbyjs";

// ---- Query parameter panel, generated from data --------------------------

const PARAMETERS = [
  { key: "language", label: "language", type: "select", options: ["auto", "en", "fi", "sv", "de"] },
  { key: "maxDistance", label: "maxDistance (m)", type: "number" },
  { key: "maxResults", label: "maxResults", type: "number" },
  { key: "initialRadius", label: "initialRadius (m)", type: "number" },
  { key: "radiusMultiplier", label: "radiusMultiplier", type: "number", step: "0.1" },
  { key: "timeout", label: "timeout (ms)", type: "number" },
  { key: "retries", label: "retries", type: "number" },
  { key: "retryDelay", label: "retryDelay (ms)", type: "number" },
  { key: "cacheTtl", label: "cacheTtl (ms)", type: "number" },
  { key: "confidenceThreshold", label: "confidenceThreshold", type: "number", step: "0.05" },
  { key: "minimumConfidence", label: "minimumConfidence", type: "number", step: "0.05" },
  { key: "candidateLimit", label: "candidateLimit", type: "number" },
];

const paramsContainer = document.querySelector("#params");
const paramInputs = new Map();

for (const parameter of PARAMETERS) {
  const label = document.createElement("label");
  label.append(parameter.label);

  let input;
  if (parameter.type === "select") {
    input = document.createElement("select");
    for (const value of parameter.options) {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = value;
      input.append(option);
    }
    input.value = DEFAULT_CONFIG[parameter.key];
  } else {
    input = document.createElement("input");
    input.type = "number";
    if (parameter.step) input.step = parameter.step;
    input.value = DEFAULT_CONFIG[parameter.key];
  }
  paramInputs.set(parameter.key, { input, type: parameter.type });
  label.append(input);
  paramsContainer.append(label);
}

function readOptions() {
  const options = {};
  for (const [key, { input, type }] of paramInputs) {
    if (type === "select") {
      options[key] = input.value;
    } else {
      const value = Number(input.value);
      if (Number.isFinite(value)) options[key] = value; // invalid → library default
    }
  }
  return options;
}

// ---- Search ---------------------------------------------------------------

const form = document.querySelector("#search-form");
const coordinatesInput = document.querySelector("#coordinates");
const queryInput = document.querySelector("#query");
const searchButton = document.querySelector("#search-button");
const status = document.querySelector("#status");
const resultCard = document.querySelector("#result");
const resultDescription = document.querySelector("#result-description");
const resultDistance = document.querySelector("#result-distance");
const resultLink = document.querySelector("#result-link");

let abortController = null;
let debounceTimer = null;

// The Search button is the primary indicator of search state:
// enabled + green = ready to search, disabled + gray = search in progress.
function setSearching(isSearching) {
  searchButton.disabled = isSearching;
}

function parseCoordinates(text) {
  const [latitude, longitude] = String(text).split(",").map((part) => Number(part.trim()));
  const valid =
    Number.isFinite(latitude) && Number.isFinite(longitude) &&
    Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180;
  return valid ? { latitude, longitude } : null;
}

function formatDistance(meters) {
  return meters >= 1000 ? `${(meters / 1000).toFixed(1)} km` : `${meters} m`;
}

async function search() {
  abortController?.abort();

  const location = parseCoordinates(coordinatesInput.value);
  const query = queryInput.value.trim();
  resultCard.classList.add("hidden");

  if (!location) {
    setSearching(false); // nothing started — stay (or return to) ready
    status.textContent = 'Invalid home coordinates — expected "latitude, longitude".';
    return;
  }
  if (!query) {
    setSearching(false);
    status.textContent = "Type a search above — it runs automatically.";
    return;
  }

  const controller = new AbortController();
  abortController = controller;
  setSearching(true);
  status.textContent = `Searching for “${query}”…`;
  const started = Date.now();

  // findNearest never throws — failures resolve to null — so the button is
  // always re-enabled below once this (still-current) search completes.
  const poi = await findNearest(location, { query, signal: controller.signal, ...readOptions() });
  if (controller.signal.aborted) return; // superseded — the newer search owns the button state

  setSearching(false);
  const elapsed = ((Date.now() - started) / 1000).toFixed(1);
  if (poi) {
    status.textContent = `Found in ${elapsed} s:`;
    resultDescription.textContent = poi.description;
    resultDistance.textContent = `${formatDistance(poi.distance)} away (straight line)`;
    resultLink.textContent = `${poi.latitude.toFixed(5)}, ${poi.longitude.toFixed(5)} on OpenStreetMap`;
    resultLink.href = `https://www.openstreetmap.org/?mlat=${poi.latitude}&mlon=${poi.longitude}#map=17/${poi.latitude}/${poi.longitude}`;
    resultCard.classList.remove("hidden");
  } else {
    status.textContent = `No match for “${query}” (${elapsed} s). Try another query or raise maxDistance.`;
  }
}

// Search automatically once typing pauses; Enter searches immediately.
// The pause is deliberately long and short fragments are skipped: every
// search costs the public Overpass server several requests, and bursts
// trigger its per-IP rate limiter (HTTP 429).
queryInput.addEventListener("input", () => {
  clearTimeout(debounceTimer);
  if (queryInput.value.trim().length < 3) return;
  debounceTimer = setTimeout(search, 1500);
});
form.addEventListener("submit", (event) => {
  event.preventDefault();
  clearTimeout(debounceTimer);
  search();
});
