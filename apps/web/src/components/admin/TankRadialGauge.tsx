"use client";

/**
 * Reference-inspired tick-mark arc gauge with hero percentage readout
 * (mirrors panel 3 "One value, exact steps" aesthetic).
 */
export function TankRadialGauge({
  value,
  label = "FLEET AVG LEVEL",
  sublabel,
  size = 220,
}: {
  value: number;
  label?: string;
  sublabel?: string;
  size?: number;
}) {
  const clamped = Math.max(0, Math.min(100, value));
  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.4;
  const totalTicks = 44;
  const startAngle = -215;
  const endAngle = 35;
  const sweep = endAngle - startAngle;
  const activeAngle = startAngle + (sweep * clamped) / 100;
  const rad = (deg: number) => (deg * Math.PI) / 180;

  return (
    <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <defs>
          <linearGradient id="amberArc" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#D98D32" />
            <stop offset="60%" stopColor="#F5B461" />
            <stop offset="100%" stopColor="#FFD08A" />
          </linearGradient>
        </defs>

        {/* Tick marks */}
        {Array.from({ length: totalTicks }).map((_, i) => {
          const angle = startAngle + (sweep * i) / (totalTicks - 1);
          const isLit = angle <= activeAngle;
          const x1 = cx + (r - 12) * Math.cos(rad(angle));
          const y1 = cy + (r - 12) * Math.sin(rad(angle));
          const x2 = cx + (r - 4) * Math.cos(rad(angle));
          const y2 = cy + (r - 4) * Math.sin(rad(angle));
          return (
            <line
              key={i}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={isLit ? "#F5B461" : "rgba(255,255,255,0.14)"}
              strokeWidth={i % 4 === 0 ? 2.2 : 1.2}
              strokeLinecap="round"
            />
          );
        })}

        {/* Active indicator knob */}
        <circle
          cx={cx + r * Math.cos(rad(activeAngle))}
          cy={cy + r * Math.sin(rad(activeAngle))}
          r={6}
          fill="#FFD08A"
          stroke="#141210"
          strokeWidth={2.5}
        />
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
        <span className="text-4xl font-bold tracking-tight text-ink-primary">
          {Math.round(clamped)}%
        </span>
        <span className="text-[10px] uppercase tracking-[0.2em] text-ambercore-400 font-semibold mt-1">
          {label}
        </span>
        {sublabel && <span className="text-[11px] text-ink-muted mt-0.5 font-mono">{sublabel}</span>}
      </div>
    </div>
  );
}
