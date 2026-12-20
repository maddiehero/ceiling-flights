// North-up compass rose. The map is always drawn with north at the top (bearing 0).
export function Compass({ size = 120 }: { size?: number }) {
  const ticks = Array.from({ length: 16 }, (_, i) => i * 22.5);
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
          transform={`rotate(${deg})`}
        />
      ))}
      {/* Needle: red points north */}
      <polygon points="0,-38 7,0 -7,0" fill="#ff5c5c" />
      <polygon points="0,38 7,0 -7,0" fill="#e8ecf2" />
      <circle r="3.5" fill="#0c0f16" stroke="#e8ecf2" strokeWidth="1.5" />
      {(
        [
          ['N', 0, -26, '#ff5c5c'],
          ['E', 27, 1, '#e8ecf2'],
          ['S', 0, 28, '#e8ecf2'],
          ['W', -27, 1, '#e8ecf2']
        ] as const
      ).map(([label, x, y, color]) => (
        <text
          key={label}
          x={x}
          y={y}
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
      ))}
    </svg>
  );
}
