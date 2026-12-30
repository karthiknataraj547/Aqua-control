import { NextRequest, NextResponse } from "next/server";
import { otpVerifySchema } from "@/lib/validation";
import { query } from "@/lib/db";
import { hashOtp, timingSafeEqualStr } from "@/lib/crypto";
import { attachSessionCookie, createSession } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const parsed = otpVerifySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten().fieldErrors }, { status: 400 });
  }

  const { mobileNumber, code, fullName, purpose } = parsed.data;
  const challengeRes = await query<{
    id: string;
    code_hash: string;
    attempts: number;
    max_attempts: number;
    expires_at: string;
    consumed_at: string | null;
  }>(
    `SELECT id, code_hash, attempts, max_attempts, expires_at, consumed_at
     FROM otp_challenges
     WHERE mobile_number = $1 AND purpose = $2
     ORDER BY created_at DESC
     LIMIT 1`,
    [mobileNumber, purpose]
  );

  const challenge = challengeRes.rows[0];
  if (!challenge || challenge.consumed_at || new Date(challenge.expires_at).getTime() < Date.now()) {
    return NextResponse.json({ error: "OTP expired or not found" }, { status: 400 });
  }

  if (challenge.attempts >= challenge.max_attempts) {
    return NextResponse.json({ error: "Maximum OTP attempts exceeded" }, { status: 429 });
  }

  const providedHash = hashOtp(mobileNumber, code);
  if (!timingSafeEqualStr(providedHash, challenge.code_hash)) {
    await query(`UPDATE otp_challenges SET attempts = attempts + 1 WHERE id = $1`, [challenge.id]);
    return NextResponse.json({ error: "Invalid OTP code" }, { status: 401 });
  }

  await query(`UPDATE otp_challenges SET consumed_at = NOW() WHERE id = $1`, [challenge.id]);

  const userRes = await query<{ id: string; full_name: string; mobile_number: string; email: string | null; role: string; status: string }>(
    `INSERT INTO users (mobile_number, full_name, mobile_verified, last_active_at)
     VALUES ($1, $2, TRUE, NOW())
     ON CONFLICT (mobile_number) DO UPDATE SET
       mobile_verified = TRUE,
       last_active_at = NOW()
     RETURNING id, full_name, mobile_number, email, role, status`,
    [mobileNumber, fullName ?? "AquaControl User"]
  );

  const user = userRes.rows[0];
  if (user.status !== "active") {
    return NextResponse.json({ error: "Account suspended or deactivated" }, { status: 403 });
  }

  const { token, expiresAt } = await createSession(user.id, {
    deviceInfo: req.headers.get("user-agent") ?? undefined,
  });

  await recordAuditLog({
    actorId: user.id,
    actorRole: user.role,
    action: "auth.otp_login",
    resourceType: "user",
    resourceId: user.id,
  });

  const res = NextResponse.json({ user, token, expiresAt: expiresAt.toISOString() });
  attachSessionCookie(res, token, expiresAt);
  return res;
}
