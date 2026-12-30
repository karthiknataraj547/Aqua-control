"use client";

import { useState } from "react";
import { TopBar } from "@/components/admin/TopBar";
import { TelemetryChart } from "@/components/admin/TelemetryChart";
import { PREVIEW_HOURLY_LEVEL } from "@/lib/preview-data";

const RANGES = ["1h", "6h", "24h", "7d", "30d", "3m", "6m", "1y"];

export default function AdminTelemetryPage() {
  const [range, setRange] = useState("24h");

  return (
    <>
      <TopBar
        title="Telemetry Explorer"
        subtitle="TimescaleDB compressed hypertables retaining 400 days of historical sensor data (>= 365 days SLA)."
      />
      <main className="p-7 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {RANGES.map((r) => (
              <button
                key={r}
                onClick={() => setRange(r)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-mono font-medium border transition ${
                  range === r
                    ? "aqua-amber-btn border-transparent"
                    : "bg-white/[0.04] border-white/[0.08] text-ink-secondary hover:text-ink-primary"
                }`}
              >
                {r}
              </button>
            ))}
          </div>
          <span className="text-[11px] font-mono text-ink-muted">
            Policy: 7d compress · 400d retention
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="aqua-card p-6">
            <h2 className="text-sm font-semibold mb-1">Water Level (%) — {range}</h2>
            <p className="text-xs text-ink-muted mb-4">Time-bucketed ultrasonic sensor readings</p>
            <TelemetryChart
              data={PREVIEW_HOURLY_LEVEL.map((p) => ({ label: p.label, value: p.level }))}
              unit="%"
              color="#38BDF8"
            />
          </div>
          <div className="aqua-card p-6">
            <h2 className="text-sm font-semibold mb-1">Daily Consumption (L) — {range}</h2>
            <p className="text-xs text-ink-muted mb-4">Geometry-calibrated outflow delta</p>
            <TelemetryChart
              data={PREVIEW_HOURLY_LEVEL.map((p) => ({ label: p.label, value: p.consumption }))}
              unit="L"
              color="#F5B461"
              kind="bar"
            />
          </div>
        </div>

        <div className="aqua-card p-6">
          <h2 className="text-sm font-semibold mb-1">Water Quality / TDS (ppm) — {range}</h2>
          <p className="text-xs text-ink-muted mb-4">Temperature-compensated analog TDS readings (mg/L)</p>
          <TelemetryChart
            data={PREVIEW_HOURLY_LEVEL.map((p) => ({ label: p.label, value: p.tds }))}
            color="#34D399"
          />
        </div>
      </main>
    </>
  );
}
