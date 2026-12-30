"use client";

import { useState } from "react";
import { Minus, Plus, ShieldCheck } from "lucide-react";
import { TopBar } from "@/components/admin/TopBar";

export default function AdminAutomationPage() {
  const [startPct, setStartPct] = useState(25);
  const [stopPct, setStopPct] = useState(90);
  const [maxRuntime, setMaxRuntime] = useState(45);
  const [minRest, setMinRest] = useState(15);

  return (
    <>
      <TopBar
        title="Automation & Safety Policies"
        subtitle="Default local-first thresholds synced to ESP32 Main Nodes. Hardware clamps invalid bounds independently."
      />
      <main className="p-7 grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="aqua-card p-6 space-y-5">
          <p className="text-[11px] uppercase tracking-[0.2em] text-ambercore-400 font-semibold">
            Exact Step Thresholds
          </p>

          {[
            { label: "Start Pump Below (%)", value: startPct, min: 5, max: stopPct - 5, set: setStartPct, unit: "%" },
            { label: "Stop Pump At (%)", value: stopPct, min: startPct + 5, max: 100, set: setStopPct, unit: "%" },
            { label: "Maximum Pump Runtime", value: maxRuntime, min: 5, max: 180, set: setMaxRuntime, unit: "min" },
            { label: "Minimum Rest Between Cycles", value: minRest, min: 0, max: 120, set: setMinRest, unit: "min" },
          ].map((item) => (
            <div
              key={item.label}
              className="flex items-center justify-between p-4 rounded-2xl bg-white/[0.03] border border-white/[0.07]"
            >
              <div>
                <p className="text-sm font-medium">{item.label}</p>
                <p className="text-[11px] text-ink-muted font-mono">
                  Bounds: {item.min}–{item.max} {item.unit}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => item.set(Math.max(item.min, item.value - 5))}
                  className="w-9 h-9 rounded-full bg-white/[0.07] border border-white/10 flex items-center justify-center hover:bg-white/15"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="font-mono text-lg font-bold w-16 text-center text-ambercore-300">
                  {item.value}
                  {item.unit}
                </span>
                <button
                  onClick={() => item.set(Math.min(item.max, item.value + 5))}
                  className="w-9 h-9 rounded-full aqua-amber-btn flex items-center justify-center"
                >
                  <Plus className="w-4 h-4 text-obsidian-950" />
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="aqua-card p-6 space-y-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-status-ok" />
            <h2 className="text-sm font-semibold">Fail-Safe Interlock Matrix</h2>
          </div>
          <div className="space-y-2.5 text-xs">
            {[
              ["Subnode offline", "Block automatic start & stop pump if reading unreliable"],
              ["Invalid ultrasonic frame", "Enter safe fault state & alert customer"],
              ["MQTT / Wi-Fi lost", "Continue local automation with valid sensors only"],
              ["Tank reaches max", "Force contactor OFF in Auto AND Manual mode"],
              ["E-STOP activated", "Latch stop state in NVS across power reboots"],
              ["Device removed", "Revoke MQTT credentials & queue factory reset"],
            ].map(([cond, action]) => (
              <div key={cond} className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/[0.06]">
                <p className="font-semibold text-ink-primary">{cond}</p>
                <p className="text-ink-secondary mt-0.5">{action}</p>
              </div>
            ))}
          </div>
        </div>
      </main>
    </>
  );
}
