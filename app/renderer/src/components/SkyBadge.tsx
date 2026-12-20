import { useEffect, useState } from 'react';
import type { GeoPoint } from '../../../shared/types';
import { isDaytime, moonPhase } from '../services/sky';

const SunIcon = ({ size }: { size: number }) => (
  <svg width={size} height={size} viewBox="-50 -50 100 100" aria-label="Daytime">
    <defs>
      <radialGradient id="sun-glow">
        <stop offset="0%" stopColor="#fff3b0" />
        <stop offset="60%" stopColor="#ffd166" />
        <stop offset="100%" stopColor="#ffb703" />
      </radialGradient>
    </defs>
    {Array.from({ length: 12 }, (_, i) => (
      <line
        key={i}
        y1={-30}
        y2={-44}
        stroke="#ffd166"
        strokeWidth="5"
        strokeLinecap="round"
        transform={`rotate(${i * 30})`}
      />
    ))}
    <circle r="22" fill="url(#sun-glow)" />
  </svg>
);

// Moon drawn with its real current phase (as seen from the northern hemisphere).
const MoonIcon = ({ size, phase }: { size: number; phase: number }) => {
  const r = 30;
  const waxing = phase < 0.5;
  const crescent = phase < 0.25 || phase > 0.75;
  const rx = Math.abs(Math.cos(2 * Math.PI * phase)) * r;
  const outerSweep = waxing ? 1 : 0;
  const innerSweep = waxing ? (crescent ? 0 : 1) : crescent ? 1 : 0;
  const lit = `M 0 ${-r} A ${r} ${r} 0 0 ${outerSweep} 0 ${r} A ${rx} ${r} 0 0 ${innerSweep} 0 ${-r} Z`;
  return (
    <svg width={size} height={size} viewBox="-50 -50 100 100" aria-label="Nighttime">
      <circle r={r + 8} fill="rgba(200,215,255,0.08)" />
      <circle r={r} fill="#2a3142" />
      <path d={lit} fill="#f1f3e0" />
      <circle r={r} fill="none" stroke="rgba(241,243,224,0.35)" strokeWidth="1" />
      {[
        [-16, -40, 1.6],
        [36, -30, 1.2],
        [40, 22, 1.4],
        [-40, 30, 1.1]
      ].map(([x, y, s], i) => (
        <circle key={i} cx={x} cy={y} r={s} fill="#ffffff" opacity="0.8" />
      ))}
    </svg>
  );
};

export function SkyBadge({ home, size = 110 }: { home: GeoPoint; size?: number }) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  return isDaytime(home.lat, home.lon, now) ? <SunIcon size={size} /> : <MoonIcon size={size} phase={moonPhase(now)} />;
}
