import { describe, expect, it } from 'vitest';
import { projectToCeiling, skySpot, type CeilingView } from '../renderer/src/services/skyProjection';

const home = { lat: 40.0, lon: -75.0 };
const view: CeilingView = { width: 1000, height: 800, rotationDeg: 0, edgeDeg: 60, mirrored: true };

describe('skySpot', () => {
  it('a plane right above is straight up', () => {
    const spot = skySpot(home, 40.0, -75.0, 30000);
    expect(spot?.elevationDeg).toBeCloseTo(90, 5);
  });

  it('a plane 10 km north at 10 km height is 45 degrees up, due north', () => {
    const spot = skySpot(home, 40.0 + 10 / 111.2, -75.0, 10 / 0.0003048);
    expect(spot?.bearingDeg).toBeCloseTo(0, 0);
    expect(spot?.elevationDeg).toBeCloseTo(45, 0);
  });

  it('planes beyond the horizon or on the ground are hidden', () => {
    expect(skySpot(home, 40.0, -70.0, 10000)).toBeNull(); // ~425 km away, low
    expect(skySpot(home, 40.01, -75.0, 0)).toBeNull();
  });
});

describe('projectToCeiling', () => {
  it('straight up is the centre', () => {
    const p = projectToCeiling({ bearingDeg: 123, elevationDeg: 90 }, view);
    expect(p.x).toBeCloseTo(500);
    expect(p.y).toBeCloseTo(400);
  });

  it('north is up, and east is on the LEFT like the real sky', () => {
    const north = projectToCeiling({ bearingDeg: 0, elevationDeg: 60 }, view);
    expect(north.y).toBeLessThan(400);
    expect(north.x).toBeCloseTo(500);
    const east = projectToCeiling({ bearingDeg: 90, elevationDeg: 60 }, view);
    expect(east.x).toBeLessThan(500);
    expect(east.y).toBeCloseTo(400);
  });

  it('a plane at the edge angle lands on the edge of the shorter side', () => {
    const p = projectToCeiling({ bearingDeg: 0, elevationDeg: 30 }, view); // 60 deg from straight up
    expect(p.y).toBeCloseTo(0 + 28, 0); // pinned at the margin
    expect(p.offscreen).toBe(true);
  });

  it('rotation turns north', () => {
    const p = projectToCeiling({ bearingDeg: 0, elevationDeg: 60 }, { ...view, rotationDeg: 90 });
    expect(p.x).toBeGreaterThan(500);
    expect(p.y).toBeCloseTo(400);
  });
});
