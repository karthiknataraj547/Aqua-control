import { NextRequest, NextResponse } from "next/server";
import { clearSessionCookie, extractSessionToken, revokeSessionByToken } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const token = await extractSessionToken(req);
  if (token) {
    await revokeSessionByToken(token).catch(() => undefined);
  }
  const res = NextResponse.json({ loggedOut: true });
  clearSessionCookie(res);
  return res;
}
