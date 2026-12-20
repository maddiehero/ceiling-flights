import type { FlightRoute, RouteAirport } from '../../shared/types';

// adsb.lol route lookup (data from vradarserver/standing-data).
// Response shape: see https://github.com/adsblol/api (src/adsb_api/utils/provider.py).
const ROUTESET_URL = 'https://api.adsb.lol/api/0/routeset';
const FOUND_TTL_MS = 20 * 60 * 1000;
const MISSING_TTL_MS = 2 * 60 * 1000;
const MAX_BATCH = 100;

type ApiAirport = { icao?: string; iata?: string; name?: string; location?: string };
type ApiRoute = {
  callsign?: string;
  airline_code?: string;
  airport_codes?: string;
  plausible?: boolean;
  _airports?: ApiAirport[];
};

type CacheEntry = { route: FlightRoute | undefined; expiresAtMs: number };
const cache = new Map<string, CacheEntry>();

const toAirport = (airport: ApiAirport | undefined): RouteAirport | undefined => {
  if (!airport) return undefined;
  const code = airport.iata || airport.icao || '';
  const city = airport.location || airport.name || code;
  if (!city) return undefined;
  return { code, city };
};

export const parseRoute = (item: ApiRoute): FlightRoute | undefined => {
  if (!item.airport_codes || item.airport_codes === 'unknown') return undefined;
  // Routes are stored per callsign and can be stale; skip ones that don't match the plane's position.
  if (item.plausible === false) return undefined;
  const airports = item._airports ?? [];
  if (airports.length < 2) return undefined;
  const airlineIcao =
    item.airline_code && item.airline_code !== 'unknown' ? item.airline_code.toUpperCase() : undefined;
  return {
    airlineIcao,
    from: toAirport(airports[0]),
    to: toAirport(airports[airports.length - 1])
  };
};

export const lookupRoutes = async (
  planes: Array<{ callsign: string; lat: number; lon: number }>
): Promise<Map<string, FlightRoute | undefined>> => {
  const nowMs = Date.now();
  const result = new Map<string, FlightRoute | undefined>();
  const toFetch: typeof planes = [];

  for (const plane of planes) {
    const cached = cache.get(plane.callsign);
    if (cached && cached.expiresAtMs > nowMs) {
      result.set(plane.callsign, cached.route);
    } else {
      toFetch.push(plane);
    }
  }

  if (toFetch.length === 0) return result;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);
  try {
    const response = await fetch(ROUTESET_URL, {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        planes: toFetch.slice(0, MAX_BATCH).map((p) => ({ callsign: p.callsign, lat: p.lat, lng: p.lon }))
      })
    });
    if (!response.ok) return result;
    const payload = (await response.json()) as ApiRoute[];
    for (const item of Array.isArray(payload) ? payload : []) {
      if (!item.callsign) continue;
      const route = parseRoute(item);
      cache.set(item.callsign, { route, expiresAtMs: nowMs + (route ? FOUND_TTL_MS : MISSING_TTL_MS) });
      result.set(item.callsign, route);
    }
  } catch {
    // Routes are a nice-to-have; planes still show without them.
  } finally {
    clearTimeout(timer);
  }
  return result;
};
