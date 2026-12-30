import { redirect } from "next/navigation";
import { Sidebar } from "@/components/admin/Sidebar";
import { getSession } from "@/lib/auth";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  // Enforce RBAC in production; allow dev preview browsing only when explicitly opted in.
  const allowDevPreview =
    process.env.NODE_ENV !== "production" && process.env.ALLOW_DEV_PREVIEW_DATA === "true";

  if (!allowDevPreview) {
    const session = await getSession();
    if (!session || (session.role !== "admin" && session.role !== "support")) {
      redirect("/login");
    }
  }

  return (
    <div className="min-h-screen flex bg-obsidian-900 text-ink-primary">
      <Sidebar />
      <div className="flex-1 min-w-0 flex flex-col">{children}</div>
    </div>
  );
}
