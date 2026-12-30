import { TopBar } from "@/components/admin/TopBar";
import { NodeLinkVisualizer } from "@/components/admin/NodeLinkVisualizer";
import { getAdminDevices } from "@/lib/admin-data";

export default async function AdminMonitoringPage() {
  const devices = await getAdminDevices();
  return (
    <>
      <TopBar
        title="Live Device Monitoring"
        subtitle="Real-time Main Node ↔ ESP-NOW ↔ Sub Node topology and wireless health watch."
      />
      <main className="p-7 grid grid-cols-1 xl:grid-cols-2 gap-5">
        {devices.map((d) => (
          <div key={d.id} className="space-y-2">
            <div className="flex items-center justify-between px-1 text-xs">
              <span className="font-mono font-semibold text-ambercore-300">
                {d.hardwareId} · {d.tankName}
              </span>
              <span className="text-ink-muted font-mono">Wi-Fi {d.wifiRssiDbm} dBm</span>
            </div>
            <NodeLinkVisualizer
              mainOnline={d.mainOnline}
              subOnline={d.subOnline}
              espnowRssiDbm={d.espnowRssiDbm}
              lastTimestamp={d.lastSeenLabel}
            />
          </div>
        ))}
      </main>
    </>
  );
}
