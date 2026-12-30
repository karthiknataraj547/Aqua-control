import mqtt from "mqtt";
import { Pool } from "pg";
import { createClient } from "redis";
import { config } from "./config";

interface DeviceContext {
  deviceId: string;
  tankId: string | null;
  ownerId: string | null;
  lastVolumeL: number | null;
}

const pool = new Pool({ connectionString: config.databaseUrl, max: 15 });
const redis = createClient({ url: config.redisUrl });
const cache = new Map<string, DeviceContext>();

async function lookupDevice(hardwareId: string): Promise<DeviceContext | null> {
  const cached = cache.get(hardwareId);
  if (cached) return cached;

  const res = await pool.query<{
    id: string;
    tank_id: string | null;
    owner_id: string | null;
    water_volume_l: string | null;
  }>(
    `SELECT d.id, t.id AS tank_id, d.owner_id, h.water_volume_l
     FROM devices d
     LEFT JOIN tanks t ON t.device_id = d.id
     LEFT JOIN device_health h ON h.device_id = d.id
     WHERE d.hardware_id = $1 AND NOT d.is_decommissioned`,
    [hardwareId]
  );
  const row = res.rows[0];
  if (!row) return null;

  const ctx: DeviceContext = {
    deviceId: row.id,
    tankId: row.tank_id,
    ownerId: row.owner_id,
    lastVolumeL: row.water_volume_l ? Number(row.water_volume_l) : null,
  };
  cache.set(hardwareId, ctx);
  return ctx;
}

