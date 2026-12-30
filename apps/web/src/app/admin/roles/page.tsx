import { AdminModuleView } from "@/components/admin/AdminModuleView";

export default function AdminRolesPage() {
  return (
    <AdminModuleView
      title="Roles & Permissions (RBAC)"
      subtitle="Role-based access control enforced server-side alongside PostgreSQL Row-Level Security (RLS)."
      metrics={[
        { label: "Roles Defined", value: "4", hint: "admin, support, operator, user" },
        { label: "RLS Policies", value: "10", hint: "Tenant-isolated tables" },
        { label: "CSRF & Origin Guard", value: "ON", hint: "Next.js middleware" },
        { label: "MFA / Session TTL", value: "30d", hint: "HTTP-only hashed tokens" },
      ]}
      tableTitle="Access Control Matrix"
      items={[
        { name: "admin", detail: "Full fleet, firmware OTA, user suspend, audit logs & system settings", meta: "app_is_admin() = TRUE", status: "warn", badge: "PRIVILEGED" },
        { name: "support", detail: "Read users/devices, live diagnostics, manage & resolve tickets", meta: "No firmware publish / suspend", status: "water", badge: "STAFF" },
        { name: "operator", detail: "Monitor assigned fleet devices, execute pump/E-STOP commands", meta: "Scoped to assigned properties", status: "ok", badge: "OPERATIONS" },
        { name: "user", detail: "Own properties, tanks, devices, telemetry, automation & tickets only", meta: "owner_id = app_user_id()", status: "ok", badge: "TENANT" },
      ]}
    />
  );
}
