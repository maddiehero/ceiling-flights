import { describe, expect, it } from 'vitest';
import { isDaytime, moonPhase, sunElevationDeg } from '../renderer/src/services/sky';

describe('sky', () => {
  it('sun is high at solar noon near the equator at equinox', () => {
    // 2024-03-20 ~12:07 UTC, lon 0: sun nearly overhead at the equator.
    expect(sunElevationDeg(0, 0, new Date(Date.UTC(2024, 2, 20, 12, 7)))).toBeGreaterThan(88);
  });

  it('day and night in New York', () => {
    expect(isDaytime(40.71, -74.0, new Date(Date.UTC(2024, 5, 21, 17, 0)))).toBe(true); // 1pm EDT
    expect(isDaytime(40.71, -74.0, new Date(Date.UTC(2024, 5, 21, 6, 0)))).toBe(false); // 2am EDT
  });

  it('moon phase matches known full and new moons', () => {
    const fresh = moonPhase(new Date(Date.UTC(2024, 3, 8, 18, 21))); // new moon (eclipse)
    expect(Math.min(fresh, 1 - fresh)).toBeLessThan(0.02);
    const full = moonPhase(new Date(Date.UTC(2024, 8, 18, 2, 34))); // full moon
    expect(Math.abs(full - 0.5)).toBeLessThan(0.03);
  });
});
