import Link from "next/link";
import { ArrowLeft, Cpu, Waves } from "lucide-react";
import { TopBar } from "@/components/admin/TopBar";
import { StatusPill } from "@/components/admin/StatusPill";
import { TankRadialGauge } from "@/components/admin/TankRadialGauge";
import { NodeLinkVisualizer } from "@/components/admin/NodeLinkVisualizer";
import { TelemetryChart } from "@/components/admin/TelemetryChart";
import { DeviceActionButtons } from "@/components/admin/DeviceActionButtons";
import { getAdminDevices } from "@/lib/admin-data";
import { PREVIEW_HOURLY_LEVEL } from "@/lib/preview-data";

export default async function DeviceDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const devices = await getAdminDevices();
  const device = devices.find((d) => d.id === id) ?? devices[0];

  return (
    <>
      <TopBar
        title={`${device.hardwareId} · Live Diagnostics`}
        subtitle={`${device.ownerName} · ${device.propertyName} · ${device.tankName}`}
      />
      <main className="p-7 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/admin/devices"
            className="inline-flex items-center gap-2 text-xs text-ink-secondary hover:text-ambercore-300"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Devices
          </Link>
          <DeviceActionButtons
            deviceId={device.id}
            hardwareId={device.hardwareId}
            estopLatched={device.pumpState === "estop_latched"}
          />
        </div>

        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-4 aqua-card p-6 flex flex-col items-center">
            <TankRadialGauge
              value={device.levelPct}
              label="WATER LEVEL"
              sublabel={`${device.volumeL} L / ${device.capacityL} L`}
            />
            <div className="grid grid-cols-2 gap-3 w-full mt-4">
              <div className="p-3 rounded-2xl bg-white/[0.03] border border-white/[0.06] text-center">
                <p className="text-[10px] uppercase text-ink-muted">TDS Quality</p>
                <p className="font-mono text-base font-bold text-water-glow mt-0.5">
                  {device.tdsPpm} ppm
                </p>
              </div>
              <div className="p-3 rounded-2xl bg-white/[0.03] border border-white/[0.06] text-center">
                <p className="text-[10px] uppercase text-ink-muted">Pump State</p>
                <p className="font-mono text-xs font-bold uppercase mt-1.5 text-ambercore-300">
                  {device.pumpState.replace("_", " ")}
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-8 space-y-5">
            <NodeLinkVisualizer
              mainOnline={device.mainOnline}
              subOnline={device.subOnline}
              espnowRssiDbm={device.espnowRssiDbm}
              lastTimestamp={device.lastSeenLabel}
            />

            <div className="aqua-card p-5 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
              {[
                { label: "Main MAC", value: device.macAddress },
                { label: "Sub MAC", value: device.subnodeMac },
                { label: "Main / Sub FW", value: `v${device.firmwareVersion} / v${device.subFirmwareVersion}` },
                { label: "Wi-Fi RSSI", value: `${device.wifiRssiDbm} dBm` },
                { label: "MQTT Session", value: device.mqttConnected ? "CONNECTED" : "DISCONNECTED" },
                { label: "Mode", value: device.pumpMode.toUpperCase() },
                { label: "Uptime", value: `${device.uptimeHours} hrs` },
                { label: "Health", value: device.health.toUpperCase() },
              ].map((m) => (
                <div key={m.label} className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.06]">
                  <p className="text-[10px] uppercase tracking-wider text-ink-muted">{m.label}</p>
                  <p className="font-mono font-semibold text-ink-primary mt-1 truncate">{m.value}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="aqua-card p-6">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold inline-flex items-center gap-2">
                <Waves className="w-4 h-4 text-water-glow" /> Water Level Telemetry (24h)
              </span>
              <StatusPill status="water" label="A02YYUW UART" />
            </div>
            <TelemetryChart
              data={PREVIEW_HOURLY_LEVEL.map((p) => ({ label: p.label, value: p.level }))}
              unit="%"
              color="#38BDF8"
            />
          </div>

          <div className="aqua-card p-6">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold inline-flex items-center gap-2">
                <Cpu className="w-4 h-4 text-ambercore-400" /> TDS Quality History (ppm)
              </span>
              <StatusPill status="ok" label="TEMP COMP" />
            </div>
            <TelemetryChart
              data={PREVIEW_HOURLY_LEVEL.map((p) => ({ label: p.label, value: p.tds }))}
              color="#F5B461"
              kind="bar"
            />
          </div>
        </section>
      </main>
    </>
  );
}
