import { TopBar } from "@/components/admin/TopBar";
import { TelemetryChart } from "@/components/admin/TelemetryChart";
import { PREVIEW_HOURLY_LEVEL } from "@/lib/preview-data";

export default function AdminAnalyticsPage() {
  return (
    <>
      <TopBar
        title="Analytics & Anomaly Insights"
        subtitle="Consumption comparisons, leakage detection signals, pump efficiency, and overflow predictions."
      />
      <main className="p-7 space-y-6">
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            { label: "Leakage Suspected", value: "6 tanks", note: "Continuous night-time drop > 3 L/hr" },
            { label: "Avg Daily Consumption", value: "642 L", note: "Per residential overhead tank (-4% vs last wk)" },
            { label: "Pump Failure Flags", value: "2 devices", note: "Commanded ON with zero level rise > 5 min" },
          ].map((item) => (
            <div key={item.label} className="aqua-card p-5">
              <p className="text-[11px] uppercase tracking-[0.16em] text-ink-muted font-semibold">{item.label}</p>
              <p className="text-2xl font-bold mt-2 text-ambercore-300">{item.value}</p>
              <p className="text-xs text-ink-secondary mt-1">{item.note}</p>
            </div>
          ))}
        </section>

        <section className="aqua-card p-6">
          <h2 className="text-sm font-semibold mb-1">Fleet Consumption Profile (Litres)</h2>
          <p className="text-xs text-ink-muted mb-4">Hourly outflow distribution across monitored tanks</p>
          <TelemetryChart
            data={PREVIEW_HOURLY_LEVEL.map((p) => ({ label: p.label, value: p.consumption }))}
            unit="L"
            color="#F5B461"
            kind="bar"
            height={250}
          />
        </section>
      </main>
    </>
  );
}
