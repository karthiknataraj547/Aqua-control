import { AdminModuleView } from "@/components/admin/AdminModuleView";

export default function AdminLogsPage() {
  return (
    <AdminModuleView
      title="Device & System Logs"
      subtitle="Streamed MQTT events, safety interlock transitions, command ACKs, and backend error logs."
      metrics={[
        { label: "Logged Events (24h)", value: "4,812", hint: "Telemetry + fault events" },
        { label: "Safety Cutoffs", value: "3", hint: "2 subnode, 1 E-STOP" },
        { label: "Invalid Signatures", value: "0", hint: "HMAC verified" },
        { label: "Replay Drops", value: "0", hint: "Dedupe ring active" },
      ]}
      tableTitle="Recent Log Stream"
      items={[
        { name: "AQC-MAIN-0001 · pump_started", detail: "Auto low-level trigger at 24.5% (dry-run OK, subnode OK)", meta: "devices/AQC-MAIN-0001/events", status: "water", badge: "INFO" },
        { name: "AQC-MAIN-0002 · subnode_offline", detail: "Missed ESP-NOW heartbeats > 30s — auto-start blocked", meta: "devices/AQC-MAIN-0002/events", status: "warn", badge: "WARNING" },
        { name: "AQC-MAIN-0004 · estop_activated", detail: "Remote signed E-STOP latched in NVS storage", meta: "devices/AQC-MAIN-0004/ack", status: "danger", badge: "CRITICAL" },
        { name: "aquacontrol-api · health_check", detail: "Server ready on port 3000 (preview data active)", meta: "Next.js 15.5.31", status: "ok", badge: "OK" },
      ]}
    />
  );
}
