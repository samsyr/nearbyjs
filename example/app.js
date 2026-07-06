/**
 * Example React application for NearbyJS.
 *
 * Serve the repository root with any static file server and open /example/:
 *
 *     npx serve .          # or: python3 -m http.server
 *
 * React is loaded from a CDN via the import map in index.html, so no build
 * step is required. The library itself is imported straight from ../src.
 */
import { createElement as h, useCallback, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { findNearest } from "../src/index.js";

const PRESETS = ["coffee", "pharmacy", "K grocery", "R-kioski", "train station", "mäkkäri"];
const LANGUAGES = ["auto", "en", "fi", "sv", "de"];

// Kotka, Finland — a pleasant default with plenty of OSM coverage.
const DEFAULT_LOCATION = { latitude: 60.4664, longitude: 26.9458 };

function formatDistance(meters) {
  return meters >= 1000 ? `${(meters / 1000).toFixed(1)} km` : `${meters} m`;
}

function App() {
  const [latitude, setLatitude] = useState(String(DEFAULT_LOCATION.latitude));
  const [longitude, setLongitude] = useState(String(DEFAULT_LOCATION.longitude));
  const [query, setQuery] = useState("coffee");
  const [language, setLanguage] = useState("auto");
  const [status, setStatus] = useState("idle"); // idle | loading | done
  const [result, setResult] = useState(null);
  const abortRef = useRef(null);

  const search = useCallback(
    async (searchQuery) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setStatus("loading");
      const poi = await findNearest(
        { latitude: Number(latitude), longitude: Number(longitude) },
        { query: searchQuery, language, signal: controller.signal },
      );
      if (controller.signal.aborted) return;
      setResult(poi);
      setStatus("done");
    },
    [latitude, longitude, language],
  );

  const useMyLocation = useCallback(() => {
    navigator.geolocation?.getCurrentPosition((position) => {
      setLatitude(position.coords.latitude.toFixed(6));
      setLongitude(position.coords.longitude.toFixed(6));
    });
  }, []);

  return h(
    "main",
    null,
    h("h1", null, "NearbyJS"),
    h(
      "p",
      { className: "tagline" },
      "Find the single best nearby point of interest — OpenStreetMap data, no API keys.",
    ),
    h(
      "form",
      {
        onSubmit: (event) => {
          event.preventDefault();
          if (query.trim()) search(query);
        },
      },
      h(
        "div",
        { className: "row" },
        h(
          "label",
          null,
          "Latitude",
          h("input", {
            value: latitude,
            onChange: (event) => setLatitude(event.target.value),
            inputMode: "decimal",
          }),
        ),
        h(
          "label",
          null,
          "Longitude",
          h("input", {
            value: longitude,
            onChange: (event) => setLongitude(event.target.value),
            inputMode: "decimal",
          }),
        ),
      ),
      h(
        "button",
        { type: "button", className: "link", onClick: useMyLocation },
        "Use my location",
      ),
      h(
        "div",
        { className: "row" },
        h(
          "label",
          null,
          "Query",
          h("input", {
            value: query,
            onChange: (event) => setQuery(event.target.value),
            placeholder: 'e.g. "coffee", "apteekki", "K grocery"',
          }),
        ),
        h(
          "label",
          null,
          "Language",
          h(
            "select",
            { value: language, onChange: (event) => setLanguage(event.target.value) },
            LANGUAGES.map((code) => h("option", { key: code, value: code }, code)),
          ),
        ),
      ),
      h(
        "div",
        { className: "presets" },
        PRESETS.map((preset) =>
          h(
            "button",
            {
              key: preset,
              type: "button",
              onClick: () => {
                setQuery(preset);
                search(preset);
              },
            },
            preset,
          ),
        ),
      ),
      h(
        "button",
        { type: "submit", className: "primary", disabled: status === "loading" },
        status === "loading" ? "Searching…" : "Find nearest",
      ),
    ),
    status === "done" && result &&
      h(
        "div",
        { className: "card" },
        h("h2", null, result.description),
        h("p", { className: "meta" }, `${formatDistance(result.distance)} away (straight line)`),
        h(
          "p",
          { className: "meta" },
          h(
            "a",
            {
              href: `https://www.openstreetmap.org/?mlat=${result.latitude}&mlon=${result.longitude}#map=17/${result.latitude}/${result.longitude}`,
              target: "_blank",
              rel: "noreferrer",
            },
            `${result.latitude.toFixed(5)}, ${result.longitude.toFixed(5)} on OpenStreetMap`,
          ),
        ),
      ),
    status === "done" && !result &&
      h(
        "div",
        { className: "card" },
        h("p", { className: "empty" }, "Nothing found — try another query or a larger area."),
      ),
  );
}

createRoot(document.getElementById("root")).render(h(App));
