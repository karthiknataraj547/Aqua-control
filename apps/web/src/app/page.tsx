import Link from "next/link";
import { ArrowRight, Droplets, ShieldCheck, Cpu, Activity } from "lucide-react";

export default function HomePage() {
  return (
    <main className="min-h-screen flex flex-col justify-between px-6 py-12 max-w-6xl mx-auto">
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-ambercore-500/15 border border-ambercore-500/40 flex items-center justify-center shadow-amber-sm">
            <Droplets className="w-5 h-5 text-ambercore-400" />
          </div>
          <div>
            <p className="font-bold tracking-tight text-lg">AquaControl</p>
            <p className="text-[11px] uppercase tracking-[0.2em] text-ink-muted">
              IoT Water Platform
            </p>
          </div>
        </div>
        <Link
          href="/admin"
          className="aqua-amber-btn px-5 py-2.5 rounded-full text-sm font-semibold inline-flex items-center gap-2 hover:opacity-95 transition"
        >
          Open Admin Panel <ArrowRight className="w-4 h-4" />
        </Link>
      </header>

      <section className="py-16 grid lg:grid-cols-12 gap-12 items-center">
        <div className="lg:col-span-7 space-y-6">
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-ambercore-400">
            01 · Local-First Water Control
          </p>
          <h1 className="text-4xl sm:text-6xl font-bold leading-[1.06] tracking-tight">
            Every tank, every pump, <span className="text-ambercore-400">always safe.</span>
          </h1>
          <p className="text-ink-secondary text-lg max-w-xl leading-relaxed">
            Production-ready ESP32 Main &amp; Sub Node telemetry over ESP-NOW and MQTT TLS,
            with local-first safety interlocks, TimescaleDB 365+ day retention, Flutter
            mobile dashboards, and AquaControl Admin fleet diagnostics.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              href="/admin"
              className="aqua-amber-btn px-6 py-3 rounded-full text-sm font-semibold inline-flex items-center gap-2"
            >
              Launch AquaControl Admin <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/api/health"
              className="px-6 py-3 rounded-full text-sm font-medium border border-white/10 bg-white/5 hover:bg-white/10 transition"
            >
              API Health Check
            </Link>
          </div>
        </div>

        <div className="lg:col-span-5 grid gap-4">
          {[
            {
              icon: Cpu,
              title: "Two-Node ESP32 Architecture",
              desc: "A02YYUW waterproof UART ultrasonic + analog TDS with CRC16 ESP-NOW heartbeats.",
            },
            {
              icon: ShieldCheck,
              title: "Local-First Safety Interlocks",
              desc: "Latched E-STOP, subnode disconnect blocking, dry-run & max-runtime cutoff without cloud dependency.",
            },
            {
              icon: Activity,
              title: "365+ Day TimescaleDB Analytics",
              desc: "Compressed hypertables, continuous rollups, and RLS multi-tenant isolation.",
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="aqua-card p-5 flex items-start gap-4">
                <div className="w-10 h-10 shrink-0 rounded-2xl bg-ambercore-500/10 border border-ambercore-500/25 flex items-center justify-center">
                  <Icon className="w-5 h-5 text-ambercore-400" />
                </div>
                <div>
                  <h2 className="font-semibold text-sm">{item.title}</h2>
                  <p className="text-xs text-ink-secondary mt-1 leading-relaxed">{item.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <footer className="border-t border-white/5 pt-6 flex flex-wrap justify-between gap-4 text-xs text-ink-muted">
        <span>AquaControl Platform · Next.js + TimescaleDB + EMQX + ESP32 + Flutter</span>
        <span className="font-mono">Retention Policy: 400 days</span>
      </footer>
    </main>
  );
}
