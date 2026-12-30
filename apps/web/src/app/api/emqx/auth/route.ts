import { NextRequest, NextResponse } from "next/server";
import { query } from "@/lib/db";
import { timingSafeEqualStr, verifySecret } from "@/lib/crypto";

/**
 * EMQX 5.x HTTP Authentication Webhook.
 * Validates unique per-device credentials and rejects revoked/decommissioned devices.
 */
export async function POST(req: NextRequest) {
  const expectedSecret = process.env.EMQX_WEBHOOK_SECRET;
  const providedSecret = req.headers.get("x-emqx-webhook-secret") ?? "";
  if (expectedSecret && !timingSafeEqualStr(providedSecret, expectedSecret)) {
    return NextResponse.json({ result: "deny" }, { status: 403 });
  }

  const body = (await req.json().catch(() => ({}))) as {
    username?: string;
    password?: string;
    clientid?: string;
  };

  if (!body.username || !body.password) {
    return NextResponse.json({ result: "deny" }, { status: 200 });
  }

  // Allow internal backend MQTT service account
  if (
    body.username === (process.env.MQTT_BACKEND_USERNAME ?? "aquacontrol-backend") &&
    process.env.MQTT_BACKEND_PASSWORD &&
    timingSafeEqualStr(body.password, process.env.MQTT_BACKEND_PASSWORD)
  ) {
    return NextResponse.json({ result: "allow", is_superuser: true });
  }

  const res = await query<{
    mqtt_password_hash: string;
    hardware_id: string;
    is_decommissioned: boolean;
    revoked_at: string | null;
  }>(
    `SELECT c.mqtt_password_hash, d.hardware_id, d.is_decommissioned, c.revoked_at
     FROM device_credentials c
     JOIN devices d ON d.id = c.device_id
     WHERE c.mqtt_username = $1`,
    [body.username]
  );

  const row = res.rows[0];
  if (!row || row.is_decommissioned || row.revoked_at) {
    return NextResponse.json({ result: "deny" });
  }

  const ok = verifySecret(body.password, row.mqtt_password_hash);
  return NextResponse.json({
    result: ok ? "allow" : "deny",
    is_superuser: false,
  });
}
