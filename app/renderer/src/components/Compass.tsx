// Compass rose. In the ceiling view it turns with the ceiling rotation and is mirrored
// (east on the left), matching the sky when you look up.
export function Compass({
  size = 120,
  rotationDeg = 0,
  mirrored = false
}: {
  size?: number;
  rotationDeg?: number;
  mirrored?: boolean;
}) {
  const ticks = Array.from({ length: 16 }, (_, i) => i * 22.5);
  const screenAngle = (compassDeg: number) => (mirrored ? -compassDeg : compassDeg) + rotationDeg;
  const at = (compassDeg: number, radius: number) => {
    const a = (screenAngle(compassDeg) * Math.PI) / 180;
    return { x: Math.sin(a) * radius, y: -Math.cos(a) * radius };
  };
  return (
    <svg width={size} height={size} viewBox="-60 -60 120 120" aria-label="Compass">
      <circle r="56" fill="rgba(12,15,22,0.72)" stroke="rgba(255,255,255,0.25)" strokeWidth="1.5" />
      {ticks.map((deg) => (
        <line
          key={deg}
          y1={-52}
          y2={deg % 90 === 0 ? -44 : -48}
          stroke="rgba(255,255,255,0.45)"
          strokeWidth={deg % 90 === 0 ? 2 : 1}
          transform={`rotate(${screenAngle(deg)})`}
        />
      ))}
      {/* Needle: red points north */}
      <g transform={`rotate(${screenAngle(0)})`}>
        <polygon points="0,-38 7,0 -7,0" fill="#ff5c5c" />
        <polygon points="0,38 7,0 -7,0" fill="#e8ecf2" />
      </g>
      <circle r="3.5" fill="#0c0f16" stroke="#e8ecf2" strokeWidth="1.5" />
      {(
        [
          ['N', 0, '#ff5c5c'],
          ['E', 90, '#e8ecf2'],
          ['S', 180, '#e8ecf2'],
          ['W', 270, '#e8ecf2']
        ] as const
      ).map(([label, deg, color]) => {
        const p = at(deg, 27);
        return (
          <text
            key={label}
            x={p.x}
            y={p.y + 1}
            fill={color}
            fontSize="13"
            fontWeight="700"
            fontFamily="system-ui, sans-serif"
            textAnchor="middle"
            dominantBaseline="middle"
            style={{ paintOrder: 'stroke' }}
            stroke="#0c0f16"
            strokeWidth="3"
          >
            {label}
          </text>
        );
      })}
    </svg>
  );
}
