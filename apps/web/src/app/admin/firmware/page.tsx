import { TopBar } from "@/components/admin/TopBar";
import { StatusPill } from "@/components/admin/StatusPill";
import { getAdminFirmware } from "@/lib/admin-data";

export default async function AdminFirmwarePage() {
  const releases = await getAdminFirmware();
  return (
    <>
      <TopBar
        title="Firmware Management"
        subtitle="Signed SHA-256 verified OTA firmware releases for ESP32 Main Node and Sub Node fleets."
      />
      <main className="p-7">
        <div className="aqua-card overflow-hidden">
          <div className="px-6 py-4 border-b border-white/[0.06] flex items-center justify-between">
            <h2 className="text-sm font-semibold">Firmware Catalog</h2>
            <span className="text-[11px] font-mono text-ink-muted">POST /api/admin/firmware</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-[10px] uppercase tracking-widest text-ink-muted bg-white/[0.02]">
                <tr>
                  <th className="px-6 py-3">Node</th>
                  <th className="px-4 py-3">Version</th>
                  <th className="px-4 py-3">Channel</th>
                  <th className="px-4 py-3">SHA-256</th>
                  <th className="px-4 py-3">Changelog</th>
                  <th className="px-6 py-3 text-right">Policy</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {releases.map((r) => (
                  <tr key={`${r.nodeType}-${r.version}`} className="hover:bg-white/[0.025]">
                    <td className="px-6 py-4 font-mono uppercase text-ambercore-300">{r.nodeType}</td>
                    <td className="px-4 py-4 font-mono font-semibold">v{r.version}</td>
                    <td className="px-4 py-4">
                      <StatusPill status="ok" label={r.releaseChannel.toUpperCase()} />
                    </td>
                    <td className="px-4 py-4 font-mono text-ink-muted">{r.sha256Short}</td>
                    <td className="px-4 py-4 text-ink-secondary">{r.changelog}</td>
                    <td className="px-6 py-4 text-right">
                      <StatusPill status={r.isMandatory ? "danger" : "muted"} label={r.isMandatory ? "MANDATORY" : "OPTIONAL"} />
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
