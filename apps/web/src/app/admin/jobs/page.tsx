import { AdminModuleView } from "@/components/admin/AdminModuleView";

export default function AdminJobsPage() {
  return (
    <AdminModuleView
      title="Jobs & Bulk Tasks"
      subtitle="Execute bulk device actions: push firmware rollouts, sync automation configs, restart nodes, and collect diagnostics."
      metrics={[
        { label: "Active Jobs", value: "2", hint: "Staged rollout running" },
        { label: "Completed (30d)", value: "148", hint: "99.1% ACK rate" },
        { label: "Failed / Expired", value: "4", hint: "Offline beyond TTL" },
        { label: "Queued Commands", value: "11", hint: "Awaiting reconnect" },
      ]}
      tableTitle="Recent Bulk Jobs"
      items={[
        { name: "OTA Rollout v2.4.1 (Canary → Stable)", detail: "Signed HTTPS SHA-256 push to Greenridge fleet", meta: "294 targets · 92% acked", status: "water", badge: "RUNNING" },
        { name: "Sync Max Runtime Safety Policy", detail: "Enforce 45 min max pump runtime cutoff locally", meta: "1,742 targets · 100% synced", status: "ok", badge: "COMPLETED" },
        { name: "Subnode Watchdog Diagnostic Ping", detail: "Request RSSI & UART frame error counters", meta: "84 targets · 83 acked", status: "ok", badge: "COMPLETED" },
      ]}
    />
  );
}
