import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { clearSessionCookie, requireAuth } from "@/lib/auth";
import { query } from "@/lib/db";
import { recordAuditLog } from "@/lib/audit";

const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(100).optional(),
  avatarUrl: z.string().url().max(500).nullable().optional(),
});

export async function PATCH(req: NextRequest) {
  const auth = await requireAuth(req);
  if ("response" in auth) return auth.response;

  const body = await req.json().catch(() => null);
  const parsed = updateProfileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten().fieldErrors }, { status: 400 });
  }

  const res = await query(
    `UPDATE users SET
       full_name = COALESCE($1, full_name),
       avatar_url = COALESCE($2, avatar_url)
     WHERE id = $3
     RETURNING id, full_name, email, mobile_number, avatar_url, role`,
    [parsed.data.fullName ?? null, parsed.data.avatarUrl ?? null, auth.session.userId]
  );

  await recordAuditLog({
    actorId: auth.session.userId,
    actorRole: auth.session.role,
    action: "user.profile_updated",
    resourceType: "user",
    resourceId: auth.session.userId,
  });

  return NextResponse.json({ user: res.rows[0] });
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAuth(req);
  if ("response" in auth) return auth.response;

  // Revoke all sessions and unlink/revoke MQTT access on user-owned devices
  await query(`UPDATE user_sessions SET revoked_at = NOW() WHERE user_id = $1`, [
    auth.session.userId,
  ]);
  await query(
    `UPDATE device_credentials SET revoked_at = NOW()
     WHERE device_id IN (SELECT id FROM devices WHERE owner_id = $1)`,
    [auth.session.userId]
  );
  await query(
    `UPDATE devices SET owner_id = NULL, property_id = NULL, is_claimed = FALSE,
       is_decommissioned = TRUE, health_status = 'decommissioned', decommissioned_at = NOW()
     WHERE owner_id = $1`,
    [auth.session.userId]
  );
  await query(
    `UPDATE users SET status = 'deleted', email = NULL, mobile_number = NULL,
       full_name = 'Deleted User', google_sub = NULL, password_hash = NULL
     WHERE id = $1`,
    [auth.session.userId]
  );

  await recordAuditLog({
    actorId: auth.session.userId,
    actorRole: auth.session.role,
    action: "user.account_deleted",
    resourceType: "user",
    resourceId: auth.session.userId,
  });

  const res = NextResponse.json({ deleted: true });
  clearSessionCookie(res);
  return res;
}
