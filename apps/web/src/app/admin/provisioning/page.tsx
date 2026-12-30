import { AdminModuleView } from "@/components/admin/AdminModuleView";

export default function AdminProvisioningPage() {
  return (
    <AdminModuleView
      title="Provisioning & Onboarding"
      subtitle="Register factory identities, assign Proof-of-Possession codes, and issue per-device MQTT credentials."
      metrics={[
        { label: "Ready to Claim", value: "184", hint: "Factory-registered hardware IDs" },
        { label: "BLE Claimed Today", value: "19", hint: "PoP-verified onboarding" },
        { label: "Pending Reset Queue", value: "3", hint: "Offline decommissioned nodes" },
        { label: "Auth Failure Blocks", value: "0", hint: "Unauthorized claim attempts" },
      ]}
      tableTitle="Onboarding Queue & Recent Claims"
      items={[
        { name: "AQC-MAIN-0214", detail: "Factory identity created with PoP hash & MQTT credential slot", meta: "AA:BB:CC:DD:F0:14", status: "water", badge: "AWAITING CLAIM" },
        { name: "AQC-MAIN-0001", detail: "Claimed via Flutter BLE wizard (Lakeview Residence)", meta: "POST /api/devices/provision", status: "ok", badge: "PROVISIONED" },
        { name: "AQC-MAIN-0098", detail: "Cloud creds revoked; factory_reset queued for next connect", meta: "pending_factory_reset=true", status: "warn", badge: "RESET QUEUED" },
      ]}
    />
  );
}
