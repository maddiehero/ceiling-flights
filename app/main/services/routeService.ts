import type { FlightRoute, RouteAirport } from '../../shared/types';

// Routes and airports from Virtual Radar Server standing data (CC0):
// https://github.com/vradarserver/standing-data
// Files are fetched once per airline / airport group and cached, so there is no per-flight API call.
const DATA_BASE = 'https://raw.githubusercontent.com/vradarserver/standing-data/main';
const FILE_TTL_MS = 12 * 60 * 60 * 1000;
const FAILED_FILE_TTL_MS = 10 * 60 * 1000;
// A route is only shown if the plane is near the straight (great-circle) line between its airports,
// because a callsign can be reused for a different route than the one on file.
const MAX_OFF_ROUTE_KM = 150;
const EARTH_RADIUS_KM = 6371;

type Airport = { code: string; city: string; lat: number; lon: number };
type CsvFile<T> = { rows: Map<string, T>; expiresAtMs: number };

const routeFiles = new Map<string, Promise<CsvFile<string>>>();
const airportFiles = new Map<string, Promise<CsvFile<Airport>>>();

// Minimal CSV line parser (handles quoted fields with commas and "" escapes).
export const parseCsvLine = (line: string): string[] => {
  const out: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        quoted = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      quoted = true;
    } else if (ch === ',') {
      out.push(field);
      field = '';
    } else {
      field += ch;
    }
  }
  out.push(field);
  return out;
};

const fetchText = async (url: string): Promise<string | undefined> => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch(url, { signal: controller.signal });
    return response.ok ? await response.text() : undefined;
  } catch {
    return undefined;
  } finally {
    clearTimeout(timer);
  }
};

const loadCached = <T>(
  cache: Map<string, Promise<CsvFile<T>>>,
  key: string,
  url: string,
  parseRow: (cols: string[]) => [string, T] | undefined
): Promise<CsvFile<T>> => {
  const existing = cache.get(key);
  if (existing) return existing;
  const promise = (async () => {
    const text = await fetchText(url);
    const rows = new Map<string, T>();
    if (text) {
      for (const line of text.replace(/^\uFEFF/, '').split(/\r?\n/).slice(1)) {
        if (!line) continue;
        const parsed = parseRow(parseCsvLine(line));
        if (parsed) rows.set(parsed[0], parsed[1]);
      }
    }
    const file = { rows, expiresAtMs: Date.now() + (text ? FILE_TTL_MS : FAILED_FILE_TTL_MS) };
    setTimeout(() => cache.delete(key), file.expiresAtMs - Date.now()).unref?.();
    return file;
  })();
  cache.set(key, promise);
  return promise;
};

// routes/schema-01/U/UAL-all.csv  columns: Callsign,Code,Number,AirlineCode,AirportCodes
const getRouteAirportCodes = async (callsign: string, airlineIcao: string): Promise<string[] | undefined> => {
  const file = await loadCached(
    routeFiles,
    airlineIcao,
    `${DATA_BASE}/routes/schema-01/${airlineIcao[0]}/${airlineIcao}-all.csv`,
    (cols) => (cols[0] && cols[4] ? [cols[0], cols[4]] : undefined)
  );
  const codes = file.rows.get(callsign);
  return codes ? codes.split('-').filter(Boolean) : undefined;
};

// airports/schema-01/K/KO.csv  columns: Code,Name,ICAO,IATA,Location,CountryISO2,Latitude,Longitude,AltitudeFeet
const getAirport = async (code: string): Promise<Airport | undefined> => {
  if (code.length < 2) return undefined;
  const prefix = code.slice(0, 2).toUpperCase();
  const file = await loadCached(
    airportFiles,
    prefix,
    `${DATA_BASE}/airports/schema-01/${prefix[0]}/${prefix}.csv`,
    (cols) => {
      const lat = Number(cols[6]);
      const lon = Number(cols[7]);
      if (!cols[0] || !Number.isFinite(lat) || !Number.isFinite(lon)) return undefined;
      return [cols[0], { code: cols[3] || cols[2] || cols[0], city: cols[4] || cols[1] || cols[0], lat, lon }];
    }
  );
  return file.rows.get(code);
};

