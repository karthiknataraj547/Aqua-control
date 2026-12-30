import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { withTenant } from "@/lib/db";
import { propertyCreateSchema } from "@/lib/validation";

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if ("response" in auth) return auth.response;

  const rows = await withTenant(
    { userId: auth.session.userId, role: auth.session.role },
    async (client) => {
      const res = await client.query(
        `SELECT p.*, COUNT(t.id)::int AS tank_count
         FROM properties p
         LEFT JOIN tanks t ON t.property_id = p.id
         GROUP BY p.id
         ORDER BY p.created_at DESC`
      );
      return res.rows;
    }
  );
  return NextResponse.json({ properties: rows });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req);
  if ("response" in auth) return auth.response;

  const body = await req.json().catch(() => null);
  const parsed = propertyCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten().fieldErrors }, { status: 400 });
  }

  const created = await withTenant(
    { userId: auth.session.userId, role: auth.session.role },
    async (client) => {
      const res = await client.query(
        `INSERT INTO properties (owner_id, name, address, timezone)
         VALUES ($1, $2, $3, $4)
         RETURNING *`,
        [auth.session.userId, parsed.data.name, parsed.data.address ?? null, parsed.data.timezone]
      );
      return res.rows[0];
    }
  );
  return NextResponse.json({ property: created }, { status: 201 });
}
