import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { withTenant } from "@/lib/db";
import { tankSchema } from "@/lib/validation";

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if ("response" in auth) return auth.response;

  const rows = await withTenant(
    { userId: auth.session.userId, role: auth.session.role },
    async (client) => {
      const res = await client.query(
        `SELECT t.*, p.name AS property_name, d.hardware_id, h.water_level_pct, h.water_volume_l,
                h.tds_ppm, h.pump_state, h.pump_mode, h.sub_online, h.main_online
         FROM tanks t
         JOIN properties p ON p.id = t.property_id
         LEFT JOIN devices d ON d.id = t.device_id
         LEFT JOIN device_health h ON h.device_id = d.id
         ORDER BY t.created_at DESC`
      );
      return res.rows;
    }
  );
  return NextResponse.json({ tanks: rows });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req);
  if ("response" in auth) return auth.response;

  const body = await req.json().catch(() => null);
  const parsed = tankSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten().fieldErrors }, { status: 400 });
  }

  const v = parsed.data;
  const created = await withTenant(
    { userId: auth.session.userId, role: auth.session.role },
    async (client) => {
      const res = await client.query(
        `INSERT INTO tanks (
           owner_id, property_id, device_id, name, shape, capacity_liters,
           height_cm, diameter_cm, length_cm, width_cm, sensor_mount_offset_cm,
           empty_distance_cm, full_distance_cm
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
         RETURNING *`,
        [
          auth.session.userId,
          v.propertyId,
          v.deviceId ?? null,
          v.name,
          v.shape,
          v.capacityLiters,
          v.heightCm,
          v.diameterCm ?? null,
          v.lengthCm ?? null,
          v.widthCm ?? null,
          v.sensorMountOffsetCm,
          v.emptyDistanceCm,
          v.fullDistanceCm,
        ]
      );
      const tank = res.rows[0];
      await client.query(
        `INSERT INTO automation_rules (tank_id, owner_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
        [tank.id, auth.session.userId]
      );
      return tank;
    }
  );

  return NextResponse.json({ tank: created }, { status: 201 });
}
