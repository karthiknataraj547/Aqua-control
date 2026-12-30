import { TopBar } from "@/components/admin/TopBar";
import { StatusPill } from "@/components/admin/StatusPill";

export interface ModuleItem {
  name: string;
  meta: string;
  detail: string;
  status: "ok" | "warn" | "danger" | "water" | "muted";
  badge: string;
}

export function AdminModuleView({
  title,
  subtitle,
  metrics,
  tableTitle,
  items,
  columns = ["Name", "Details", "Config / Target", "Status"],
}: {
  title: string;
  subtitle: string;
  metrics: Array<{ label: string; value: string; hint?: string }>;
  tableTitle: string;
  items: ModuleItem[];
  columns?: [string, string, string, string];
}) {
  return (
    <>
      <TopBar title={title} subtitle={subtitle} />
      <main className="p-7 space-y-6">
        <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {metrics.map((m) => (
            <div key={m.label} className="aqua-card p-5">
              <p className="text-[11px] uppercase tracking-[0.16em] text-ink-muted font-semibold">
                {m.label}
              </p>
              <p className="text-2xl font-bold tracking-tight mt-2 text-ambercore-300">
                {m.value}
              </p>
              {m.hint && <p className="text-[11px] text-ink-secondary mt-1">{m.hint}</p>}
            </div>
          ))}
        </section>

        <section className="aqua-card overflow-hidden">
          <div className="px-6 py-4 border-b border-white/[0.06] flex items-center justify-between">
            <h2 className="text-sm font-semibold">{tableTitle}</h2>
            <span className="text-[11px] font-mono text-ink-muted">{items.length} entries</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-[10px] uppercase tracking-widest text-ink-muted bg-white/[0.02]">
                <tr>
                  <th className="px-6 py-3">{columns[0]}</th>
                  <th className="px-4 py-3">{columns[1]}</th>
                  <th className="px-4 py-3">{columns[2]}</th>
                  <th className="px-6 py-3 text-right">{columns[3]}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {items.map((item) => (
                  <tr key={item.name} className="hover:bg-white/[0.025]">
                    <td className="px-6 py-4 font-semibold text-ink-primary">{item.name}</td>
                    <td className="px-4 py-4 text-ink-secondary">{item.detail}</td>
                    <td className="px-4 py-4 font-mono text-ink-muted">{item.meta}</td>
                    <td className="px-6 py-4 text-right">
                      <StatusPill status={item.status} label={item.badge} />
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
