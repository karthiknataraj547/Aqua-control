import { Bell, Search } from "lucide-react";

interface TopBarProps {
  title: string;
  subtitle: string;
  openAlerts?: number;
  previewBadge?: boolean;
}

export function TopBar({ title, subtitle, openAlerts = 0, previewBadge = false }: TopBarProps) {
  return (
    <header className="sticky top-0 z-20 px-7 py-5 border-b border-white/[0.06] bg-obsidian-900/80 backdrop-blur-xl flex items-center justify-between gap-4">
      <div>
        <div className="flex items-center gap-2.5">
          <h1 className="text-xl font-bold tracking-tight text-ink-primary">{title}</h1>
          {previewBadge && (
            <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded-full bg-ambercore-500/15 text-ambercore-300 border border-ambercore-500/30">
              Preview Data
            </span>
          )}
        </div>
        <p className="text-xs text-ink-secondary mt-0.5">{subtitle}</p>
      </div>

      <div className="flex items-center gap-3">
        <div className="hidden md:flex items-center gap-2 px-3.5 py-2 rounded-full bg-white/[0.04] border border-white/[0.08] text-ink-muted w-64">
          <Search className="w-3.5 h-3.5" />
          <span className="text-xs">Search devices, users, tanks…</span>
        </div>
        <button
          type="button"
          aria-label="Open alerts"
          className="relative w-10 h-10 rounded-full aqua-amber-btn flex items-center justify-center hover:scale-105 transition"
        >
          <Bell className="w-4 h-4 text-obsidian-950" />
          {openAlerts > 0 && (
            <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-status-danger text-[10px] font-bold text-white flex items-center justify-center">
              {openAlerts}
            </span>
          )}
        </button>
      </div>
    </header>
  );
}
