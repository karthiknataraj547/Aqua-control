import { AdminModuleView } from "@/components/admin/AdminModuleView";

export default function AdminIntegrationsPage() {
  return (
    <AdminModuleView
      title="Integrations & Connectors"
      subtitle="REST APIs, Webhooks, Google OAuth, FCM Push, S3/MinIO object storage, and cloud connectors."
      metrics={[
        { label: "API Endpoints", value: "29", hint: "OpenAPI 3.1 documented" },
        { label: "Object Storage", value: "MinIO", hint: "S3-compatible ticket uploads" },
        { label: "Postman Suite", value: "7", hint: "0 lint errors / warnings" },
        { label: "SMS OTP Provider", value: "Skipped", hint: "Email auth active for now" },
      ]}
      tableTitle="Connected Services"
      items={[
        { name: "Google OAuth 2.0", detail: "Optional sign-in for web & Flutter mobile", meta: "POST /api/auth/google", status: "warn", badge: "SET CLIENT ID" },
        { name: "MinIO / S3 Attachments", detail: "Ticket images & videos (<= 25 MB MIME checked)", meta: "http://minio:9000", status: "ok", badge: "READY" },
        { name: "Firebase Cloud Messaging (FCM)", detail: "Push alerts for pump start, tank full, subnode drop", meta: "Set FCM_SERVICE_ACCOUNT_JSON", status: "warn", badge: "OPTIONAL" },
        { name: "AWS IoT / Azure / GCP Connectors", detail: "External telemetry webhook export adapter", meta: "OpenAPI 3.1 compatible", status: "muted", badge: "AVAILABLE" },
      ]}
    />
  );
}
