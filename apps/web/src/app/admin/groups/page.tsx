import { AdminModuleView } from "@/components/admin/AdminModuleView";

export default function AdminGroupsPage() {
  return (
    <AdminModuleView
      title="Device Groups & Fleets"
      subtitle="Organize ESP32 controllers and tanks by location, building type, or customer project."
      metrics={[
        { label: "Total Fleets", value: "6", hint: "Residential & commercial clusters" },
        { label: "Grouped Devices", value: "1,742", hint: "100% assigned to a fleet" },
        { label: "Healthy Fleets", value: "5 / 6", hint: "1 fleet has subnode alerts" },
        { label: "Properties Linked", value: "1,318", hint: "Multi-property enabled" },
      ]}
      tableTitle="Active Fleets"
      items={[
        { name: "Kochi Residential Overhead", detail: "2,000L–5,000L rooftop cylindrical tanks", meta: "612 devices · v2.4.1", status: "ok", badge: "HEALTHY" },
        { name: "Palm Heights Villas", detail: "High-capacity villas with dual sumps", meta: "84 devices · v2.4.1", status: "warn", badge: "1 SUB OFFLINE" },
        { name: "Greenridge Apartments", detail: "Multi-wing shared tank controllers", meta: "294 devices · v2.3.8", status: "ok", badge: "HEALTHY" },
        { name: "Commercial Water Towers", detail: "Industrial contactor pump deployments", meta: "48 devices · v2.4.1", status: "water", badge: "MONITORED" },
      ]}
    />
  );
}
