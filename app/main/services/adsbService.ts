import type { AircraftSnapshot, GeoPoint } from '../../shared/types';
import { lookupRoutes } from './routeService';

const ROUTE_LOOKUP_LIMIT = 30;

const distanceSq = (a: GeoPoint, b: GeoPoint): number => {
  const dLat = a.lat - b.lat;
  const dLon = (a.lon - b.lon) * Math.cos((a.lat * Math.PI) / 180);
  return dLat * dLat + dLon * dLon;
};

type AdsbResponse = {
  ac?: Array<{
    hex?: string;
    flight?: string;
    lat?: number;
    lon?: number;
    alt_baro?: number | string;
    gs?: number;
    track?: number;
  }>;
  now?: number;
};

const toNumber = (value: unknown): number | undefined => {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : undefined;
  }
  return undefined;
};

const fetchWithTimeout = async (url: string, timeoutMs: number): Promise<Response> => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' }
    });
  } finally {
    clearTimeout(timer);
  }
};

const KM_PER_NM = 1.852;
const MAX_RADIUS_NM = 250;

export const fetchAdsbSnapshot = async (center: GeoPoint, radiusKm: number): Promise<AircraftSnapshot[]> => {
  const radiusNm = Math.max(1, Math.min(MAX_RADIUS_NM, Math.round(radiusKm / KM_PER_NM)));
  // adsb.fi open data (https://adsb.fi): free for personal use, 1 request/second.
  // adsb.lol is only a fallback: it allows just 500 requests/day per internet connection.
  const candidates = [
    `https://opendata.adsb.fi/api/v3/lat/${center.lat}/lon/${center.lon}/dist/${radiusNm}`,
    `https://api.adsb.lol/v2/point/${center.lat}/${center.lon}/${radiusNm}`
  ];

  let response: Response | undefined;
  for (const endpoint of candidates) {
    try {
      const next = await fetchWithTimeout(endpoint, 7000);
      if (next.ok) {
        response = next;
        break;
      }
    } catch {
      // Try the next provider.
    }
  }

  if (!response) {
    throw new Error('Flight data request failed for all providers');
  }

  const payload = (await response.json()) as AdsbResponse;
  // `now` is milliseconds on adsb.fi and seconds on some other providers.
  const nowMs = payload.now ? (payload.now > 1e12 ? payload.now : payload.now * 1000) : Date.now();

  const aircraft = (payload.ac ?? [])
    .map((item): AircraftSnapshot | undefined => {
      if (!item.hex || typeof item.lat !== 'number' || typeof item.lon !== 'number') return undefined;
      return {
        id: item.hex,
        callsign: item.flight?.trim() || undefined,
        lat: item.lat,
        lon: item.lon,
        altitudeFt: toNumber(item.alt_baro),
        onGround: item.alt_baro === 'ground',
        headingDeg: toNumber(item.track),
        groundSpeedKt: toNumber(item.gs),
        timestampMs: nowMs
      };
    })
    .filter((item): item is AircraftSnapshot => item !== undefined);

  // Look up departure/arrival airports for the closest planes (the ones actually shown).
  const nearest = aircraft
    .filter((item) => item.callsign)
    .sort((a, b) => distanceSq(center, a) - distanceSq(center, b))
    .slice(0, ROUTE_LOOKUP_LIMIT);
  if (nearest.length > 0) {
    const routes = await lookupRoutes(
      nearest.map((item) => ({ callsign: item.callsign as string, lat: item.lat, lon: item.lon }))
    );
    for (const item of nearest) {
      const route = routes.get(item.callsign as string);
      if (route) item.route = route;
    }
  }

  return aircraft;
};
