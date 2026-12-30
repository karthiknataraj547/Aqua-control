"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ChevronDown,
  ChevronUp,
  Cpu,
  Droplets,
  Mail,
  Phone,
  Search,
  Waves,
  ArrowUpRight,
  Ticket,
  ShieldCheck,
} from "lucide-react";
import type { AdminUserProfileRow } from "@/lib/admin-data";
import { StatusPill } from "@/components/admin/StatusPill";
import { TelemetryChart } from "@/components/admin/TelemetryChart";

function healthPill(health: string): { status: "ok" | "warn" | "danger" | "muted"; label: string } {
  if (health === "normal") return { status: "ok", label: "HEALTHY" };
  if (health === "warning") return { status: "warn", label: "WARNING" };
  if (health === "critical") return { status: "danger", label: "CRITICAL" };
  return { status: "muted", label: "OFFLINE" };
}

export function UserAccountCards({ profiles }: { profiles: AdminUserProfileRow[] }) {
  const [search, setSearch] = useState("");
  // Expand the first user by default so device list & telemetry are immediately visible
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>(() =>
    profiles[0] ? { [profiles[0].id]: true } : {}
  );

  const q = search.trim().toLowerCase();
  const filtered = profiles.filter((u) => {
    if (!q) return true;
    return (
      u.fullName.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.mobileNumber.toLowerCase().includes(q) ||
      u.devices.some(
        (d) =>
          d.hardwareId.toLowerCase().includes(q) ||
          d.tankName.toLowerCase().includes(q)
      )
    );
  });

  function toggle(id: string) {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  return (
    <div className="space-y-5">
      {/* Search + Summary Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-full bg-white/[0.04] border border-white/[0.08] w-full sm:w-96 focus-within:border-ambercore-400">
          <Search className="w-4 h-4 text-ink-muted shrink-0" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by user, email, mobile, device ID, or tank…"
            className="bg-transparent outline-none text-xs text-ink-primary placeholder:text-ink-muted w-full"
          />
        </div>
        <div className="flex items-center gap-2 text-xs text-ink-muted font-mono">
          <span>{filtered.length} account(s)</span>
          <span>·</span>
          <button
            type="button"
            onClick={() => {
              const allOpen = filtered.every((u) => expandedIds[u.id]);
              const next: Record<string, boolean> = {};
              if (!allOpen) filtered.forEach((u) => { next[u.id] = true; });
              setExpandedIds(next);
            }}
            className="text-ambercore-400 hover:underline"
          >
            {filtered.every((u) => expandedIds[u.id]) ? "Collapse all" : "Expand all"}
          </button>
        </div>
      </div>

      {/* Expandable Account Cards */}
      <div className="space-y-4">
        {filtered.map((u) => {
          const isOpen = Boolean(expandedIds[u.id]);
          const hp = healthPill(u.overallHealth);
          const initials = u.fullName
            .split(" ")
            .map((p) => p[0])
            .join("")
            .slice(0, 2)
            .toUpperCase();
          const avgLevel =
            u.devices.length > 0
              ? u.devices.reduce((s, d) => s + d.levelPct, 0) / u.devices.length
              : 0;
          const avgTds =
            u.devices.length > 0
              ? u.devices.reduce((s, d) => s + d.tdsPpm, 0) / u.devices.length
              : 0;

          return (
            <section
              key={u.id}
              className={`rounded-[22px] border transition-all overflow-hidden ${
                isOpen
                  ? "aqua-card-active"
                  : "aqua-card hover:border-ambercore-500/30"
              }`}
            >
              {/* Account Card Header */}
              <button
                type="button"
                onClick={() => toggle(u.id)}
                className="w-full px-6 py-5 flex flex-wrap items-center justify-between gap-4 text-left"
              >
                <div className="flex items-center gap-4 min-w-[240px]">
                  <div className="w-12 h-12 rounded-2xl bg-ambercore-500/15 border border-ambercore-500/35 flex items-center justify-center font-bold text-ambercore-300 text-sm shrink-0">
                    {initials}
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-bold text-ink-primary">{u.fullName}</h2>
                      <StatusPill
                        status={u.status === "active" ? "ok" : "danger"}
                        label={u.status.toUpperCase()}
                      />
                      <StatusPill status={hp.status} label={`DEVICES: ${hp.label}`} />
                    </div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-ink-secondary mt-1.5 font-mono">
                      <span className="inline-flex items-center gap-1">
                        <Mail className="w-3 h-3 text-ink-muted" /> {u.email}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Phone className="w-3 h-3 text-ink-muted" /> {u.mobileNumber}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Quick Metric Pills + Expand Toggle */}
                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <div className="px-3 py-1.5 rounded-full bg-white/[0.04] border border-white/[0.08] font-mono">
                    <Cpu className="w-3.5 h-3.5 inline mr-1.5 text-ambercore-400" />
                    {u.devices.length} devices · {u.tankCount} tanks
                  </div>
                  <div className="px-3 py-1.5 rounded-full bg-white/[0.04] border border-white/[0.08] font-mono">
                    <Droplets className="w-3.5 h-3.5 inline mr-1.5 text-water-glow" />
                    {u.devices.length > 0 ? `${avgLevel.toFixed(0)}% avg` : "—"}
                  </div>
                  <div className="px-3 py-1.5 rounded-full bg-white/[0.04] border border-white/[0.08] font-mono">
                    <Ticket className="w-3.5 h-3.5 inline mr-1.5 text-ink-muted" />
                    {u.openTickets} tickets
                  </div>
                  <span className="text-[11px] text-ink-muted hidden xl:inline">
                    Active {u.lastActive}
                  </span>
                  <div className="w-8 h-8 rounded-full bg-white/[0.06] border border-white/10 flex items-center justify-center">
                    {isOpen ? (
                      <ChevronUp className="w-4 h-4 text-ambercore-300" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-ink-secondary" />
                    )}
                  </div>
                </div>
              </button>

              {/* Expanded Details: User's Device List + Device Health + Live Telemetry */}
              {isOpen && (
                <div className="border-t border-white/[0.07] px-6 py-5 space-y-5 bg-black/15">
                  {/* Account Meta Strip */}
                  <div className="flex flex-wrap items-center justify-between gap-3 text-[11px] text-ink-muted font-mono">
                    <span className="inline-flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-ambercore-400" />
                      Role: {u.role.toUpperCase()} · Registered: {u.registered} · Last active: {u.lastActive}
                    </span>
                    <span>
                      Avg TDS: <strong className="text-water-glow">{u.devices.length > 0 ? `${avgTds.toFixed(0)} ppm` : "—"}</strong>
                    </span>
                  </div>

                  {/* Device List Table for This Specific User */}
                  <div>
                    <div className="flex items-center justify-between mb-2.5">
                      <h3 className="text-[11px] uppercase tracking-[0.18em] text-ambercore-400 font-semibold">
                        Registered Devices &amp; Health ({u.devices.length})
                      </h3>
                    </div>

                    {u.devices.length === 0 ? (
                      <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/[0.06] text-xs text-ink-muted">
                        No devices linked to this account yet.
                      </div>
                    ) : (
                      <div className="overflow-x-auto rounded-2xl border border-white/[0.07] bg-obsidian-900/60">
                        <table className="w-full text-left text-xs">
                          <thead className="text-[10px] uppercase tracking-widest text-ink-muted bg-white/[0.02]">
                            <tr>
                              <th className="px-4 py-2.5">Device / Tank</th>
                              <th className="px-3 py-2.5">Main / Sub</th>
                              <th className="px-3 py-2.5">MQTT</th>
                              <th className="px-3 py-2.5">Water Level</th>
                              <th className="px-3 py-2.5">TDS</th>
                              <th className="px-3 py-2.5">Pump</th>
                              <th className="px-3 py-2.5">Wi-Fi / FW</th>
                              <th className="px-3 py-2.5">Device Health</th>
                              <th className="px-4 py-2.5 text-right">Inspect</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-white/[0.05]">
                            {u.devices.map((d) => {
                              const dhp = healthPill(d.health);
                              return (
                                <tr key={d.id} className="hover:bg-white/[0.03]">
                                  <td className="px-4 py-3">
                                    <p className="font-mono font-semibold text-ambercore-300">
                                      {d.hardwareId}
                                    </p>
                                    <p className="text-[11px] text-ink-muted">
                                      {d.propertyName} · {d.tankName}
                                    </p>
                                  </td>
                                  <td className="px-3 py-3">
                                    <div className="flex gap-1">
                                      <StatusPill status={d.mainOnline ? "ok" : "danger"} label="M" />
                                      <StatusPill status={d.subOnline ? "ok" : "warn"} label="S" />
                                    </div>
                                  </td>
                                  <td className="px-3 py-3">
                                    <StatusPill
                                      status={d.mqttConnected ? "ok" : "danger"}
                                      label={d.mqttConnected ? "OK" : "LOST"}
                                    />
                                  </td>
                                  <td className="px-3 py-3 font-mono">
                                    <span className="text-ink-primary font-semibold">
                                      {d.levelPct.toFixed(1)}%
                                    </span>
                                    <span className="block text-[10px] text-ink-muted">
                                      {d.volumeL} / {d.capacityL} L
                                    </span>
                                  </td>
                                  <td className="px-3 py-3 font-mono text-water-glow">
                                    {d.tdsPpm} ppm
                                  </td>
                                  <td className="px-3 py-3">
                                    <StatusPill
                                      status={
                                        d.pumpState === "running"
                                          ? "water"
                                          : d.pumpState === "estop_latched"
                                          ? "danger"
                                          : d.pumpState === "fault"
                                          ? "warn"
                                          : "muted"
                                      }
                                      label={d.pumpState.replace("_", " ").toUpperCase()}
                                    />
                                  </td>
                                  <td className="px-3 py-3 font-mono text-ink-secondary">
                                    {d.wifiRssiDbm} dBm
                                    <span className="block text-[10px] text-ink-muted">
                                      v{d.firmwareVersion}
                                    </span>
                                  </td>
                                  <td className="px-3 py-3">
                                    <StatusPill status={dhp.status} label={dhp.label} />
                                  </td>
                                  <td className="px-4 py-3 text-right">
                                    <Link
                                      href={`/admin/devices/${d.id}`}
                                      className="inline-flex items-center gap-1 text-ambercore-400 hover:text-ambercore-300 font-medium"
                                    >
                                      Live <ArrowUpRight className="w-3.5 h-3.5" />
                                    </Link>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                  {/* Per-User Telemetry Charts */}
                  {u.devices.length > 0 && (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                      <div className="rounded-2xl border border-white/[0.07] bg-obsidian-900/60 p-4">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-xs font-semibold inline-flex items-center gap-1.5">
                            <Droplets className="w-3.5 h-3.5 text-water-glow" /> Water Level Telemetry (24h)
                          </span>
                          <span className="font-mono text-[10px] text-ink-muted">
                            {u.devices[0].hardwareId}
                          </span>
                        </div>
                        <TelemetryChart
                          data={u.telemetryTrend.map((p) => ({ label: p.label, value: p.level }))}
                          unit="%"
                          color="#38BDF8"
                          kind="area"
                          height={150}
                        />
                      </div>

                      <div className="rounded-2xl border border-white/[0.07] bg-obsidian-900/60 p-4">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-xs font-semibold inline-flex items-center gap-1.5">
                            <Waves className="w-3.5 h-3.5 text-ambercore-400" /> TDS Quality Telemetry (ppm)
                          </span>
                          <span className="font-mono text-[10px] text-ink-muted">
                            A02YYUW + ADC TDS
                          </span>
                        </div>
                        <TelemetryChart
                          data={u.telemetryTrend.map((p) => ({ label: p.label, value: p.tds }))}
                          color="#F5B461"
                          kind="bar"
                          height={150}
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
