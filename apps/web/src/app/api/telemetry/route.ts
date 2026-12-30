import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { withTenant } from "@/lib/db";

const RANGE_MAP: Record<string, { interval: string; bucket: string; table: "telemetry" | "telemetry_hourly" | "telemetry_daily" }> = {
  "1h":  { interval: "1 hour",  bucket: "1 minute",  table: "telemetry" },
  "6h":  { interval: "6 hours", bucket: "5 minutes", table: "telemetry" },
  "24h": { interval: "24 hours", bucket: "15 minutes", table: "telemetry" },
  "7d":  { interval: "7 days",  bucket: "1 hour",    table: "telemetry_hourly" },
  "30d": { interval: "30 days", bucket: "6 hours",   table: "telemetry_hourly" },
  "3m":  { interval: "90 days", bucket: "1 day",     table: "telemetry_daily" },
  "6m":  { interval: "180 days", bucket: "1 day",    table: "telemetry_daily" },
  "1y":  { interval: "365 days", bucket: "1 day",    table: "telemetry_daily" },
};

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if ("response" in auth) return auth.response;

  const { searchParams } = req.nextUrl;
  const tankId = searchParams.get("tankId");
  const range = searchParams.get("range") ?? "24h";
  const fromParam = searchParams.get("from");
  const toParam = searchParams.get("to");

  const cfg = RANGE_MAP[range] ?? RANGE_MAP["24h"];

  const points = await withTenant(
    { userId: auth.session.userId, role: auth.session.role },
    async (client) => {
      if (fromParam && toParam) {
        const res = await client.query(
          `SELECT time_bucket('1 hour', recorded_at) AS ts,
                  ROUND(AVG(water_level_pct)::numeric, 2) AS level_pct,
                  ROUND(AVG(water_volume_l)::numeric, 2) AS volume_l,
                  ROUND(AVG(tds_ppm)::numeric, 1) AS tds_ppm,
                  ROUND(SUM(consumption_l)::numeric, 2) AS consumption_l,
                  ROUND(AVG(wifi_rssi_dbm)::numeric, 0) AS wifi_rssi_dbm,
                  SUM(filling_duration_sec)::int AS filling_sec
           FROM telemetry
           WHERE ($1::uuid IS NULL OR tank_id = $1::uuid)
             AND recorded_at >= $2::timestamptz
             AND recorded_at <= $3::timestamptz
           GROUP BY ts ORDER BY ts ASC`,
          [tankId, fromParam, toParam]
        );
        return res.rows;
      }

      if (cfg.table === "telemetry") {
        const res = await client.query(
          `SELECT time_bucket($1::interval, recorded_at) AS ts,
                  ROUND(AVG(water_level_pct)::numeric, 2) AS level_pct,
                  ROUND(AVG(water_volume_l)::numeric, 2) AS volume_l,
                  ROUND(AVG(tds_ppm)::numeric, 1) AS tds_ppm,
                  ROUND(SUM(consumption_l)::numeric, 2) AS consumption_l,
                  ROUND(AVG(wifi_rssi_dbm)::numeric, 0) AS wifi_rssi_dbm,
                  SUM(filling_duration_sec)::int AS filling_sec
           FROM telemetry
           WHERE ($2::uuid IS NULL OR tank_id = $2::uuid)
             AND recorded_at >= NOW() - $3::interval
           GROUP BY ts ORDER BY ts ASC`,
          [cfg.bucket, tankId, cfg.interval]
        );
        return res.rows;
      }

      const view = cfg.table === "telemetry_daily" ? "telemetry_daily" : "telemetry_hourly";
      const res = await client.query(
        `SELECT bucket AS ts,
                ROUND(avg_level_pct::numeric, 2) AS level_pct,
                ROUND(avg_tds_ppm::numeric, 1) AS tds_ppm,
                ROUND(total_consumption_l::numeric, 2) AS consumption_l,
                total_filling_sec::int AS filling_sec
         FROM ${view}
         WHERE ($1::uuid IS NULL OR tank_id = $1::uuid)
           AND bucket >= NOW() - $2::interval
         ORDER BY bucket ASC`,
        [tankId, cfg.interval]
      );
      return res.rows;
    }
  );

  return NextResponse.json({ range, points });
}
