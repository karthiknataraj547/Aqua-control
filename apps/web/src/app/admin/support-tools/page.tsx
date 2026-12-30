import { AdminModuleView } from "@/components/admin/AdminModuleView";

export default function AdminSupportToolsPage() {
  return (
    <AdminModuleView
      title="Support Tools"
      subtitle="Customer troubleshooting utilities, device ownership verification, reset queue controls, and ticket shortcuts."
      metrics={[
        { label: "Open Tickets", value: "29", hint: "See Rules & Alerts queue" },
        { label: "Decommission Flow", value: "SECURE", hint: "Immediate MQTT revoke" },
        { label: "Command TTL", value: "60s", hint: "Max 300s expiry" },
        { label: "Attachment Cap", value: "25 MB", hint: "JPEG, PNG, WebP, MP4, MOV" },
      ]}
      tableTitle="Operator Utilities"
      items={[
        { name: "Remote Decommission / Reset", detail: "Revoke cloud credentials immediately & queue factory reset if offline", meta: "POST /api/devices/:id/decommission", status: "ok", badge: "AVAILABLE" },
        { name: "Signed E-STOP / Clear E-STOP", detail: "Issue HMAC-signed safety latch or authorized reset command", meta: "/admin/devices/[id]", status: "ok", badge: "AVAILABLE" },
        { name: "Ticket Attachment Validator", detail: "Server-side MIME & size guard before object storage upload", meta: "POST /api/tickets/:id/attachments", status: "ok", badge: "ACTIVE" },
        { name: "User Account Inspection", detail: "Expandable device list, device health & telemetry under each user card", meta: "/admin/users", status: "water", badge: "LIVE" },
      ]}
    />
  );
}
