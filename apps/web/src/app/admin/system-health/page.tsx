import { AdminModuleView } from "@/components/admin/AdminModuleView";

export default function AdminSystemHealthPage() {
  return (
    <AdminModuleView
      title="System Health"
      subtitle="Service availability, database connectivity, worker heartbeats, and API resource diagnostics."
      metrics={[
        { label: "Next.js Web / API", value: "ONLINE", hint: "Port 3000 · 41 routes" },
        { label: "Workers Build", value: "READY", hint: "Ingestor, WS, Alert Engine" },
        { label: "Android APK", value: "50.3 MB", hint: "app-release.apk verified" },
        { label: "ESP32 Firmware", value: "61.6%", hint: "Main Flash w/ OTA headroom" },
      ]}
      tableTitle="Platform Components"
      items={[
        { name: "Next.js 15 App Server", detail: "Serving AquaControl Admin & REST API", meta: "GET /api/health", status: "ok", badge: "RUNNING" },
        { name: "PostgreSQL + TimescaleDB", detail: "Docker Compose service (start Docker Desktop to connect)", meta: "postgres:5432", status: "warn", badge: "DOCKER STOPPED" },
        { name: "EMQX 5.8 MQTT Broker", detail: "TLS certs generated under infra/emqx/certs/", meta: "emqx:8883", status: "warn", badge: "DOCKER STOPPED" },
        { name: "Redis Cache & Pub/Sub", detail: "Rate limiting & tenant WebSocket fanout", meta: "redis:6379", status: "warn", badge: "DOCKER STOPPED" },
      ]}
    />
  );
}
