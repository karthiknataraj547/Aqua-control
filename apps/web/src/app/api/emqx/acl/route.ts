import { NextRequest, NextResponse } from "next/server";
import { query } from "@/lib/db";
import { timingSafeEqualStr } from "@/lib/crypto";

/**
 * EMQX 5.x HTTP Authorization (ACL) Webhook.
 * Strictly guarantees Device A can NEVER publish or subscribe to Device B's topics.
 */
export async function POST(req: NextRequest) {
  const expectedSecret = process.env.EMQX_WEBHOOK_SECRET;
  const providedSecret = req.headers.get("x-emqx-webhook-secret") ?? "";
  if (expectedSecret && !timingSafeEqualStr(providedSecret, expectedSecret)) {
    return NextResponse.json({ result: "deny" }, { status: 403 });
  }

  const body = (await req.json().catch(() => ({}))) as {
    username?: string;
    topic?: string;
    action?: "publish" | "subscribe" | "all";
  };

  if (!body.username || !body.topic || !body.action) {
    return NextResponse.json({ result: "deny" });
  }

  if (body.username === (process.env.MQTT_BACKEND_USERNAME ?? "aquacontrol-backend")) {
    return NextResponse.json({ result: "allow" });
  }

  const res = await query<{ hardware_id: string; is_decommissioned: boolean; revoked_at: string | null }>(
    `SELECT d.hardware_id, d.is_decommissioned, c.revoked_at
     FROM device_credentials c
     JOIN devices d ON d.id = c.device_id
     WHERE c.mqtt_username = $1`,
    [body.username]
  );

  const row = res.rows[0];
  if (!row || row.is_decommissioned || row.revoked_at) {
    return NextResponse.json({ result: "deny" });
  }

  const prefix = `devices/${row.hardware_id}/`;
  if (!body.topic.startsWith(prefix)) {
    return NextResponse.json({ result: "deny" });
  }

  const leaf = body.topic.slice(prefix.length);
  const allowedPublish = new Set(["telemetry", "status", "heartbeat", "ack", "events"]);
  const allowedSubscribe = new Set(["commands", "config", "firmware"]);

  if (body.action === "publish" && allowedPublish.has(leaf)) {
    return NextResponse.json({ result: "allow" });
  }
  if (body.action === "subscribe" && allowedSubscribe.has(leaf)) {
    return NextResponse.json({ result: "allow" });
  }

  return NextResponse.json({ result: "deny" });
}
