import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { otpRequestSchema } from "@/lib/validation";
import { query } from "@/lib/db";
import { hashOtp } from "@/lib/crypto";
import { checkRateLimit } from "@/lib/redis";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const parsed = otpRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten().fieldErrors }, { status: 400 });
  }

  const { mobileNumber, purpose } = parsed.data;
  const rl = await checkRateLimit(`rl:otp:${mobileNumber}`, 5, 600);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "OTP rate limit exceeded. Try again later.", retryAfterSec: rl.resetSec },
      { status: 429 }
    );
  }

  const code = String(crypto.randomInt(100000, 1000000));
  const codeHash = hashOtp(mobileNumber, code);
  const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

  await query(
    `INSERT INTO otp_challenges (mobile_number, code_hash, purpose, expires_at)
     VALUES ($1, $2, $3, $4)`,
    [mobileNumber, codeHash, purpose, expiresAt.toISOString()]
  );

  // Dispatch via configured SMS provider in production (never return OTP in prod!)
  if (process.env.OTP_PROVIDER === "dev_console" || process.env.NODE_ENV !== "production") {
    console.info(`[DEV OTP] ${mobileNumber} (${purpose}) -> ${code}`);
  }

  return NextResponse.json({
    sent: true,
    expiresInSec: 300,
    ...(process.env.NODE_ENV !== "production" && process.env.OTP_PROVIDER === "dev_console"
      ? { devOnlyNotice: "Check server console for OTP code." }
      : {}),
  });
}
