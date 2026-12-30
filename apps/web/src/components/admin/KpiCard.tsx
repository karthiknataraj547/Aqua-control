import type { LucideIcon } from "lucide-react";

interface KpiCardProps {
  label: string;
  value: string | number;
  hint?: string;
  icon: LucideIcon;
  tone?: "amber" | "ok" | "water" | "danger" | "neutral";
}

const TONE_MAP = {
  amber: "text-ambercore-400 bg-ambercore-500/12 border-ambercore-500/30",
  ok: "text-status-ok bg-emerald-500/10 border-emerald-500/25",
  water: "text-water-glow bg-sky-500/10 border-sky-500/25",
  danger: "text-status-danger bg-red-500/10 border-red-500/25",
  neutral: "text-ink-secondary bg-white/5 border-white/10",
};

export function KpiCard({ label, value, hint, icon: Icon, tone = "neutral" }: KpiCardProps) {
  return (
    <div className="aqua-card p-5 hover:border-ambercore-500/30 transition-colors">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] uppercase tracking-[0.14em] text-ink-muted font-semibold">
            {label}
          </p>
          <p className="text-2xl font-bold tracking-tight mt-2 text-ink-primary">{value}</p>
          {hint && <p className="text-[11px] text-ink-secondary mt-1">{hint}</p>}
        </div>
        <div className={`w-10 h-10 rounded-2xl border flex items-center justify-center ${TONE_MAP[tone]}`}>
          <Icon className="w-4 h-4" />
        </div>
      </div>
    </div>
  );
}
