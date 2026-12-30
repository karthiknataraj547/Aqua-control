import { Cpu, Waves, Wifi, WifiOff } from "lucide-react";

export function NodeLinkVisualizer({
  mainOnline,
  subOnline,
  espnowRssiDbm,
  lastTimestamp,
}: {
  mainOnline: boolean;
  subOnline: boolean;
  espnowRssiDbm: number;
  lastTimestamp: string;
}) {
  const linkHealthy = mainOnline && subOnline;
  return (
    <div className="aqua-card p-5">
      <div className="flex items-center justify-between mb-4">
        <p className="text-[11px] uppercase tracking-[0.16em] text-ink-muted font-semibold">
          ESP-NOW Node Topology
        </p>
        <span className="font-mono text-[11px] text-ink-secondary">
          Last packet: {lastTimestamp}
        </span>
      </div>

      <div className="flex items-center justify-between gap-4">
        <div
          className={`flex flex-col items-center p-4 rounded-2xl border min-w-[120px] ${
            mainOnline
              ? "bg-emerald-500/10 border-emerald-500/35"
              : "bg-red-500/10 border-red-500/35"
          }`}
        >
          <Cpu className={`w-6 h-6 ${mainOnline ? "text-emerald-300" : "text-red-400"}`} />
          <span className="text-xs font-semibold mt-2">Main Node</span>
          <span className="text-[10px] font-mono text-ink-muted mt-0.5">
            {mainOnline ? "ONLINE" : "OFFLINE"}
          </span>
        </div>

        <div className="flex-1 flex flex-col items-center gap-1.5">
          <div className="flex items-center gap-2">
            {linkHealthy ? (
              <Wifi className="w-4 h-4 text-emerald-400 animate-pulse" />
            ) : (
              <WifiOff className="w-4 h-4 text-red-400" />
            )}
            <span className={`font-mono text-xs ${linkHealthy ? "text-emerald-300" : "text-red-300"}`}>
              {linkHealthy ? `${espnowRssiDbm} dBm` : "LINK LOST"}
            </span>
          </div>
          <div className="w-full h-[3px] rounded-full bg-white/10 overflow-hidden relative">
            <div
              className={`h-full rounded-full transition-all ${
                linkHealthy
                  ? "w-full bg-gradient-to-r from-emerald-500 via-ambercore-400 to-emerald-500 animate-pulse"
                  : "w-1/3 bg-red-500/70"
              }`}
            />
          </div>
          <span className="text-[10px] uppercase tracking-widest text-ink-muted">
            ESP-NOW 2.4 GHz
          </span>
        </div>

        <div
          className={`flex flex-col items-center p-4 rounded-2xl border min-w-[120px] ${
            subOnline
              ? "bg-emerald-500/10 border-emerald-500/35"
              : "bg-red-500/10 border-red-500/35"
          }`}
        >
          <Waves className={`w-6 h-6 ${subOnline ? "text-water-glow" : "text-red-400"}`} />
          <span className="text-xs font-semibold mt-2">Sub Node</span>
          <span className="text-[10px] font-mono text-ink-muted mt-0.5">
            {subOnline ? "ONLINE" : "DISCONNECTED"}
          </span>
        </div>
      </div>
    </div>
  );
}
