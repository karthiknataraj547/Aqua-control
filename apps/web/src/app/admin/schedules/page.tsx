import { AdminModuleView } from "@/components/admin/AdminModuleView";

export default function AdminSchedulesPage() {
  return (
    <AdminModuleView
      title="Schedules & Timed Operations"
      subtitle="Automated recurring tasks for health evaluation, TimescaleDB rollups, backups, and diagnostics."
      metrics={[
        { label: "Active Schedules", value: "5", hint: "Cron / interval jobs" },
        { label: "Alert Loop", value: "15s", hint: "Subnode & pump failure watcher" },
        { label: "Compression Job", value: "7d", hint: "TimescaleDB policy" },
        { label: "Retention Window", value: "400d", hint: "Exceeds 365-day SLA" },
      ]}
      tableTitle="Configured Schedules"
      items={[
        { name: "Safety & Subnode Watchdog", detail: "Detects missed heartbeats, pump failure, high TDS", meta: "Every 15 sec (alert-engine)", status: "ok", badge: "ACTIVE" },
        { name: "Night-Time Leakage Detector", detail: "Checks sustained outflow > 10 L during off-peak hours", meta: "01:00–04:00 daily", status: "ok", badge: "ACTIVE" },
        { name: "TimescaleDB Hourly Aggregate", detail: "Refreshes telemetry_hourly continuous aggregate", meta: "Every 30 min", status: "ok", badge: "ACTIVE" },
        { name: "Off-Site DB Snapshot Backup", detail: "Encrypted pg_dump archive to object storage", meta: "02:30 UTC daily", status: "water", badge: "SCHEDULED" },
      ]}
    />
  );
}
