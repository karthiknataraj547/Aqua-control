import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { query } from "./db";
import { generateOpaqueToken, sha256Hex } from "./crypto";

export const SESSION_COOKIE_NAME = "aqc_session";
const SESSION_TTL_DAYS = 30;

export interface AuthSession {
  sessionId: string;
  userId: string;
  email: string | null;
  mobileNumber: string | null;
  fullName: string;
  role: "user" | "support" | "admin";
  status: "active" | "suspended" | "deleted";
}

export async function createSession(
  userId: string,
  meta?: { deviceInfo?: string; ipAddress?: string | null }
): Promise<{ token: string; expiresAt: Date }> {
  const token = generateOpaqueToken(32);
  const tokenHash = sha256Hex(token);
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);

  await query(
    `INSERT INTO user_sessions (user_id, token_hash, device_info, ip_address, expires_at)
     VALUES ($1, $2, $3, $4::inet, $5)`,
    [userId, tokenHash, meta?.deviceInfo ?? null, meta?.ipAddress ?? null, expiresAt.toISOString()]
  );

  await query(`UPDATE users SET last_active_at = NOW() WHERE id = $1`, [userId]);
  return { token, expiresAt };
}

export async function revokeSessionByToken(token: string): Promise<void> {
  await query(`UPDATE user_sessions SET revoked_at = NOW() WHERE token_hash = $1`, [
    sha256Hex(token),
  ]);
}

export async function extractSessionToken(req?: NextRequest): Promise<string | null> {
  if (req) {
    const authHeader = req.headers.get("authorization");
    if (authHeader?.startsWith("Bearer ")) {
      return authHeader.slice(7).trim();
    }
    return req.cookies.get(SESSION_COOKIE_NAME)?.value ?? null;
  }
  const cookieStore = await cookies();
  return cookieStore.get(SESSION_COOKIE_NAME)?.value ?? null;
}

export async function getSession(req?: NextRequest): Promise<AuthSession | null> {
  const token = await extractSessionToken(req);
  if (!token) return null;

  try {
    const res = await query<{
      session_id: string;
      user_id: string;
      email: string | null;
      mobile_number: string | null;
      full_name: string;
      role: "user" | "support" | "admin";
      status: "active" | "suspended" | "deleted";
    }>(
      `SELECT s.id AS session_id, u.id AS user_id, u.email, u.mobile_number, u.full_name, u.role, u.status
       FROM user_sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = $1
         AND s.revoked_at IS NULL
         AND s.expires_at > NOW()`,
      [sha256Hex(token)]
    );

    const row = res.rows[0];
    if (!row || row.status !== "active") return null;

    return {
      sessionId: row.session_id,
      userId: row.user_id,
      email: row.email,
      mobileNumber: row.mobile_number,
      fullName: row.full_name,
      role: row.role,
      status: row.status,
    };
  } catch {
    return null;
  }
}

export async function requireAuth(
  req: NextRequest
): Promise<{ session: AuthSession } | { response: NextResponse }> {
  const session = await getSession(req);
  if (!session) {
    return { response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }
  return { session };
}

export async function requireRole(
  req: NextRequest,
  allowedRoles: Array<"user" | "support" | "admin">
): Promise<{ session: AuthSession } | { response: NextResponse }> {
  const auth = await requireAuth(req);
  if ("response" in auth) return auth;
  if (!allowedRoles.includes(auth.session.role)) {
    return { response: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  }
  return auth;
}

export function attachSessionCookie(res: NextResponse, token: string, expiresAt: Date): void {
  res.cookies.set({
    name: SESSION_COOKIE_NAME,
    value: token,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export function clearSessionCookie(res: NextResponse): void {
  res.cookies.set({
    name: SESSION_COOKIE_NAME,
    value: "",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

export async function verifyGoogleIdToken(idToken: string): Promise<{
  sub: string;
  email: string;
  name: string;
  picture?: string;
} | null> {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const resp = await fetch(
    `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`
  );
  if (!resp.ok) return null;
  const data = (await resp.json()) as {
    aud?: string;
    sub?: string;
    email?: string;
    email_verified?: string;
    name?: string;
    picture?: string;
  };
  if (!data.sub || !data.email || data.email_verified !== "true") return null;
  if (clientId && !clientId.startsWith("CHANGE_ME") && data.aud !== clientId) return null;

  return {
    sub: data.sub,
    email: data.email,
    name: data.name ?? data.email.split("@")[0],
    picture: data.picture,
  };
}
