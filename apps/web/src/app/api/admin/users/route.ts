import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { query } from "@/lib/db";
import { recordAuditLog } from "@/lib/audit";

export async function GET(req: NextRequest) {
  const auth = await requireRole(req, ["admin", "support"]);
  if ("response" in auth) return auth.response;

  const search = req.nextUrl.searchParams.get("q")?.trim() ?? "";
  const res = await query(
    `SELECT u.id, u.full_name, u.email, u.mobile_number, u.role, u.status, u.last_active_at, u.created_at,
            (SELECT COUNT(*)::int FROM tanks t WHERE t.owner_id = u.id) AS tank_count,
            (SELECT COUNT(*)::int FROM devices d WHERE d.owner_id = u.id) AS device_count,
            (SELECT COUNT(*)::int FROM support_tickets st WHERE st.owner_id = u.id AND st.status <> 'closed') AS open_tickets
     FROM users u
     WHERE ($1 = '' OR u.full_name ILIKE '%'||$1||'%' OR u.email ILIKE '%'||$1||'%' OR u.mobile_number ILIKE '%'||$1||'%')
     ORDER BY u.created_at DESC
     LIMIT 100`,
    [search]
  );
  return NextResponse.json({ users: res.rows });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireRole(req, ["admin"]);
  if ("response" in auth) return auth.response;

  const body = (await req.json().catch(() => null)) as {
    userId?: string;
    status?: "active" | "suspended";
  } | null;

  if (!body?.userId || !body?.status || !["active", "suspended"].includes(body.status)) {
    return NextResponse.json({ error: "Invalid user status update" }, { status: 400 });
  }

  await query(`UPDATE users SET status = $1 WHERE id = $2`, [body.status, body.userId]);
  await recordAuditLog({
    actorId: auth.session.userId,
    actorRole: auth.session.role,
    action: `admin.user.${body.status}`,
    resourceType: "user",
    resourceId: body.userId,
  });

  return NextResponse.json({ updated: true });
}
