// Small astronomy helpers (accurate to well under a degree — plenty to pick sun vs moon).
const RAD = Math.PI / 180;
const J2000_MS = Date.UTC(2000, 0, 1, 12);
const DAY_MS = 86_400_000;

/** Sun elevation above the horizon in degrees for a place and time. */
export const sunElevationDeg = (lat: number, lon: number, date: Date): number => {
  const d = (date.getTime() - J2000_MS) / DAY_MS;
  const g = (357.529 + 0.98560028 * d) * RAD; // mean anomaly
  const q = 280.459 + 0.98564736 * d; // mean longitude
  const L = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD; // ecliptic longitude
  const e = (23.439 - 0.00000036 * d) * RAD; // obliquity
  const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L));
  const dec = Math.asin(Math.sin(e) * Math.sin(L));
  const gmstDeg = 280.46061837 + 360.98564736629 * d;
  const hourAngle = (gmstDeg + lon) * RAD - ra;
  const phi = lat * RAD;
  return Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(hourAngle)) / RAD;
};

/** True from sunrise to sunset (sun's upper edge above the horizon, with refraction). */
export const isDaytime = (lat: number, lon: number, date: Date): boolean => sunElevationDeg(lat, lon, date) > -0.833;

const SYNODIC_MONTH_DAYS = 29.530588853;
const KNOWN_NEW_MOON_MS = Date.UTC(2000, 0, 6, 18, 14);

/** Moon phase: 0 = new, 0.25 = first quarter, 0.5 = full, 0.75 = last quarter. */
export const moonPhase = (date: Date): number => {
  const days = (date.getTime() - KNOWN_NEW_MOON_MS) / DAY_MS;
  const phase = (days / SYNODIC_MONTH_DAYS) % 1;
  return phase < 0 ? phase + 1 : phase;
};