async function main() {
  redis.on("error", (e) => console.error("[Ingestor Redis]", e.message));
  await redis.connect();

  const client = mqtt.connect(config.mqttUrl, {
    clientId: `aquacontrol-ingestor-${Math.random().toString(16).slice(2, 8)}`,
    username: config.mqttUsername,
    password: config.mqttPassword || undefined,
    clean: false,
    reconnectPeriod: 3000,
  });

  client.on("connect", () => {
    console.log("[Ingestor] Connected to MQTT broker");
    client.subscribe(
      [
        "devices/+/telemetry",
        "devices/+/status",
        "devices/+/heartbeat",
        "devices/+/ack",
        "devices/+/events",
      ],
      { qos: 1 }
    );
  });

  client.on("message", async (topic, rawPayload) => {
    const parts = topic.split("/");
    if (parts.length !== 3 || parts[0] !== "devices") return;
    const [, hardwareId, leaf] = parts;

    let payload: Record<string, unknown>;
    try {
      payload = JSON.parse(rawPayload.toString("utf8")) as Record<string, unknown>;
    } catch {
      return;
    }

    const ctx = await lookupDevice(hardwareId).catch(() => null);
    if (!ctx) return;

    try {
      if (leaf === "telemetry") {
        const levelPct = Number(payload.water_level_pct ?? 0);
        const volumeL = Number(payload.water_volume_l ?? 0);
        const tdsPpm = Number(payload.tds_ppm ?? 0);
        const tempC = Number(payload.temperature_c ?? 25);
        const pumpRunning = Boolean(payload.pump_running);
        const pumpMode = payload.pump_mode === "manual" ? "manual" : "auto";
        const estopLatched = Boolean(payload.estop_latched);
        const subOnline = Boolean(payload.sub_online);
        const sensorOk = Boolean(payload.sensor_health_ok);
        const wifiRssi = Number(payload.wifi_rssi_dbm ?? 0);
        const espnowRssi = Number(payload.espnow_rssi_dbm ?? 0);
        const uptimeSec = Number(payload.uptime_sec ?? 0);

        // Compute outflow consumption delta (only when pump is off & level drops)
        let consumptionL = 0;
        if (ctx.lastVolumeL !== null && !pumpRunning && volumeL < ctx.lastVolumeL) {
          const drop = ctx.lastVolumeL - volumeL;
          if (drop > 0.2 && drop < 500) consumptionL = drop;
        }
        ctx.lastVolumeL = volumeL;

        await pool.query(
          `INSERT INTO telemetry (
             recorded_at, device_id, tank_id, owner_id, water_level_pct, water_volume_l,
             tds_ppm, temperature_c, consumption_l, pump_running, main_online, sub_online,
             wifi_rssi_dbm, espnow_rssi_dbm, sensor_health_ok, uptime_sec, filling_duration_sec
           ) VALUES (NOW(),$1,$2,$3,$4,$5,$6,$7,$8,$9,TRUE,$10,$11,$12,$13,$14,$15)`,
          [
            ctx.deviceId, ctx.tankId, ctx.ownerId, levelPct, volumeL,
            tdsPpm, tempC, consumptionL, pumpRunning, subOnline,
            wifiRssi, espnowRssi, sensorOk, uptimeSec, pumpRunning ? 5 : 0,
          ]
        );

        const pumpState = estopLatched ? "estop_latched" : pumpRunning ? "running" : sensorOk && subOnline ? "stopped" : "fault";
        const healthStatus = estopLatched || !sensorOk ? "critical" : !subOnline ? "warning" : "normal";

        await pool.query(
          `UPDATE device_health SET
             main_online=TRUE, sub_online=$2, mqtt_connected=TRUE, wifi_rssi_dbm=$3,
             espnow_rssi_dbm=$4, water_level_pct=$5, water_volume_l=$6, tds_ppm=$7,
             temperature_c=$8, pump_state=$9, pump_mode=$10, estop_latched=$11,
             uptime_sec=$12, last_heartbeat_at=NOW(),
             last_espnow_at=CASE WHEN $2 THEN NOW() ELSE last_espnow_at END
           WHERE device_id=$1`,
          [
            ctx.deviceId, subOnline, wifiRssi, espnowRssi, levelPct, volumeL,
            tdsPpm, tempC, pumpState, pumpMode, estopLatched, uptimeSec,
          ]
        );

        await pool.query(`UPDATE devices SET health_status=$2 WHERE id=$1`, [
          ctx.deviceId,
          healthStatus,
        ]);

        if (ctx.ownerId) {
          await redis.publish(
            `tenant:${ctx.ownerId}`,
            JSON.stringify({
              type: "telemetry",
              deviceId: ctx.deviceId,
              hardwareId,
              tankId: ctx.tankId,
              levelPct,
              volumeL,
              tdsPpm,
              pumpRunning,
              pumpState,
              pumpMode,
              estopLatched,
              subOnline,
              sensorOk,
              wifiRssi,
              espnowRssi,
              uptimeSec,
              ts: new Date().toISOString(),
            })
          );
        }
      } else if (leaf === "status") {
        const online = Boolean(payload.online);
        await pool.query(
          `UPDATE device_health SET main_online=$2, mqtt_connected=$2 WHERE device_id=$1`,
          [ctx.deviceId, online]
        );
        if (!online) {
          await pool.query(`UPDATE devices SET health_status='offline' WHERE id=$1`, [ctx.deviceId]);
        }
      } else if (leaf === "heartbeat") {
        const fw = typeof payload.fw_version === "string" ? payload.fw_version : null;
        await pool.query(
          `UPDATE device_health SET main_online=TRUE, mqtt_connected=TRUE, last_heartbeat_at=NOW() WHERE device_id=$1`,
          [ctx.deviceId]
        );
        if (fw) {
          await pool.query(`UPDATE devices SET main_firmware_version=$2 WHERE id=$1`, [
            ctx.deviceId,
            fw,
          ]);
        }
      } else if (leaf === "ack") {
        const cmdId = String(payload.command_id ?? "");
        const ok = Boolean(payload.ok);
        const msg = String(payload.message ?? "");
        if (cmdId) {
          await pool.query(
            `UPDATE device_commands SET status=$2, acked_at=NOW(), ack_message=$3 WHERE command_id=$1`,
            [cmdId, ok ? "acked" : "rejected", msg]
          );
        }
      } else if (leaf === "events") {
        const eventName = String(payload.event ?? "device_event");
        const reason = String(payload.reason ?? "");
        const severity =
          eventName.includes("estop") || eventName.includes("offline") || eventName.includes("fault")
            ? "critical"
            : "warning";

        await pool.query(
          `INSERT INTO alerts (device_id, tank_id, owner_id, alert_type, severity, title, message, metadata)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb)`,
          [
            ctx.deviceId,
            ctx.tankId,
            ctx.ownerId,
            eventName,
            severity,
            eventName.replace(/_/g, " ").toUpperCase(),
            reason || `Event reported by ${hardwareId}`,
            JSON.stringify(payload),
          ]
        );

        if (ctx.ownerId) {
          await redis.publish(
            `tenant:${ctx.ownerId}`,
            JSON.stringify({ type: "alert", deviceId: ctx.deviceId, eventName, reason, severity })
          );
        }
      }
    } catch (err) {
      console.error(`[Ingestor] Error handling ${topic}:`, err);
    }
  });
}

main().catch((err) => {
  console.error("[Ingestor Fatal]", err);
  process.exit(1);
});
