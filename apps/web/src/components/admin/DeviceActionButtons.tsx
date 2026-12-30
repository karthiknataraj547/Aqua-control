"use client";

import { useState } from "react";
import { DownloadCloud, ShieldAlert, LockOpen } from "lucide-react";

export function DeviceActionButtons({
  deviceId,
  hardwareId,
  estopLatched,
}: {
  deviceId: string;
  hardwareId: string;
  estopLatched: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  async function send(commandType: "estop" | "clear_estop" | "ota_update") {
    if (
      commandType === "estop" &&
      !window.confirm(`Immediately latch EMERGENCY STOP on ${hardwareId}?`)
    ) {
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/devices/${deviceId}/commands`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          commandType,
          payload:
            commandType === "ota_update"
              ? { checkLatest: true }
              : undefined,
        }),
      });
      const data = (await res.json()) as { error?: string; status?: string; commandId?: string };
      if (!res.ok) throw new Error(data.error ?? "Command rejected");
      setFeedback(`Command ${data.status}: ${data.commandId}`);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Failed to dispatch command");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-2">
      <div className="flex flex-wrap gap-2">
        <button
          disabled={busy}
          onClick={() => send("ota_update")}
          className="px-4 py-2 rounded-full text-xs font-semibold border border-ambercore-500/35 bg-ambercore-500/10 text-ambercore-300 inline-flex items-center gap-1.5 hover:bg-ambercore-500/20 disabled:opacity-50"
        >
          <DownloadCloud className="w-3.5 h-3.5" /> Check OTA Update
        </button>
        {estopLatched ? (
          <button
            disabled={busy}
            onClick={() => send("clear_estop")}
            className="px-4 py-2 rounded-full text-xs font-semibold border border-emerald-500/40 bg-emerald-500/15 text-emerald-300 inline-flex items-center gap-1.5 hover:bg-emerald-500/25 disabled:opacity-50"
          >
            <LockOpen className="w-3.5 h-3.5" /> Clear E-STOP
          </button>
        ) : (
          <button
            disabled={busy}
            onClick={() => send("estop")}
            className="px-4 py-2 rounded-full text-xs font-semibold border border-red-500/40 bg-red-500/15 text-red-300 inline-flex items-center gap-1.5 hover:bg-red-500/25 disabled:opacity-50"
          >
            <ShieldAlert className="w-3.5 h-3.5" /> Trigger E-STOP
          </button>
        )}
      </div>
      {feedback && (
        <span className="text-[11px] font-mono text-ambercore-300">{feedback}</span>
      )}
    </div>
  );
}
