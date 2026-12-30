import { TopBar } from "@/components/admin/TopBar";
import { StatusPill } from "@/components/admin/StatusPill";

export default function AdminSettingsPage() {
  return (
    <>
      <TopBar
        title="System Settings"
        subtitle="Platform security policies, TimescaleDB retention, EMQX TLS webhooks, and App Update Engine."
      />
      <main className="p-7 grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="aqua-card p-6 space-y-4">
          <h2 className="text-sm font-semibold">Telemetry & Security Configuration</h2>
          {[
            { k: "TimescaleDB Retention", v: "400 days (>= 365d SLA)", s: "ok" as const },
            { k: "Compression Policy", v: "After 7 days", s: "ok" as const },
            { k: "PostgreSQL RLS", v: "ENFORCED on 10 tenant tables", s: "ok" as const },
            { k: "MQTT Auth & Topic ACL", v: "EMQX HTTP Webhooks Active", s: "ok" as const },
            { k: "Command Signing", v: "HMAC-SHA256 + TTL + Dedupe", s: "ok" as const },
          ].map((row) => (
            <div key={row.k} className="flex items-center justify-between py-2.5 border-b border-white/[0.06] last:border-0 text-xs">
              <span className="text-ink-secondary">{row.k}</span>
              <StatusPill status={row.s} label={row.v} />
            </div>
          ))}
        </div>

        <div className="aqua-card p-6 space-y-4">
          <h2 className="text-sm font-semibold">Mobile App Update Engine</h2>
          <div className="space-y-3 text-xs">
            {[
              { platform: "Android (Play Store)", latest: "1.4.0", min: "1.2.0", mode: "Optional" },
              { platform: "iOS (App Store)", latest: "1.4.0", min: "1.2.0", mode: "Optional" },
            ].map((p) => (
              <div key={p.platform} className="p-4 rounded-2xl bg-white/[0.03] border border-white/[0.06] space-y-1.5">
                <div className="flex justify-between">
                  <span className="font-semibold text-ink-primary">{p.platform}</span>
                  <StatusPill status="water" label={p.mode.toUpperCase()} />
                </div>
                <p className="font-mono text-ink-secondary">
                  Latest: v{p.latest} · Min supported: v{p.min}
                </p>
              </div>
            ))}
          </div>
        </div>
      </main>
    </>
  );
}
