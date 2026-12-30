import { Pool } from "pg";
import { createClient } from "redis";
import { config } from "./config";

const pool = new Pool({ connectionString: config.databaseUrl, max: 10 });
const redis = createClient({ url: config.redisUrl });

/**
 * Periodic safety & anomaly engine:
 * 1. Marks Main Nodes offline after missed heartbeats.
 * 2. Detects Subnode disconnections, logs critical alerts, notifies owners.
 * 3. Flags unexpected night-time water leakage & high TDS breaches.
 */
async function evaluateSafetyAndAnomalies() {
  // 1. Device offline detection
  const offlineDevices = await pool.query<{ id: string; hardware_id: string; owner_id: string | null }>(
    `UPDATE device_health h
     SET main_online = FALSE, mqtt_connected = FALSE
     FROM devices d
     WHERE h.device_id = d.id
       AND h.main_online = TRUE
       AND h.last_heartbeat_at < NOW() - ($1::int || ' seconds')::interval
       AND NOT d.is_decommissioned
     RETURNING d.id, d.hardware_id, d.owner_id`,
    [config.deviceOfflineSec]
  );

  for (const d of offlineDevices.rows) {
    await pool.query(`UPDATE devices SET health_status = 'offline' WHERE id = $1`, [d.id]);
    await pool.query(
      `INSERT INTO alerts (device_id, owner_id, alert_type, severity, title, message)
       VALUES ($1, $2, 'device_offline', 'warning', 'Controller Offline', $3)`,
      [d.id, d.owner_id, `Main Node ${d.hardware_id} missed heartbeats for > ${config.deviceOfflineSec}s.`]
    );
  }

  // 2. Subnode disconnect watchdog
  const staleSubs = await pool.query<{ id: string; hardware_id: string; owner_id: string | null }>(
    `UPDATE device_health h
     SET sub_online = FALSE, pump_state = CASE WHEN pump_state = 'running' THEN 'fault' ELSE pump_state END
     FROM devices d
     WHERE h.device_id = d.id
       AND h.main_online = TRUE
       AND h.sub_online = TRUE
       AND h.last_espnow_at < NOW() - ($1::int || ' seconds')::interval
     RETURNING d.id, d.hardware_id, d.owner_id`,
    [config.subnodeTimeoutSec]
  );

  for (const d of staleSubs.rows) {
    await pool.query(`UPDATE devices SET health_status = 'warning' WHERE id = $1`, [d.id]);
    await pool.query(
      `INSERT INTO alerts (device_id, owner_id, alert_type, severity, title, message)
       VALUES ($1, $2, 'subnode_disconnected', 'critical', 'Subnode Disconnected', $3)`,
      [d.id, d.owner_id, `Subnode stopped transmitting on ${d.hardware_id}. Auto-start blocked until restored.`]
    );
    if (d.owner_id) {
      await redis.publish(
        `tenant:${d.owner_id}`,
        JSON.stringify({ type: "alert", deviceId: d.id, eventName: "subnode_disconnected", severity: "critical" })
      );
    }
  }

  // 3. TDS threshold alert check (rate-limited: skip if alert already open)
  const highTds = await pool.query<{ device_id: string; tank_id: string; owner_id: string; tds_ppm: string; limit_ppm: string }>(
    `SELECT h.device_id, t.id AS tank_id, t.owner_id, h.tds_ppm, r.tds_max_alert_ppm AS limit_ppm
     FROM device_health h
     JOIN tanks t ON t.device_id = h.device_id
     JOIN automation_rules r ON r.tank_id = t.id
     WHERE h.tds_ppm > r.tds_max_alert_ppm
       AND NOT EXISTS (
         SELECT 1 FROM alerts a
         WHERE a.tank_id = t.id AND a.alert_type = 'high_tds' AND a.resolved_at IS NULL
           AND a.created_at > NOW() - INTERVAL '6 hours'
       )`
  );

  for (const row of highTds.rows) {
    await pool.query(
      `INSERT INTO alerts (device_id, tank_id, owner_id, alert_type, severity, title, message)
       VALUES ($1, $2, $3, 'high_tds', 'warning', 'High TDS Detected', $4)`,
      [row.device_id, row.tank_id, row.owner_id, `TDS reading ${row.tds_ppm} ppm exceeds configured ${row.limit_ppm} ppm threshold.`]
    );
  }

  // 4. Pump Failure Detection (pump running >= 5 min with <= 0.3% water level gain)
  const failedPumps = await pool.query<{
    device_id: string;
    tank_id: string | null;
    owner_id: string | null;
    hardware_id: string;
    gain_pct: string;
  }>(
    `SELECT t.device_id, t.tank_id, t.owner_id, d.hardware_id,
            ROUND((MAX(t.water_level_pct) - MIN(t.water_level_pct))::numeric, 2) AS gain_pct
     FROM telemetry t
     JOIN devices d ON d.id = t.device_id
     WHERE t.recorded_at >= NOW() - INTERVAL '6 minutes'
     GROUP BY t.device_id, t.tank_id, t.owner_id, d.hardware_id
     HAVING COUNT(*) >= 5
        AND BOOL_AND(t.pump_running) = TRUE
        AND (MAX(t.water_level_pct) - MIN(t.water_level_pct)) <= 0.3
        AND NOT EXISTS (
          SELECT 1 FROM alerts a
          WHERE a.device_id = t.device_id AND a.alert_type = 'pump_failure'
            AND a.created_at > NOW() - INTERVAL '30 minutes'
        )`
  );

  for (const row of failedPumps.rows) {
    await pool.query(
      `INSERT INTO alerts (device_id, tank_id, owner_id, alert_type, severity, title, message)
       VALUES ($1, $2, $3, 'pump_failure', 'critical', 'Pump Failure Suspected', $4)`,
      [
        row.device_id,
        row.tank_id,
        row.owner_id,
        `Pump on ${row.hardware_id} ran continuously for 5+ min with only ${row.gain_pct}% level rise.`,
      ]
    );
    if (row.owner_id) {
      await redis.publish(
        `tenant:${row.owner_id}`,
        JSON.stringify({
          type: "alert",
          deviceId: row.device_id,
          eventName: "pump_failure",
          severity: "critical",
        })
      );
    }
  }

  // 5. Continuous Water Leakage Detection (sustained outflow > 10 L over 3h with pump OFF)
  const leaks = await pool.query<{
    device_id: string;
    tank_id: string | null;
    owner_id: string | null;
    hardware_id: string;
    lost_l: string;
  }>(
    `SELECT t.device_id, t.tank_id, t.owner_id, d.hardware_id,
            ROUND(SUM(t.consumption_l)::numeric, 1) AS lost_l
     FROM telemetry t
     JOIN devices d ON d.id = t.device_id
     WHERE t.recorded_at >= NOW() - INTERVAL '3 hours'
       AND EXTRACT(HOUR FROM NOW()) BETWEEN 1 AND 4
     GROUP BY t.device_id, t.tank_id, t.owner_id, d.hardware_id
     HAVING BOOL_AND(NOT t.pump_running) = TRUE
        AND SUM(t.consumption_l) > 10
        AND NOT EXISTS (
          SELECT 1 FROM alerts a
          WHERE a.device_id = t.device_id AND a.alert_type = 'leakage_detected'
            AND a.created_at > NOW() - INTERVAL '12 hours'
        )`
  );

  for (const row of leaks.rows) {
    await pool.query(
      `INSERT INTO alerts (device_id, tank_id, owner_id, alert_type, severity, title, message)
       VALUES ($1, $2, $3, 'leakage_detected', 'warning', 'Possible Water Leakage', $4)`,
      [
        row.device_id,
        row.tank_id,
        row.owner_id,
        `Unexpected overnight consumption of ${row.lost_l} L detected on ${row.hardware_id}.`,
      ]
    );
  }
}

async function main() {
  redis.on("error", (e) => console.error("[Alerts Redis]", e.message));
  await redis.connect();
  console.log("[Alert Engine] Started (15s evaluation loop)");

  setInterval(() => {
    evaluateSafetyAndAnomalies().catch((err) =>
      console.error("[Alert Engine] Cycle error:", err)
    );
  }, 15_000);
}

main().catch((err) => {
  console.error("[Alert Engine Fatal]", err);
  process.exit(1);
});
