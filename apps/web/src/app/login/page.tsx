"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Droplets, ShieldCheck, ArrowRight } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submitAuth(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          email: email.trim(),
          password,
          ...(mode === "register" ? { fullName: fullName.trim() } : {}),
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Authentication failed");
      router.push("/admin");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center p-6">
      <div className="aqua-card w-full max-w-md p-8 space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-full bg-ambercore-500/15 border border-ambercore-500/40 flex items-center justify-center shadow-amber-sm">
            <Droplets className="w-5 h-5 text-ambercore-400" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight">AquaControl Sign In</h1>
            <p className="text-xs text-ink-secondary">Email authentication · OTP deferred</p>
          </div>
        </div>

        <div className="grid grid-cols-2 p-1 rounded-full bg-white/[0.04] border border-white/[0.08] text-xs font-semibold">
          <button
            type="button"
            onClick={() => setMode("login")}
            className={`py-2 rounded-full transition ${
              mode === "login" ? "aqua-amber-btn" : "text-ink-secondary hover:text-ink-primary"
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => setMode("register")}
            className={`py-2 rounded-full transition ${
              mode === "register" ? "aqua-amber-btn" : "text-ink-secondary hover:text-ink-primary"
            }`}
          >
            Create Account
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/35 text-xs text-red-300">
            {error}
          </div>
        )}

        <form onSubmit={submitAuth} className="space-y-4">
          {mode === "register" && (
            <label className="block space-y-1.5">
              <span className="text-[11px] uppercase tracking-[0.18em] text-ink-muted font-semibold">
                Full Name
              </span>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Arjun Nair"
                className="w-full px-4 py-3 rounded-2xl bg-white/[0.04] border border-white/[0.1] focus:border-ambercore-400 outline-none text-sm"
              />
            </label>
          )}
          <label className="block space-y-1.5">
            <span className="text-[11px] uppercase tracking-[0.18em] text-ink-muted font-semibold">
              Email Address
            </span>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@aquacontrol.local"
              className="w-full px-4 py-3 rounded-2xl bg-white/[0.04] border border-white/[0.1] focus:border-ambercore-400 outline-none text-sm"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-[11px] uppercase tracking-[0.18em] text-ink-muted font-semibold">
              Password
            </span>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-4 py-3 rounded-2xl bg-white/[0.04] border border-white/[0.1] focus:border-ambercore-400 outline-none text-sm"
            />
          </label>
          <button
            disabled={busy}
            className="w-full aqua-amber-btn py-3 rounded-full text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {busy ? "Please wait…" : mode === "login" ? "Sign In" : "Create Account"}
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <Link
          href="/admin"
          className="block w-full text-center py-2.5 rounded-full text-xs font-medium border border-white/10 bg-white/[0.03] text-ink-secondary hover:text-ink-primary hover:bg-white/[0.07] transition"
        >
          Open AquaControl Admin Preview
        </Link>

        <div className="pt-4 border-t border-white/[0.06] flex items-center gap-2 text-[11px] text-ink-muted">
          <ShieldCheck className="w-4 h-4 text-status-ok shrink-0" />
          <span>Protected by scrypt hashing, HTTP-only sessions, RBAC, and PostgreSQL RLS.</span>
        </div>
      </div>
    </main>
  );
}
