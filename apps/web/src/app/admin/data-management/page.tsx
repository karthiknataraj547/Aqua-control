import { AdminModuleView } from "@/components/admin/AdminModuleView";

export default function AdminDataManagementPage() {
  return (
    <AdminModuleView
      title="Data Management"
      subtitle="TimescaleDB hypertable compression, 400-day retention policy, CSV/JSON exports, and encrypted backups."
      metrics={[
        { label: "Retention SLA", value: "400 days", hint: "Guaranteed >= 365 days" },
        { label: "Compression", value: "After 7d", hint: "Segmented by device & tank" },
        { label: "Rollup Views", value: "2", hint: "telemetry_hourly & daily" },
        { label: "Upload Limit", value: "25 MB", hint: "Ticket attachments" },
      ]}
      tableTitle="Storage & Lifecycle Policies"
      items={[
        { name: "telemetry (Hypertable)", detail: "7-day chunks, compressed after 7 days, retained 400 days", meta: "infra/postgres/init/002_timescale.sql", status: "ok", badge: "ACTIVE" },
        { name: "telemetry_hourly / daily", detail: "Continuous aggregates for fast 30d–1y queries", meta: "30m / 1h refresh policies", status: "ok", badge: "ACTIVE" },
        { name: "Audit Logs (Append-only)", detail: "Retained permanently for compliance & forensics", meta: "audit_logs table", status: "ok", badge: "PROTECTED" },
        { name: "Automated Exports & Backups", detail: "Daily pg_dump snapshot to S3 / MinIO bucket", meta: "02:30 UTC cron target", status: "water", badge: "CONFIGURED" },
      ]}
    />
  );
}
