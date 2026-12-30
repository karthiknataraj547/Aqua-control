import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { updateTicketSchema } from "@/lib/validation";
import { withTenant } from "@/lib/db";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(req);
  if ("response" in auth) return auth.response;
  const { id } = await context.params;

  const body = await req.json().catch(() => null);
  const parsed = updateTicketSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten().fieldErrors }, { status: 400 });
  }
  const v = parsed.data;
  const isStaff = auth.session.role === "admin" || auth.session.role === "support";

  const result = await withTenant(
    { userId: auth.session.userId, role: auth.session.role },
    async (client) => {
      if (v.comment) {
        await client.query(
          `INSERT INTO ticket_comments (ticket_id, author_id, is_internal, body)
           VALUES ($1, $2, $3, $4)`,
          [id, auth.session.userId, isStaff ? v.isInternal : false, v.comment]
        );
      }
      if (isStaff && (v.status || v.assignedTo !== undefined || v.resolutionNotes !== undefined)) {
        const res = await client.query(
          `UPDATE support_tickets SET
             status = COALESCE($1, status),
             assigned_to = COALESCE($2, assigned_to),
             resolution_notes = COALESCE($3, resolution_notes),
             resolved_at = CASE WHEN $1 IN ('resolved', 'closed') THEN NOW() ELSE resolved_at END
           WHERE id = $4
           RETURNING *`,
          [v.status ?? null, v.assignedTo ?? null, v.resolutionNotes ?? null, id]
        );
        return res.rows[0] ?? null;
      }
      const existing = await client.query(`SELECT * FROM support_tickets WHERE id = $1`, [id]);
      return existing.rows[0] ?? null;
    }
  );

  if (!result) return NextResponse.json({ error: "Ticket not found" }, { status: 404 });
  return NextResponse.json({ ticket: result });
}
