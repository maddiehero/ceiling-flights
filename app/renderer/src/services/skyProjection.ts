import type { GeoPoint } from '../../../shared/types';

const EARTH_RADIUS_KM = 6371;
const KM_PER_FT = 0.0003048;
const RAD = Math.PI / 180;

export type SkySpot = {
  /** Compass direction from home to the plane, degrees clockwise from north. */
  bearingDeg: number;
  /** Ground distance from home in km. */
  distanceKm: number;
  /** Angle above the horizon in degrees (90 = straight up). */
  elevationDeg: number;
};

/** Where a plane is in the sky as seen from home (with a simple Earth-curvature correction). */
export const skySpot = (home: GeoPoint, lat: number, lon: number, altitudeFt: number): SkySpot | null => {
  const dLat = (lat - home.lat) * RAD;
  const dLon = (lon - home.lon) * RAD;
  const q =
    Math.sin(dLat / 2) ** 2 + Math.cos(home.lat * RAD) * Math.cos(lat * RAD) * Math.sin(dLon / 2) ** 2;
  const distanceKm = 2 * EARTH_RADIUS_KM * Math.atan2(Math.sqrt(q), Math.sqrt(1 - q));
  // The ground curves away, so far planes look lower than their altitude suggests.
  const heightKm = altitudeFt * KM_PER_FT - (distanceKm * distanceKm) / (2 * EARTH_RADIUS_KM);
  if (heightKm <= 0) return null; // below the horizon (or on the ground)

  const y = Math.sin(dLon) * Math.cos(lat * RAD);
  const x =
    Math.cos(home.lat * RAD) * Math.sin(lat * RAD) - Math.sin(home.lat * RAD) * Math.cos(lat * RAD) * Math.cos(dLon);
  const bearingDeg = ((Math.atan2(y, x) / RAD) % 360 + 360) % 360;
  const elevationDeg = Math.atan2(heightKm, distanceKm) / RAD;
  return { bearingDeg, distanceKm, elevationDeg };
};

export type CeilingView = {
  width: number;
  height: number;
  /** Where north points on screen, degrees clockwise from the top. */
  rotationDeg: number;
  /** Angle from straight up that lands on the edge of the view (half the shorter side). */
  edgeDeg: number;
  /** Looking up flips east and west compared with a map. */
  mirrored: boolean;
};

/** Screen angle (clockwise from the top) for a compass direction or heading. */
export const screenAngleDeg = (compassDeg: number, view: CeilingView): number =>
  (view.mirrored ? -compassDeg : compassDeg) + view.rotationDeg;

/**
 * Projects a sky direction onto a flat ceiling above you (like AR): straight up is the centre and
 * the distance from the centre grows with tan(angle from straight up).
 */
export const projectToCeiling = (
  spot: Pick<SkySpot, 'bearingDeg' | 'elevationDeg'>,
  view: CeilingView
): { x: number; y: number; offscreen: boolean } => {
  const cx = view.width / 2;
  const cy = view.height / 2;
  const scale = Math.min(cx, cy) / Math.tan(view.edgeDeg * RAD);
  const zenith = Math.min(89, 90 - spot.elevationDeg);
  const r = Math.tan(zenith * RAD) * scale;
  const a = screenAngleDeg(spot.bearingDeg, view) * RAD;
  let dx = Math.sin(a) * r;
  let dy = -Math.cos(a) * r;

  // Keep planes that are past the edge pinned to the edge, so you can see which way they are.
  const margin = 28;
  const maxX = cx - margin;
  const maxY = cy - margin;
  const over = Math.max(Math.abs(dx) / maxX, Math.abs(dy) / maxY);
  const offscreen = over > 1;
  if (offscreen) {
    dx /= over;
    dy /= over;
  }
  return { x: cx + dx, y: cy + dy, offscreen };
};
