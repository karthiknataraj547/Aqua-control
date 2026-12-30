import { TopBar } from "@/components/admin/TopBar";
import { StatusPill } from "@/components/admin/StatusPill";
import { getAdminDevices } from "@/lib/admin-data";

export default async function AdminTanksPage() {
  const devices = await getAdminDevices();
  return (
    <>
      <TopBar
        title="Tank Management"
        subtitle="Multi-property overhead & sump tank registry with geometry-based volume calibration."
      />
      <main className="p-7 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {devices.map((d) => (
          <div key={d.id} className="aqua-card p-6 space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[10px] uppercase tracking-[0.2em] text-ambercore-400 font-semibold">
                  {d.propertyName}
                </p>
                <h2 className="text-base font-bold mt-1">{d.tankName}</h2>
                <p className="text-xs text-ink-muted font-mono">{d.hardwareId}</p>
              </div>
              <StatusPill status={d.subOnline ? "water" : "warn"} label={`${d.levelPct.toFixed(0)}%`} />
            </div>

            <div className="h-3 rounded-full bg-white/[0.06] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-sky-600 via-water-glow to-ambercore-300 transition-all"
                style={{ width: `${Math.min(100, d.levelPct)}%` }}
              />
            </div>

            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              <div className="p-2.5 rounded-xl bg-white/[0.03] border border-white/[0.06]">
                <p className="text-[10px] text-ink-muted">Volume</p>
                <p className="font-mono font-semibold mt-0.5">{d.volumeL} L</p>
              </div>
              <div className="p-2.5 rounded-xl bg-white/[0.03] border border-white/[0.06]">
                <p className="text-[10px] text-ink-muted">Capacity</p>
                <p className="font-mono font-semibold mt-0.5">{d.capacityL} L</p>
              </div>
              <div className="p-2.5 rounded-xl bg-white/[0.03] border border-white/[0.06]">
                <p className="text-[10px] text-ink-muted">TDS</p>
                <p className="font-mono font-semibold text-water-glow mt-0.5">{d.tdsPpm}</p>
              </div>
            </div>
          </div>
        ))}
      </main>
    </>
  );
}
