import { useEffect, useRef } from 'react';
import type { AircraftSnapshot, GeoPoint } from '../../../shared/types';
import { applySnapshot, interpolatePosition, type FlightTrackMap } from '../services/flightState';
import { projectToCeiling, screenAngleDeg, skySpot, type CeilingView } from '../services/skyProjection';
import { FlightLabels } from '../map/flightLabels';
import { PLANE_PATH } from '../map/planeIcon';

type Props = {
  home: GeoPoint;
  snapshot: AircraftSnapshot[];
  pollMs: number;
  rotationDeg: number;
  edgeDeg: number;
  onSnapshotRendered?: () => void;
};

const RAD = Math.PI / 180;
const PLANE_PATH_2D = typeof Path2D !== 'undefined' ? new Path2D(PLANE_PATH) : null;
// Planes lower than this in the sky are left out (they'd be far off the edge of any ceiling).
const MIN_ELEVATION_DEG = 8;

// Same colours as the map: low = warm yellow, high = cool blue.
const altitudeColor = (ft: number): string => {
  const mix = (a: number[], b: number[], t: number) =>
    `rgb(${a.map((v, i) => Math.round(v + ((b[i] as number) - v) * t)).join(',')})`;
  const yellow = [255, 209, 102];
  const white = [255, 255, 255];
  const blue = [124, 198, 255];
  if (ft <= 10000) return mix(yellow, white, Math.max(0, ft) / 10000);
  return mix(white, blue, Math.min(1, (ft - 10000) / 25000));
};

// Fixed pseudo-random stars so they don't jump around.
const STARS = Array.from({ length: 220 }, (_, i) => {
  const r = (n: number) => {
    const x = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453;
    return x - Math.floor(x);
  };
  return { x: r(1), y: r(2), size: 0.4 + r(3) * 1.3, alpha: 0.25 + r(4) * 0.6 };
});

export function SkyView({ home, snapshot, pollMs, rotationDeg, edgeDeg, onSnapshotRendered }: Props) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const tracksRef = useRef<FlightTrackMap>(new Map());
  const labelsRef = useRef<FlightLabels | null>(null);
  const propsRef = useRef({ home, pollMs, rotationDeg, edgeDeg });
  const pendingRenderedRef = useRef(false);
  const onRenderedRef = useRef(onSnapshotRendered);

  propsRef.current = { home, pollMs, rotationDeg, edgeDeg };
  onRenderedRef.current = onSnapshotRendered;

  useEffect(() => {
    applySnapshot(tracksRef.current, snapshot, Date.now());
    pendingRenderedRef.current = true;
  }, [snapshot]);

  useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    if (!root || !canvas) return;
    const labels = new FlightLabels(root);
    labelsRef.current = labels;
    let raf = 0;

    const draw = () => {
      raf = requestAnimationFrame(draw);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const { home: h, pollMs: poll, rotationDeg: rot, edgeDeg: edge } = propsRef.current;
      const dpr = window.devicePixelRatio || 1;
      const width = root.clientWidth;
      const height = root.clientHeight;
      if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const view: CeilingView = { width, height, rotationDeg: rot, edgeDeg: edge, mirrored: true };
      const cx = width / 2;
      const cy = height / 2;
      const scale = Math.min(cx, cy) / Math.tan(edge * RAD);

      // Night sky background.
      const bg = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.hypot(cx, cy));
      bg.addColorStop(0, '#0d1a33');
      bg.addColorStop(1, '#03050b');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);
      for (const star of STARS) {
        ctx.globalAlpha = star.alpha;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(star.x * width, star.y * height, star.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Rings: how high up in the sky (angle above the horizon).
      ctx.font = '600 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const elevation of [75, 60, 45, 30, 15]) {
        const r = Math.tan((90 - elevation) * RAD) * scale;
        if (r > Math.hypot(cx, cy)) continue;
        ctx.strokeStyle = 'rgba(160, 190, 255, 0.16)';
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 6]);
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(160, 190, 255, 0.4)';
        ctx.fillText(`${elevation}°`, cx + 4 + r * Math.SQRT1_2, cy + 4 + r * Math.SQRT1_2);
      }

      // Straight-up marker.
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx - 8, cy);
      ctx.lineTo(cx + 8, cy);
      ctx.moveTo(cx, cy - 8);
      ctx.lineTo(cx, cy + 8);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fillText('straight up', cx, cy + 20);

      // Compass letters around the edge (east is on the left when you look up).
      ctx.font = '700 18px system-ui, sans-serif';
      for (const [letter, deg] of [
        ['N', 0],
        ['E', 90],
        ['S', 180],
        ['W', 270]
      ] as const) {
        const a = screenAngleDeg(deg, view) * RAD;
        const rx = cx - 22;
        const ry = cy - 22;
        const t = 1 / Math.max(Math.abs(Math.sin(a)) / rx, Math.abs(Math.cos(a)) / ry);
        ctx.fillStyle = letter === 'N' ? '#ff6b6b' : 'rgba(232,236,242,0.75)';
        ctx.fillText(letter, cx + Math.sin(a) * t, cy - Math.cos(a) * t);
      }

      // Planes.
      const now = Date.now();
      const spots = new Map<string, { x: number; y: number; offscreen: boolean; elevation: number }>();
      for (const track of tracksRef.current.values()) {
        const { lat, lon } = interpolatePosition(track, now, poll);
        const spot = skySpot(h, lat, lon, track.altitudeFt ?? 0);
        if (!spot || spot.elevationDeg < MIN_ELEVATION_DEG) continue;
        const p = projectToCeiling(spot, view);
        spots.set(track.id, { ...p, elevation: spot.elevationDeg });
        if (!PLANE_PATH_2D) continue;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(screenAngleDeg(track.headingDeg, view) * RAD);
        // Planes overhead look bigger, like real ones do.
        const size = p.offscreen ? 22 : 24 + 14 * (spot.elevationDeg / 90);
        ctx.scale(size / 24, size / 24);
        ctx.translate(-11.5, -12);
        ctx.globalAlpha = p.offscreen ? 0.5 : 1;
        ctx.shadowColor = 'rgba(0,0,0,0.8)';
        ctx.shadowBlur = 6;
        ctx.fillStyle = altitudeColor(track.altitudeFt ?? 0);
        ctx.fill(PLANE_PATH_2D);
        ctx.restore();
      }

      labels.update(
        (track) => {
          const p = spots.get(track.id);
          // Planes higher in the sky get their label first.
          return p ? { x: p.x, y: p.y, dimmed: p.offscreen, priority: p.elevation } : null;
        },
        tracksRef.current,
        now,
        poll
      );

      if (pendingRenderedRef.current) {
        pendingRenderedRef.current = false;
        onRenderedRef.current?.();
      }
    };

    raf = requestAnimationFrame(draw);
    const tracks = tracksRef.current;
    return () => {
      cancelAnimationFrame(raf);
      labels.destroy();
      labelsRef.current = null;
      tracks.clear();
    };
  }, []);

  return (
    <div ref={rootRef} style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden' }}>
      <canvas ref={canvasRef} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />
    </div>
  );
}
