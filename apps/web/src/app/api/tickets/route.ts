import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { createTicketSchema } from "@/lib/validation";
import { withTenant } from "@/lib/db";

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if ("response" in auth) return auth.response;

  const tickets = await withTenant(
    { userId: auth.session.userId, role: auth.session.role },
    async (client) => {
      const res = await client.query(
        `SELECT t.*, d.hardware_id, u.full_name AS owner_name
         FROM support_tickets t
         LEFT JOIN devices d ON d.id = t.device_id
         LEFT JOIN users u ON u.id = t.owner_id
         ORDER BY t.created_at DESC
         LIMIT 100`
      );
      return res.rows;
    }
  );
  return NextResponse.json({ tickets });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req);
  if ("response" in auth) return auth.response;

  const body = await req.json().catch(() => null);
  const parsed = createTicketSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten().fieldErrors }, { status: 400 });
  }

  const year = new Date().getUTCFullYear();
  const suffix = crypto.randomInt(1000, 9999);
  const ticketNumber = `AQC-TKT-${year}-${suffix}`;
  const v = parsed.data;

  const created = await withTenant(
    { userId: auth.session.userId, role: auth.session.role },
    async (client) => {
      const res = await client.query(
        `INSERT INTO support_tickets (ticket_number, owner_id, device_id, category, priority, subject, description)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING *`,
        [ticketNumber, auth.session.userId, v.deviceId ?? null, v.category, v.priority, v.subject, v.description]
      );
      return res.rows[0];
    }
  );

  return NextResponse.json({ ticket: created }, { status: 201 });
}
