export function StatusPill({
  status,
  label,
}: {
  status: "ok" | "warn" | "danger" | "water" | "muted";
  label: string;
}) {
  const styles = {
    ok: "bg-emerald-500/12 text-emerald-300 border-emerald-500/30",
    warn: "bg-ambercore-500/12 text-ambercore-300 border-ambercore-500/35",
    danger: "bg-red-500/12 text-red-300 border-red-500/35",
    water: "bg-sky-500/12 text-sky-300 border-sky-500/35",
    muted: "bg-white/5 text-ink-secondary border-white/10",
  };
  const dot = {
    ok: "bg-emerald-400",
    warn: "bg-ambercore-400",
    danger: "bg-red-400",
    water: "bg-sky-400",
    muted: "bg-ink-muted",
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border ${styles[status]}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${dot[status]}`} />
      {label}
    </span>
  );
}
