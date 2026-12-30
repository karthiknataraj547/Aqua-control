"use client";

export interface ChartPoint {
  label: string;
  value: number;
}

export function TelemetryChart({
  data,
  unit = "",
  color = "#F5B461",
  kind = "area",
  height = 220,
}: {
  data: ChartPoint[];
  unit?: string;
  color?: string;
  kind?: "area" | "bar";
  height?: number;
}) {
  if (data.length === 0) {
    return (
      <div className="flex items-center justify-center text-xs text-ink-muted" style={{ height }}>
        No telemetry samples in selected range.
      </div>
    );
  }

  const w = 640;
  const h = height;
  const padX = 34;
  const padY = 20;
  const maxVal = Math.max(...data.map((d) => d.value), 1);
  const innerW = w - padX * 2;
  const innerH = h - padY * 2 - 14;

  const coords = data.map((d, i) => {
    const x = padX + (innerW * i) / Math.max(data.length - 1, 1);
    const y = padY + innerH - (d.value / maxVal) * innerH;
    return { x, y, ...d };
  });

  const linePath = coords.map((p, i) => `${i === 0 ? "M" : "L"}${p.x},${p.y}`).join(" ");
  const areaPath = `${linePath} L${coords[coords.length - 1].x},${padY + innerH} L${coords[0].x},${padY + innerH} Z`;
  const gradId = `grad-${color.replace(/[^a-zA-Z0-9]/g, "")}`;

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-auto overflow-visible">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.34" />
          <stop offset="100%" stopColor={color} stopOpacity="0.02" />
        </linearGradient>
      </defs>

      {[0, 0.25, 0.5, 0.75, 1].map((t) => {
        const y = padY + innerH - t * innerH;
        return (
          <g key={t}>
            <line
              x1={padX}
              y1={y}
              x2={w - padX}
              y2={y}
              stroke="rgba(255,255,255,0.06)"
              strokeDasharray="4 4"
            />
            <text
              x={padX - 6}
              y={y + 3}
              textAnchor="end"
              fill="#7A736B"
              fontSize="10"
              fontFamily="JetBrains Mono, monospace"
            >
              {Math.round(maxVal * t)}
              {unit}
            </text>
          </g>
        );
      })}

      {kind === "area" ? (
        <>
          <path d={areaPath} fill={`url(#${gradId})`} />
          <path d={linePath} fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          {coords.map((p) => (
            <circle key={p.label} cx={p.x} cy={p.y} r="3.2" fill={color} stroke="#141210" strokeWidth="1.5" />
          ))}
        </>
      ) : (
        coords.map((p) => {
          const bw = Math.max(8, innerW / data.length - 10);
          const bh = Math.max(2, padY + innerH - p.y);
          return (
            <rect
              key={p.label}
              x={p.x - bw / 2}
              y={p.y}
              width={bw}
              height={bh}
              rx={5}
              fill={color}
              fillOpacity="0.82"
            />
          );
        })
      )}

      {coords.map((p, idx) =>
        idx % Math.ceil(coords.length / 6) === 0 || idx === coords.length - 1 ? (
          <text
            key={`lbl-${p.label}`}
            x={p.x}
            y={h - 6}
            textAnchor="middle"
            fill="#A39E96"
            fontSize="10"
            fontFamily="JetBrains Mono, monospace"
          >
            {p.label}
          </text>
        ) : null
      )}
    </svg>
  );
}
