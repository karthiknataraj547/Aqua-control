import { AdminModuleView } from "@/components/admin/AdminModuleView";

export default function AdminFeaturesPage() {
  return (
    <AdminModuleView
      title="Feature Toggles"
      subtitle="Enable or disable platform modules safely across web admin and Flutter mobile clients."
      metrics={[
        { label: "Enabled Modules", value: "6", hint: "Core production features" },
        { label: "Deferred / Off", value: "2", hint: "SMS OTP, LoRaWAN backhaul" },
        { label: "Safety Interlocks", value: "LOCKED ON", hint: "Cannot be disabled remotely" },
        { label: "Preview Mode", value: "DEV ONLY", hint: "Disabled in production" },
      ]}
      tableTitle="Module Flags"
      items={[
        { name: "Local-First Pump Safety FSM", detail: "E-STOP latch, subnode timeout, dry-run, max runtime", meta: "hardware_enforced = true", status: "ok", badge: "ALWAYS ON" },
        { name: "Email & Password Auth", detail: "Primary sign-in across web admin & Flutter app", meta: "POST /api/auth/login", status: "ok", badge: "ENABLED" },
        { name: "Mobile SMS OTP Auth", detail: "Deferred per current deployment preference", meta: "OTP_PROVIDER=disabled", status: "muted", badge: "SKIPPED" },
        { name: "OTA Firmware Verification", detail: "HTTPS SHA-256 checksum check before flashing", meta: "min_spiffs.csv dual-slot", status: "ok", badge: "ENABLED" },
        { name: "Leakage & Pump Failure Alerts", detail: "Automated anomaly checks in alert-engine", meta: "15s evaluation loop", status: "ok", badge: "ENABLED" },
      ]}
    />
  );
}
