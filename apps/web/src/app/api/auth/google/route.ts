import { NextRequest, NextResponse } from "next/server";
import { googleAuthSchema } from "@/lib/validation";
import { attachSessionCookie, createSession, verifyGoogleIdToken } from "@/lib/auth";
import { query } from "@/lib/db";
import { checkRateLimit } from "@/lib/redis";
import { recordAuditLog } from "@/lib/audit";

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  const rl = await checkRateLimit(`rl:google:${ip}`, 20, 60);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many auth requests" }, { status: 429 });
  }

  const body = await req.json().catch(() => null);
  const parsed = googleAuthSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid Google ID token payload" }, { status: 400 });
  }

  const googleUser = await verifyGoogleIdToken(parsed.data.idToken);
  if (!googleUser) {
    return NextResponse.json({ error: "Invalid or unverified Google token" }, { status: 401 });
  }

  const upsert = await query<{ id: string; email: string; full_name: string; role: string; status: string }>(
    `INSERT INTO users (google_sub, email, full_name, avatar_url, email_verified, last_active_at)
     VALUES ($1, $2, $3, $4, TRUE, NOW())
     ON CONFLICT (email) DO UPDATE SET
       google_sub = COALESCE(users.google_sub, EXCLUDED.google_sub),
       avatar_url = COALESCE(EXCLUDED.avatar_url, users.avatar_url),
       email_verified = TRUE,
       last_active_at = NOW()
     RETURNING id, email, full_name, role, status`,
    [googleUser.sub, googleUser.email, googleUser.name, googleUser.picture ?? null]
  );

  const user = upsert.rows[0];
  if (user.status !== "active") {
    return NextResponse.json({ error: "Account is suspended or deactivated" }, { status: 403 });
  }

  const { token, expiresAt } = await createSession(user.id, {
    deviceInfo: req.headers.get("user-agent") ?? undefined,
    ipAddress: ip === "local" ? null : ip,
  });

  await recordAuditLog({
    actorId: user.id,
    actorRole: user.role,
    action: "auth.google_login",
    resourceType: "user",
    resourceId: user.id,
    ipAddress: ip === "local" ? null : ip,
  });

  const res = NextResponse.json({ user, token, expiresAt: expiresAt.toISOString() });
  attachSessionCookie(res, token, expiresAt);
  return res;
}
