import { TopBar } from "@/components/admin/TopBar";
import { StatusPill } from "@/components/admin/StatusPill";
import { getAdminAuditLogs } from "@/lib/admin-data";

export default async function AdminAuditLogsPage() {
  const logs = await getAdminAuditLogs();
  return (
    <>
      <TopBar
        title="Audit Logs"
        subtitle="Immutable record of every command, credential revocation, automation change, and admin operation."
      />
      <main className="p-7">
        <div className="aqua-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-[10px] uppercase tracking-widest text-ink-muted bg-white/[0.02]">
                <tr>
                  <th className="px-6 py-3">Timestamp</th>
                  <th className="px-4 py-3">Actor</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Target</th>
                  <th className="px-6 py-3">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {logs.map((l, idx) => (
                  <tr key={`${l.ts}-${l.action}-${idx}`} className="hover:bg-white/[0.025]">
                    <td className="px-6 py-4 font-mono text-ink-muted">{l.ts}</td>
                    <td className="px-4 py-4">
                      <span className="font-medium text-ink-primary">{l.actor}</span>{" "}
                      <StatusPill status={l.role === "admin" ? "warn" : "muted"} label={l.role.toUpperCase()} />
                    </td>
                    <td className="px-4 py-4 font-mono text-ambercore-300">{l.action}</td>
                    <td className="px-4 py-4 font-mono text-ink-secondary">{l.target}</td>
                    <td className="px-6 py-4 text-ink-secondary max-w-xs truncate">{l.detail}</td>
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
