import { haversineDistance } from "../../src/geo/DistanceCalculator.js";

/**
 * In-process mock of the Overpass API.
 *
 * Exposes a fetch-compatible function that parses the Overpass QL sent by
 * the library (around-radius + tag/regex clauses) and answers from a static
 * element dataset. Failure modes (HTTP status, hanging request, malformed
 * body) can be queued to exercise retry/timeout/error handling.
 */
export class MockOverpassServer {
  /**
   * @param {{elements?: object[], latency?: number}} [options]
   */
  constructor({ elements = [], latency = 0 } = {}) {
    this.elements = elements;
    this.latency = latency;
    /** @type {Array<{url: string, query: string}>} */
    this.requests = [];
    /** @type {Array<{type: string, status?: number}>} */
    this.behaviors = [];
    this.fetch = this.fetch.bind(this);
  }

  get requestCount() {
    return this.requests.length;
  }

  /** Queue `times` responses with the given HTTP status. */
  failNextWith(status, times = 1) {
    for (let i = 0; i < times; i += 1) this.behaviors.push({ type: "status", status });
  }

  /** Queue `times` requests that hang until the AbortSignal fires. */
  timeoutNext(times = 1) {
    for (let i = 0; i < times; i += 1) this.behaviors.push({ type: "hang" });
  }

  /** Queue `times` responses whose body is not valid JSON. */
  malformedNext(times = 1) {
    for (let i = 0; i < times; i += 1) this.behaviors.push({ type: "malformed" });
  }

  async fetch(url, init = {}) {
    const query = decodeBody(init.body);
    this.requests.push({ url: String(url), query });

    const behavior = this.behaviors.shift();
    if (behavior?.type === "hang") {
      return hangUntilAborted(init.signal);
    }
    if (this.latency > 0) {
      await sleep(this.latency, init.signal);
    }
    if (behavior?.type === "status") {
      return jsonResponse(behavior.status, {});
    }
    if (behavior?.type === "malformed") {
      return {
        ok: true,
        status: 200,
        json: async () => {
          throw new SyntaxError("Unexpected token < in JSON");
        },
      };
    }

    const elements = this.#evaluate(query);
    return jsonResponse(200, { version: 0.6, elements });
  }

  #evaluate(query) {
    const statements = parseStatements(query);
    const limit = parseLimit(query);
    const seen = new Set();
    const matched = [];

    for (const element of this.elements) {
      for (const statement of statements) {
        if (!withinRadius(element, statement)) continue;
        if (!statement.clauses.every((clause) => matchClause(element.tags ?? {}, clause))) continue;
        const id = `${element.type}/${element.id}`;
        if (!seen.has(id)) {
          seen.add(id);
          matched.push(structuredClone(element));
        }
        break;
      }
      if (matched.length >= limit) break;
    }
    return matched;
  }
}

function decodeBody(body) {
  const raw = String(body ?? "");
  return raw.startsWith("data=") ? decodeURIComponent(raw.slice(5)) : raw;
}

// nwr["key"(=|~)"value"(,i)?]...(around:radius,lat,lon);
const STATEMENT_PATTERN =
  /nwr((?:\["(?:[^"\\]|\\.)*"(?:=|~)"(?:[^"\\]|\\.)*"(?:,i)?\])+)\(around:([\d.]+),(-?[\d.]+),(-?[\d.]+)\)/g;
const CLAUSE_PATTERN = /\["((?:[^"\\]|\\.)*)"(=|~)"((?:[^"\\]|\\.)*)"(,i)?\]/g;

function parseStatements(query) {
  const statements = [];
  for (const match of query.matchAll(STATEMENT_PATTERN)) {
    const [, selectors, radius, lat, lon] = match;
    const clauses = [];
    for (const clause of selectors.matchAll(CLAUSE_PATTERN)) {
      clauses.push({
        key: unescapeQl(clause[1]),
        operator: clause[2],
        value: unescapeQl(clause[3]),
        caseInsensitive: Boolean(clause[4]),
      });
    }
    statements.push({
      radius: Number(radius),
      latitude: Number(lat),
      longitude: Number(lon),
      clauses,
    });
  }
  return statements;
}

function parseLimit(query) {
  const match = query.match(/\bout\b[^;]*?(\d+)\s*;/);
  return match ? Number(match[1]) : Infinity;
}

function unescapeQl(value) {
  return value.replace(/\\(.)/g, "$1");
}

function matchClause(tags, clause) {
  const actual = tags[clause.key];
  if (clause.operator === "=") return actual === clause.value;
  if (actual == null) return false;
  return new RegExp(clause.value, clause.caseInsensitive ? "i" : "").test(actual);
}

function withinRadius(element, statement) {
  const latitude = element.lat ?? element.center?.lat;
  const longitude = element.lon ?? element.center?.lon;
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return true; // let the parser drop it
  const distance = haversineDistance(
    { latitude: statement.latitude, longitude: statement.longitude },
    { latitude, longitude },
  );
  return distance <= statement.radius;
}

function jsonResponse(status, payload) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => payload,
  };
}

function hangUntilAborted(signal) {
  return new Promise((_, reject) => {
    const abort = () => reject(new DOMException("The operation was aborted.", "AbortError"));
    if (signal?.aborted) abort();
    else signal?.addEventListener("abort", abort, { once: true });
  });
}

function sleep(milliseconds, signal) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, milliseconds);
    signal?.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        reject(new DOMException("The operation was aborted.", "AbortError"));
      },
      { once: true },
    );
  });
}
