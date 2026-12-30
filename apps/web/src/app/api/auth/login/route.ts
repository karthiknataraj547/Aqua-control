import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { attachSessionCookie, createSession } from "@/lib/auth";
import { hashSecret, verifySecret } from "@/lib/crypto";
import { query } from "@/lib/db";
import { checkRateLimit } from "@/lib/redis";
import { recordAuditLog } from "@/lib/audit";

const emailAuthSchema = z.object({
  mode: z.enum(["login", "register"]).default("login"),
  email: z.string().trim().email("Enter a valid email address").max(160),
  password: z.string().min(8, "Password must be at least 8 characters").max(128),
  fullName: z.string().trim().min(2).max(100).optional(),
});

/**
 * Email + Password authentication (scrypt password hashing, server-side session).
 * Replaces Mobile OTP while SMS OTP integration is deferred.
 */
export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  const rl = await checkRateLimit(`rl:email-auth:${ip}`, 20, 60);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many login attempts. Try again shortly." }, { status: 429 });
  }

  const body = await req.json().catch(() => null);
  const parsed = emailAuthSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid credentials payload" }, { status: 400 });
  }

  const { mode, email, password, fullName } = parsed.data;
  const normalizedEmail = email.toLowerCase();

  try {
    if (mode === "register") {
      const existing = await query<{ id: string }>(`SELECT id FROM users WHERE email = $1`, [normalizedEmail]);
      if (existing.rows[0]) {
        return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 });
      }
      const passwordHash = hashSecret(password);
      const created = await query<{
        id: string;
        email: string;
        full_name: string;
        role: string;
        status: string;
      }>(
        `INSERT INTO users (email, full_name, password_hash, email_verified, last_active_at)
         VALUES ($1, $2, $3, FALSE, NOW())
         RETURNING id, email, full_name, role, status`,
        [normalizedEmail, fullName ?? normalizedEmail.split("@")[0], passwordHash]
      );
      const user = created.rows[0];
      const { token, expiresAt } = await createSession(user.id, {
        deviceInfo: req.headers.get("user-agent") ?? undefined,
        ipAddress: ip === "local" ? null : ip,
      });
      await recordAuditLog({
        actorId: user.id,
        actorRole: user.role,
        action: "auth.email_register",
        resourceType: "user",
        resourceId: user.id,
      });
      const res = NextResponse.json({ user, token, expiresAt: expiresAt.toISOString() }, { status: 201 });
      attachSessionCookie(res, token, expiresAt);
      return res;
    }

    const found = await query<{
      id: string;
      email: string;
      full_name: string;
      password_hash: string | null;
      role: string;
      status: string;
    }>(
      `SELECT id, email, full_name, password_hash, role, status FROM users WHERE email = $1`,
      [normalizedEmail]
    );
    const user = found.rows[0];
    if (!user || !user.password_hash || !verifySecret(password, user.password_hash)) {
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }
    if (user.status !== "active") {
      return NextResponse.json({ error: "Account is suspended or deactivated." }, { status: 403 });
    }

    const { token, expiresAt } = await createSession(user.id, {
      deviceInfo: req.headers.get("user-agent") ?? undefined,
      ipAddress: ip === "local" ? null : ip,
    });
    await recordAuditLog({
      actorId: user.id,
      actorRole: user.role,
      action: "auth.email_login",
      resourceType: "user",
      resourceId: user.id,
    });
    const res = NextResponse.json({
      user: { id: user.id, email: user.email, full_name: user.full_name, role: user.role },
      token,
      expiresAt: expiresAt.toISOString(),
    });
    attachSessionCookie(res, token, expiresAt);
    return res;
  } catch (err) {
    console.error("[Email Auth]", err);
    return NextResponse.json(
      { error: "Database unavailable. Start Docker/TimescaleDB to sign in." },
      { status: 503 }
    );
  }
}
