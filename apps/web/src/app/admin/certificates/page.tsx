import { AdminModuleView } from "@/components/admin/AdminModuleView";

export default function AdminCertificatesPage() {
  return (
    <AdminModuleView
      title="Certificates & Keys"
      subtitle="Manage EMQX MQTT TLS certificates, per-device HMAC signing keys, and credential rotation."
      metrics={[
        { label: "Broker TLS", value: "TLS 1.3", hint: "Port 8883 MQTT over TLS" },
        { label: "Device Keys", value: "AES-256", hint: "GCM encrypted at rest" },
        { label: "Revoked Devices", value: "12", hint: "Blocked at EMQX webhook" },
        { label: "Dev Cert Validity", value: "365d", hint: "infra/emqx/certs/" },
      ]}
      tableTitle="Active Certificates & Key Material"
      items={[
        { name: "EMQX Broker Server Cert", detail: "CN=mqtt.aquacontrol.local mounted read-only in EMQX", meta: "infra/emqx/certs/cert.pem", status: "ok", badge: "VALID (365d)" },
        { name: "AquaControl Dev Root CA", detail: "Pin in firmware/main_node/src/ca_cert.h for production", meta: "infra/emqx/certs/cacert.pem", status: "ok", badge: "ACTIVE" },
        { name: "Command HMAC Signing Keys", detail: "Unique per-device secret encrypted with ENCRYPTION_KEY_HEX", meta: "device_credentials.command_hmac_enc", status: "ok", badge: "ENCRYPTED" },
        { name: "Revoked Credentials", detail: "Immediately denied by /api/emqx/auth & /api/emqx/acl", meta: "revoked_at IS NOT NULL", status: "danger", badge: "DENY-LISTED" },
      ]}
    />
  );
}
