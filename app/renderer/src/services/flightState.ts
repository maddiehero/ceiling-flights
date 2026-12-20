import type { AircraftSnapshot, FlightRoute } from '../../../shared/types';

export type Track = {
  id: string;
  name: string;
  prevLat: number;
  prevLon: number;
  targetLat: number;
  targetLon: number;
  updatedAtMs: number;
  headingDeg: number;
  altitudeFt?: number;
  route?: FlightRoute;
};

export type FlightTrackMap = Map<string, Track>;

type FlightFeature = {
  type: 'Feature';
  geometry: { type: 'Point'; coordinates: [number, number] };
  properties: { id: string; name: string; heading: number; altitude: number };
};

type FlightFeatureCollection = {
  type: 'FeatureCollection';
  features: FlightFeature[];
};

const normalizeIdLabel = (id: string): string => `HEX ${id.replace(/^~/, '').toUpperCase()}`;

const resolveDisplayName = (aircraft: AircraftSnapshot): string => {
  const callsign = aircraft.callsign?.trim();
  return callsign && callsign.length > 0 ? callsign : normalizeIdLabel(aircraft.id);
};

export const applySnapshot = (tracks: FlightTrackMap, snapshot: AircraftSnapshot[], nowMs: number): void => {
  const nextIds = new Set<string>();

  for (const aircraft of snapshot) {
    nextIds.add(aircraft.id);
    const existing = tracks.get(aircraft.id);
    if (!existing) {
      tracks.set(aircraft.id, {
        id: aircraft.id,
        name: resolveDisplayName(aircraft),
        prevLat: aircraft.lat,
        prevLon: aircraft.lon,
        targetLat: aircraft.lat,
        targetLon: aircraft.lon,
        updatedAtMs: nowMs,
        headingDeg: aircraft.headingDeg ?? 0,
        altitudeFt: aircraft.altitudeFt,
        route: aircraft.route
      });
      continue;
    }

    existing.prevLat = existing.targetLat;
    existing.prevLon = existing.targetLon;
    existing.targetLat = aircraft.lat;
    existing.targetLon = aircraft.lon;
    existing.name = resolveDisplayName(aircraft);
    existing.updatedAtMs = nowMs;
    if (aircraft.headingDeg !== undefined) existing.headingDeg = aircraft.headingDeg;
    existing.altitudeFt = aircraft.altitudeFt;
    // Keep the last known route if a later lookup is temporarily missing.
    if (aircraft.route) existing.route = aircraft.route;
  }

  for (const id of tracks.keys()) {
    if (!nextIds.has(id)) {
      tracks.delete(id);
    }
  }
};

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

export const interpolatePosition = (track: Track, nowMs: number, pollMs: number): { lat: number; lon: number } => {
  const t = Math.max(0, Math.min(1, (nowMs - track.updatedAtMs) / pollMs));
  return { lat: lerp(track.prevLat, track.targetLat, t), lon: lerp(track.prevLon, track.targetLon, t) };
};

export const buildFeatureCollection = (
  tracks: FlightTrackMap,
  nowMs: number,
  pollMs: number
): FlightFeatureCollection => {
  const features: FlightFeature[] = [];

  for (const track of tracks.values()) {
    const { lat, lon } = interpolatePosition(track, nowMs, pollMs);

    features.push({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [lon, lat] },
      properties: {
        id: track.id,
        name: track.name,
        heading: track.headingDeg,
        altitude: track.altitudeFt ?? 0
      }
    });
  }

  return {
    type: 'FeatureCollection',
    features
  };
};
