import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { withTenant } from "@/lib/db";

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if ("response" in auth) return auth.response;
  const unresolvedOnly = req.nextUrl.searchParams.get("open") === "true";

  const alerts = await withTenant(
    { userId: auth.session.userId, role: auth.session.role },
    async (client) => {
      const res = await client.query(
        `SELECT a.*, d.hardware_id, t.name AS tank_name
         FROM alerts a
         LEFT JOIN devices d ON d.id = a.device_id
         LEFT JOIN tanks t ON t.id = a.tank_id
         WHERE ($1::boolean = FALSE OR a.resolved_at IS NULL)
         ORDER BY a.created_at DESC
         LIMIT 100`,
        [unresolvedOnly]
      );
      return res.rows;
    }
  );
  return NextResponse.json({ alerts });
}

const ackSchema = z.object({
  alertId: z.string().uuid(),
  resolve: z.boolean().default(false),
});

export async function PATCH(req: NextRequest) {
  const auth = await requireAuth(req);
  if ("response" in auth) return auth.response;

  const body = await req.json().catch(() => null);
  const parsed = ackSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten().fieldErrors }, { status: 400 });
  }

  const updated = await withTenant(
    { userId: auth.session.userId, role: auth.session.role },
    async (client) => {
      const res = await client.query(
        `UPDATE alerts SET
           acknowledged_at = COALESCE(acknowledged_at, NOW()),
           acknowledged_by = COALESCE(acknowledged_by, $2),
           resolved_at = CASE WHEN $3 THEN NOW() ELSE resolved_at END
         WHERE id = $1
         RETURNING *`,
        [parsed.data.alertId, auth.session.userId, parsed.data.resolve]
      );
      return res.rows[0] ?? null;
    }
  );

  if (!updated) return NextResponse.json({ error: "Alert not found" }, { status: 404 });
  return NextResponse.json({ alert: updated });
}
