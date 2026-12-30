import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { withTenant } from "@/lib/db";

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if ("response" in auth) return auth.response;

  const devices = await withTenant(
    { userId: auth.session.userId, role: auth.session.role },
    async (client) => {
      const res = await client.query(
        `SELECT d.*, t.name AS tank_name, t.id AS tank_id, p.name AS property_name,
                h.main_online, h.sub_online, h.mqtt_connected, h.wifi_rssi_dbm,
                h.espnow_rssi_dbm, h.water_level_pct, h.water_volume_l, h.tds_ppm,
                h.pump_state, h.pump_mode, h.estop_latched, h.uptime_sec,
                h.last_heartbeat_at, h.last_espnow_at
         FROM devices d
         LEFT JOIN tanks t ON t.device_id = d.id
         LEFT JOIN properties p ON p.id = d.property_id
         LEFT JOIN device_health h ON h.device_id = d.id
         WHERE NOT d.is_decommissioned
         ORDER BY d.created_at DESC`
      );
      return res.rows;
    }
  );
  return NextResponse.json({ devices });
}
