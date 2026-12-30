import Link from "next/link";
import { TopBar } from "@/components/admin/TopBar";
import { StatusPill } from "@/components/admin/StatusPill";
import { getAdminDevices } from "@/lib/admin-data";

export default async function AdminDevicesPage() {
  const devices = await getAdminDevices();

  return (
    <>
      <TopBar
        title="Devices"
        subtitle="Complete ESP32 Main Node & Sub Node fleet registry, MQTT status, RSSI, firmware & safety state."
      />
      <main className="p-7">
        <div className="aqua-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-[10px] uppercase tracking-widest text-ink-muted bg-white/[0.02]">
                <tr>
                  <th className="px-6 py-3">Device ID</th>
                  <th className="px-4 py-3">Owner</th>
                  <th className="px-4 py-3">Main Node</th>
                  <th className="px-4 py-3">Sub Node</th>
                  <th className="px-4 py-3">MQTT</th>
                  <th className="px-4 py-3">Firmware</th>
                  <th className="px-4 py-3">Wi-Fi</th>
                  <th className="px-4 py-3">Last Seen</th>
                  <th className="px-4 py-3">Pump</th>
                  <th className="px-6 py-3 text-right">Health</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {devices.map((d) => (
                  <tr key={d.id} className="hover:bg-white/[0.025]">
                    <td className="px-6 py-4">
                      <Link
                        href={`/admin/devices/${d.id}`}
                        className="font-mono font-semibold text-ambercore-300 hover:underline"
                      >
                        {d.hardwareId}
                      </Link>
                      <p className="text-[11px] text-ink-muted">{d.propertyName} · {d.tankName}</p>
                    </td>
                    <td className="px-4 py-4 text-ink-secondary">{d.ownerName}</td>
                    <td className="px-4 py-4">
                      <StatusPill status={d.mainOnline ? "ok" : "danger"} label={d.mainOnline ? "ONLINE" : "OFFLINE"} />
                    </td>
                    <td className="px-4 py-4">
                      <StatusPill status={d.subOnline ? "ok" : "warn"} label={d.subOnline ? "ONLINE" : "OFFLINE"} />
                    </td>
                    <td className="px-4 py-4">
                      <StatusPill status={d.mqttConnected ? "ok" : "danger"} label={d.mqttConnected ? "CONNECTED" : "LOST"} />
                    </td>
                    <td className="px-4 py-4 font-mono text-ink-secondary">v{d.firmwareVersion}</td>
                    <td className="px-4 py-4 font-mono">{d.wifiRssiDbm} dBm</td>
                    <td className="px-4 py-4 font-mono text-ink-muted">{d.lastSeenLabel}</td>
                    <td className="px-4 py-4">
                      <StatusPill
                        status={d.pumpState === "running" ? "water" : d.pumpState === "estop_latched" ? "danger" : d.pumpState === "fault" ? "warn" : "muted"}
                        label={d.pumpState.replace("_", " ").toUpperCase()}
                      />
                    </td>
                    <td className="px-6 py-4 text-right">
                      <StatusPill
                        status={d.health === "normal" ? "ok" : d.health === "warning" ? "warn" : "danger"}
                        label={d.health.toUpperCase()}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </>
  );
}
