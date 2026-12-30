import { TopBar } from "@/components/admin/TopBar";
import { StatusPill } from "@/components/admin/StatusPill";
import { getAdminTickets } from "@/lib/admin-data";

export default async function AdminAlertsPage() {
  const tickets = await getAdminTickets();
  const count = (status: string) => tickets.filter((t) => t.status === status).length;

  return (
    <>
      <TopBar
        title="Alerts & Customer Support"
        subtitle="Active fault alerts and end-to-end ticket workflow (new → assigned → in-progress → waiting → resolved → closed)."
        openAlerts={tickets.filter((t) => t.status !== "resolved" && t.status !== "closed").length}
      />
      <main className="p-7 space-y-6">
        <section className="grid grid-cols-2 sm:grid-cols-6 gap-3">
          {[
            { label: "New", count: count("new") },
            { label: "Assigned", count: count("assigned") },
            { label: "In Progress", count: count("in_progress") },
            { label: "Waiting", count: count("waiting_customer") },
            { label: "Resolved", count: count("resolved") },
            { label: "Closed", count: count("closed") },
          ].map((s) => (
            <div key={s.label} className="aqua-card p-4 text-center">
              <p className="text-[10px] uppercase tracking-widest text-ink-muted">{s.label}</p>
              <p className="text-xl font-bold mt-1 text-ink-primary">{s.count}</p>
            </div>
          ))}
        </section>

        <section className="aqua-card overflow-hidden">
          <div className="px-6 py-4 border-b border-white/[0.06]">
            <h2 className="text-sm font-semibold">Support Ticket Queue</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-[10px] uppercase tracking-widest text-ink-muted bg-white/[0.02]">
                <tr>
                  <th className="px-6 py-3">Ticket #</th>
                  <th className="px-4 py-3">Customer / Device</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Subject</th>
                  <th className="px-4 py-3">Priority</th>
                  <th className="px-6 py-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {tickets.map((t) => (
                  <tr key={t.ticketNumber} className="hover:bg-white/[0.025]">
                    <td className="px-6 py-4 font-mono text-ambercore-300 font-semibold">{t.ticketNumber}</td>
                    <td className="px-4 py-4">
                      <p className="font-medium text-ink-primary">{t.customer}</p>
                      <p className="font-mono text-[11px] text-ink-muted">{t.hardwareId}</p>
                    </td>
                    <td className="px-4 py-4 text-ink-secondary capitalize">{t.category}</td>
                    <td className="px-4 py-4 text-ink-primary max-w-xs truncate">{t.subject}</td>
                    <td className="px-4 py-4">
                      <StatusPill
                        status={t.priority === "critical" ? "danger" : t.priority === "high" ? "warn" : "muted"}
                        label={t.priority.toUpperCase()}
                      />
                    </td>
                    <td className="px-6 py-4 text-right">
                      <StatusPill
                        status={t.status === "resolved" || t.status === "closed" ? "ok" : t.status === "in_progress" ? "water" : "warn"}
                        label={t.status.replace(/_/g, " ").toUpperCase()}
                      />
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
