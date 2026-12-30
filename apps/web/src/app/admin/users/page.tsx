import { TopBar } from "@/components/admin/TopBar";
import { UserAccountCards } from "@/components/admin/UserAccountCards";
import { getAdminUserProfiles } from "@/lib/admin-data";

export default async function AdminUsersPage() {
  const profiles = await getAdminUserProfiles();

  return (
    <>
      <TopBar
        title="Users & Connected Devices"
        subtitle="Expand any customer account card to inspect their registered devices, device health, and live telemetry."
      />
      <main className="p-7">
        <UserAccountCards profiles={profiles} />
      </main>
    </>
  );
}
