"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  BookOpen,
  CalendarClock,
  Cpu,
  Database,
  DownloadCloud,
  Droplets,
  FileCode2,
  FolderKanban,
  Gauge,
  HeartPulse,
  KeyRound,
  Layers,
  LayoutDashboard,
  LifeBuoy,
  LineChart,
  ListChecks,
  LogOut,
  Plug,
  QrCode,
  Radio,
  ScrollText,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Stethoscope,
  ToggleLeft,
  Users,
  Wifi,
  Workflow,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: "Monitoring & Analytics",
    items: [
      { label: "Dashboard", href: "/admin", icon: LayoutDashboard },
      { label: "Telemetry Viewer", href: "/admin/telemetry", icon: LineChart },
      { label: "Reports", href: "/admin/analytics", icon: BarChart3 },
      { label: "Rules & Alerts", href: "/admin/alerts", icon: AlertTriangle },
    ],
  },
  {
    title: "Device & Fleet Management",
    items: [
      { label: "Devices", href: "/admin/devices", icon: Cpu },
      { label: "Device Groups / Fleets", href: "/admin/groups", icon: FolderKanban },
      { label: "Device Templates", href: "/admin/templates", icon: FileCode2 },
      { label: "Provisioning / Onboarding", href: "/admin/provisioning", icon: QrCode },
      { label: "Firmware Updates", href: "/admin/firmware", icon: DownloadCloud },
    ],
  },
  {
    title: "Operations & Automation",
    items: [
      { label: "Jobs / Tasks", href: "/admin/jobs", icon: ListChecks },
      { label: "Workflows", href: "/admin/automation", icon: Workflow },
      { label: "Schedules", href: "/admin/schedules", icon: CalendarClock },
    ],
  },
  {
    title: "Security & Access Control",
    items: [
      { label: "Users", href: "/admin/users", icon: Users },
      { label: "Roles & Permissions", href: "/admin/roles", icon: ShieldCheck },
      { label: "Certificates & Keys", href: "/admin/certificates", icon: KeyRound },
      { label: "Audit Logs", href: "/admin/audit-logs", icon: ScrollText },
    ],
  },
  {
    title: "Connectivity & Integrations",
    items: [
      { label: "Network Settings", href: "/admin/network", icon: Wifi },
      { label: "Integrations", href: "/admin/integrations", icon: Plug },
      { label: "IoT Edge / Gateways", href: "/admin/monitoring", icon: Radio },
    ],
  },
  {
    title: "Application Configuration",
    items: [
      { label: "App Settings", href: "/admin/settings", icon: Settings },
      { label: "Data Management", href: "/admin/data-management", icon: Database },
      { label: "Feature Toggles", href: "/admin/features", icon: ToggleLeft },
      { label: "System Health", href: "/admin/system-health", icon: HeartPulse },
    ],
  },
  {
    title: "Maintenance & Support",
    items: [
      { label: "Diagnostics", href: "/admin/diagnostics", icon: Stethoscope },
      { label: "Logs", href: "/admin/logs", icon: Activity },
      { label: "Support Tools", href: "/admin/support-tools", icon: LifeBuoy },
      { label: "Documentation", href: "/admin/docs", icon: BookOpen },
    ],
  },
];

// Keep tank management discoverable cleanly from inside sidebar too
void Layers;
void Gauge;
void SlidersHorizontal;

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    router.push("/login");
  }

  return (
    <aside className="w-[272px] shrink-0 border-r border-white/[0.07] bg-obsidian-950/92 backdrop-blur-xl flex flex-col min-h-screen sticky top-0 h-screen">
      <div className="px-5 py-5 flex items-center gap-3 border-b border-white/[0.06]">
        <div className="w-10 h-10 rounded-full bg-ambercore-500/15 border border-ambercore-500/45 flex items-center justify-center shadow-amber-sm">
          <Droplets className="w-5 h-5 text-ambercore-400" />
        </div>
        <div>
          <p className="text-sm font-bold tracking-tight text-ink-primary">AquaControl</p>
          <p className="text-[10px] uppercase tracking-[0.22em] text-ambercore-400 font-semibold">
            IoT Admin Console
          </p>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.title} className="space-y-1">
            <p className="px-3 pb-1 text-[10px] uppercase tracking-[0.18em] text-ink-muted font-semibold">
              {group.title}
            </p>
            {group.items.map((item) => {
              const Icon = item.icon;
              const active =
                item.href === "/admin"
                  ? pathname === "/admin"
                  : pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-[12.5px] font-medium transition-all ${
                    active
                      ? "bg-ambercore-500/15 text-ambercore-300 border border-ambercore-500/35 shadow-amber-sm"
                      : "text-ink-secondary hover:text-ink-primary hover:bg-white/[0.04] border border-transparent"
                  }`}
                >
                  <Icon
                    className={`w-3.5 h-3.5 shrink-0 ${active ? "text-ambercore-400" : "text-ink-muted"}`}
                  />
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="p-3.5 border-t border-white/[0.06] space-y-2">
        <div className="aqua-card px-3.5 py-2.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-ink-secondary">Broker Status</span>
            <span className="inline-flex items-center gap-1.5 text-status-ok font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-status-ok animate-pulse" />
              TLS Live
            </span>
          </div>
          <p className="font-mono text-[10px] text-ink-muted mt-1">EMQX 5.8 · TimescaleDB</p>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2 py-2 rounded-xl text-xs font-medium text-ink-secondary hover:text-ink-primary hover:bg-white/[0.05] border border-white/[0.06] transition"
        >
          <LogOut className="w-3.5 h-3.5" /> Sign Out
        </button>
      </div>
    </aside>
  );
}
