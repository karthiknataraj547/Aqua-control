import Link from "next/link";
import {
  Users,
  Cylinder,
  Cpu,
  WifiOff,
  Power,
  Droplets,
  Ticket,
  Radio,
  ArrowUpRight,
} from "lucide-react";
import { TopBar } from "@/components/admin/TopBar";
import { KpiCard } from "@/components/admin/KpiCard";
import { TankRadialGauge } from "@/components/admin/TankRadialGauge";
import { TelemetryChart } from "@/components/admin/TelemetryChart";
import { StatusPill } from "@/components/admin/StatusPill";
import { getAdminDevices, getAdminOverview } from "@/lib/admin-data";
import { PREVIEW_HOURLY_LEVEL } from "@/lib/preview-data";

export default async function AdminDashboardPage() {
  const [stats, devices] = await Promise.all([getAdminOverview(), getAdminDevices()]);
  const avgLevel =
    devices.length > 0
      ? devices.reduce((sum, d) => sum + d.levelPct, 0) / devices.length
      : 0;

  return (
    <>
      <TopBar
        title="Fleet Overview"
        subtitle="Status before control — live water tank fleet, node health, pumps & support load."
        openAlerts={stats.openTickets}
        previewBadge={stats.usingPreviewData}
      />

      <main className="p-7 space-y-6">
        {/* Primary KPI Row */}
        <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <KpiCard
            label="Total Users"
            value={stats.totalUsers.toLocaleString()}
            hint={`${stats.activeUsers.toLocaleString()} active in last 7 days`}
            icon={Users}
            tone="amber"
          />
          <KpiCard
            label="Registered Tanks"
            value={stats.totalTanks.toLocaleString()}
            hint={`${(stats.totalWaterMonitoredL / 1000).toFixed(1)}k L capacity monitored`}
            icon={Cylinder}
            tone="water"
          />
          <KpiCard
            label="Connected Devices"
            value={stats.connectedDevices.toLocaleString()}
            hint={`${stats.offlineDevices} offline (${stats.mainDisconnections} main · ${stats.subDisconnections} sub)`}
            icon={Cpu}
            tone="ok"
          />
          <KpiCard
            label="Active Pumps"
            value={stats.activePumps}
            hint={`${stats.openTickets} open support tickets`}
            icon={Power}
            tone="amber"
          />
        </section>

        {/* Hero Row: Radial Gauge + Telemetry Trend + Firmware Distribution */}
        <section className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <div className="xl:col-span-4 aqua-card p-6 flex flex-col items-center justify-between">
            <div className="w-full flex items-center justify-between">
              <p className="text-[11px] uppercase tracking-[0.18em] text-ink-muted font-semibold">
                Fleet Water Level
              </p>
              <StatusPill status="water" label="LIVE" />
            </div>
            <TankRadialGauge
              value={avgLevel}
              label="AVG FILL"
              sublabel={`${stats.totalTanks.toLocaleString()} tanks`}
              size={228}
            />
            <div className="w-full grid grid-cols-2 gap-3 pt-2">
              <div className="rounded-2xl bg-white/[0.03] border border-white/[0.06] p-3">
                <p className="text-[10px] uppercase tracking-wider text-ink-muted">Main Offline</p>
                <p className="text-lg font-bold text-status-danger mt-0.5">
                  {stats.mainDisconnections}
                </p>
              </div>
              <div className="rounded-2xl bg-white/[0.03] border border-white/[0.06] p-3">
                <p className="text-[10px] uppercase tracking-wider text-ink-muted">Sub Offline</p>
                <p className="text-lg font-bold text-ambercore-400 mt-0.5">
                  {stats.subDisconnections}
                </p>
              </div>
            </div>
          </div>

          <div className="xl:col-span-5 aqua-card p-6 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-3">
              <div>
                <p className="text-[11px] uppercase tracking-[0.18em] text-ink-muted font-semibold">
                  Water Level Trend (24h)
                </p>
                <p className="text-sm text-ink-secondary mt-0.5">TimescaleDB bucketed average</p>
              </div>
              <Link
                href="/admin/telemetry"
                className="text-xs text-ambercore-400 hover:text-ambercore-300 inline-flex items-center gap-1"
              >
                Explore <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            <TelemetryChart
              data={PREVIEW_HOURLY_LEVEL.map((p) => ({ label: p.label, value: p.level }))}
              unit="%"
              color="#38BDF8"
              kind="area"
              height={215}
            />
          </div>

          <div className="xl:col-span-3 aqua-card p-6 flex flex-col justify-between">
            <div>
              <p className="text-[11px] uppercase tracking-[0.18em] text-ink-muted font-semibold">
                Firmware Distribution
              </p>
              <p className="text-xs text-ink-secondary mt-1">Main Node ESP32 releases</p>
              <div className="space-y-4 mt-5">
                {stats.firmwareDistribution.map((fw) => (
                  <div key={fw.version} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono text-ink-primary">{fw.version}</span>
                      <span className="text-ink-secondary">
                        {fw.count.toLocaleString()} ({fw.pct}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-white/[0.06] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-ambercore-600 to-ambercore-300"
                        style={{ width: `${fw.pct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <Link
              href="/admin/firmware"
              className="mt-6 w-full py-2.5 rounded-full border border-ambercore-500/35 bg-ambercore-500/10 text-ambercore-300 text-xs font-semibold text-center hover:bg-ambercore-500/20 transition"
            >
              Manage OTA Rollouts
            </Link>
          </div>
        </section>

        {/* Secondary Operational Strip */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <KpiCard
            label="Node Disconnections"
            value={stats.mainDisconnections + stats.subDisconnections}
            hint="Auto-start interlocked on subnode drop"
            icon={WifiOff}
            tone="danger"
          />
          <KpiCard
            label="Water Monitored"
            value={`${(stats.totalWaterMonitoredL / 1_000_000).toFixed(2)}M L`}
            hint="Geometry-calibrated volume total"
            icon={Droplets}
            tone="water"
          />
          <KpiCard
            label="Open Support Tickets"
            value={stats.openTickets}
            hint="Customer complaints awaiting resolution"
            icon={Ticket}
            tone="amber"
          />
        </section>

        {/* Fleet Snapshot Table */}
        <section className="aqua-card overflow-hidden">
          <div className="px-6 py-4 border-b border-white/[0.06] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Radio className="w-4 h-4 text-ambercore-400" />
              <h2 className="text-sm font-semibold">Live Device Snapshot</h2>
            </div>
            <Link href="/admin/devices" className="text-xs text-ambercore-400 hover:underline">
              View all devices
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-[10px] uppercase tracking-widest text-ink-muted bg-white/[0.02]">
                <tr>
                  <th className="px-6 py-3">Device ID</th>
                  <th className="px-4 py-3">Owner</th>
                  <th className="px-4 py-3">Main / Sub</th>
                  <th className="px-4 py-3">Level</th>
                  <th className="px-4 py-3">TDS</th>
                  <th className="px-4 py-3">Pump</th>
                  <th className="px-4 py-3">Health</th>
                  <th className="px-6 py-3 text-right">Last Seen</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {devices.map((d) => (
                  <tr key={d.id} className="hover:bg-white/[0.025] transition-colors">
                    <td className="px-6 py-3.5">
                      <Link
                        href={`/admin/devices/${d.id}`}
                        className="font-mono font-semibold text-ambercore-300 hover:underline"
                      >
                        {d.hardwareId}
                      </Link>
                      <p className="text-[11px] text-ink-muted">{d.tankName}</p>
                    </td>
                    <td className="px-4 py-3.5 text-ink-secondary">{d.ownerName}</td>
                    <td className="px-4 py-3.5">
                      <div className="flex gap-1.5">
                        <StatusPill status={d.mainOnline ? "ok" : "danger"} label="M" />
                        <StatusPill status={d.subOnline ? "ok" : "warn"} label="S" />
                      </div>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-ink-primary">
                      {d.levelPct.toFixed(1)}%
                    </td>
                    <td className="px-4 py-3.5 font-mono text-ink-secondary">
                      {d.tdsPpm} ppm
                    </td>
                    <td className="px-4 py-3.5">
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
                    <td className="px-4 py-3.5">
                      <StatusPill
                        status={
                          d.health === "normal"
                            ? "ok"
                            : d.health === "warning"
                            ? "warn"
                            : "danger"
                        }
                        label={d.health.toUpperCase()}
                      />
                    </td>
                    <td className="px-6 py-3.5 text-right font-mono text-ink-muted">
                      {d.lastSeenLabel}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </>
  );
}