const toRad = (deg: number) => (deg * Math.PI) / 180;

const angularDistance = (aLat: number, aLon: number, bLat: number, bLon: number): number => {
  const dLat = toRad(bLat - aLat);
  const dLon = toRad(bLon - aLon);
  const q = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLon / 2) ** 2;
  return 2 * Math.atan2(Math.sqrt(q), Math.sqrt(1 - q));
};

const initialBearing = (aLat: number, aLon: number, bLat: number, bLon: number): number => {
  const y = Math.sin(toRad(bLon - aLon)) * Math.cos(toRad(bLat));
  const x =
    Math.cos(toRad(aLat)) * Math.sin(toRad(bLat)) -
    Math.sin(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.cos(toRad(bLon - aLon));
  return Math.atan2(y, x);
};

/** True if the point lies within MAX_OFF_ROUTE_KM of the great-circle segment from a to b. */
export const isOnLeg = (lat: number, lon: number, a: Airport, b: Airport): boolean => {
  const d13 = angularDistance(a.lat, a.lon, lat, lon);
  const legLength = angularDistance(a.lat, a.lon, b.lat, b.lon);
  const crossTrack = Math.asin(
    Math.sin(d13) * Math.sin(initialBearing(a.lat, a.lon, lat, lon) - initialBearing(a.lat, a.lon, b.lat, b.lon))
  );
  const alongTrack = Math.acos(Math.max(-1, Math.min(1, Math.cos(d13) / Math.cos(crossTrack))));
  const slack = MAX_OFF_ROUTE_KM / EARTH_RADIUS_KM;
  if (Math.abs(crossTrack) > slack) return false;
  // Point is "behind" the start if the bearing to it points away from the leg.
  if (d13 > slack && Math.cos(initialBearing(a.lat, a.lon, lat, lon) - initialBearing(a.lat, a.lon, b.lat, b.lon)) < 0) {
    return false;
  }
  return alongTrack <= legLength + slack;
};

const toRouteAirport = (airport: Airport): RouteAirport => ({ code: airport.code, city: airport.city });

export const findRoute = async (callsign: string, lat: number, lon: number): Promise<FlightRoute | undefined> => {
  const match = /^([A-Z]{3})\d/.exec(callsign);
  if (!match) return undefined;
  const airlineIcao = match[1] as string;
  const codes = await getRouteAirportCodes(callsign, airlineIcao);
  if (!codes || codes.length < 2) return undefined;
  const airports = await Promise.all(codes.map(getAirport));
  for (let i = 0; i < airports.length - 1; i++) {
    const from = airports[i];
    const to = airports[i + 1];
    if (from && to && isOnLeg(lat, lon, from, to)) {
      return { airlineIcao, from: toRouteAirport(from), to: toRouteAirport(to) };
    }
  }
  return undefined;
};

/** Looks up routes, but never waits longer than maxWaitMs: slow lookups finish in the background
 * (their files get cached) and show up on a later poll. */
export const lookupRoutes = async (
  planes: Array<{ callsign: string; lat: number; lon: number }>,
  maxWaitMs = 1500
): Promise<Map<string, FlightRoute | undefined>> => {
  const result = new Map<string, FlightRoute | undefined>();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, maxWaitMs);
  });
  const all = Promise.all(
    planes.map(async (plane) => {
      try {
        result.set(plane.callsign, await findRoute(plane.callsign, plane.lat, plane.lon));
      } catch {
        // Routes are a nice-to-have; planes still show without them.
      }
    })
  );
  await Promise.race([all, timeout]);
  clearTimeout(timer);
  return new Map(result);
};
