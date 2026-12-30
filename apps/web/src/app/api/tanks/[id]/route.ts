import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { withTenant } from "@/lib/db";
import { tankSchema } from "@/lib/validation";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(req);
  if ("response" in auth) return auth.response;
  const { id } = await context.params;

  const tank = await withTenant(
    { userId: auth.session.userId, role: auth.session.role },
    async (client) => {
      const res = await client.query(`SELECT * FROM tanks WHERE id = $1`, [id]);
      return res.rows[0] ?? null;
    }
  );

  if (!tank) return NextResponse.json({ error: "Tank not found" }, { status: 404 });
  return NextResponse.json({ tank });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(req);
  if ("response" in auth) return auth.response;
  const { id } = await context.params;

  const body = await req.json().catch(() => null);
  const parsed = tankSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten().fieldErrors }, { status: 400 });
  }
  const v = parsed.data;

  const updated = await withTenant(
    { userId: auth.session.userId, role: auth.session.role },
    async (client) => {
      const res = await client.query(
        `UPDATE tanks SET
           name=$1, shape=$2, capacity_liters=$3, height_cm=$4, diameter_cm=$5,
           length_cm=$6, width_cm=$7, sensor_mount_offset_cm=$8,
           empty_distance_cm=$9, full_distance_cm=$10
         WHERE id=$11
         RETURNING *`,
        [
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
          id,
        ]
      );
      return res.rows[0] ?? null;
    }
  );
  if (!updated) return NextResponse.json({ error: "Tank not found" }, { status: 404 });
  return NextResponse.json({ tank: updated });
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(req);
  if ("response" in auth) return auth.response;
  const { id } = await context.params;

  const deleted = await withTenant(
    { userId: auth.session.userId, role: auth.session.role },
    async (client) => {
      const res = await client.query(`DELETE FROM tanks WHERE id = $1 RETURNING id`, [id]);
      return res.rows[0] ?? null;
    }
  );
  if (!deleted) return NextResponse.json({ error: "Tank not found" }, { status: 404 });
  return NextResponse.json({ deleted: true, id });
}
