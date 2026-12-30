import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { withTenant } from "@/lib/db";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(req);
  if ("response" in auth) return auth.response;
  const { id } = await context.params;

  const device = await withTenant(
    { userId: auth.session.userId, role: auth.session.role },
    async (client) => {
      const res = await client.query(
        `SELECT d.*, t.name AS tank_name, t.capacity_liters, p.name AS property_name,
                h.main_online, h.sub_online, h.mqtt_connected, h.wifi_rssi_dbm,
                h.espnow_rssi_dbm, h.ultrasonic_ok, h.tds_ok, h.water_level_pct,
                h.water_volume_l, h.tds_ppm, h.temperature_c, h.pump_state, h.pump_mode,
                h.estop_latched, h.last_pump_started_at, h.total_pump_runtime_sec,
                h.uptime_sec, h.last_heartbeat_at, h.last_espnow_at
         FROM devices d
         LEFT JOIN tanks t ON t.device_id = d.id
         LEFT JOIN properties p ON p.id = d.property_id
         LEFT JOIN device_health h ON h.device_id = d.id
         WHERE d.id = $1`,
        [id]
      );
      return res.rows[0] ?? null;
    }
  );

  if (!device) return NextResponse.json({ error: "Device not found" }, { status: 404 });
  return NextResponse.json({ device });
}
