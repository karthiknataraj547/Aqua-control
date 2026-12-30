import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { deviceCommandSchema } from "@/lib/validation";
import { query, withTenant } from "@/lib/db";
import { decryptField, signDeviceCommand } from "@/lib/crypto";
import { publishDeviceMessage } from "@/lib/mqtt";
import { recordAuditLog } from "@/lib/audit";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(req);
  if ("response" in auth) return auth.response;
  const { id } = await context.params;

  const body = await req.json().catch(() => null);
  const parsed = deviceCommandSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten().fieldErrors }, { status: 400 });
  }

  const device = await withTenant(
    { userId: auth.session.userId, role: auth.session.role },
    async (client) => {
      const res = await client.query<{
        id: string;
        hardware_id: string;
        is_decommissioned: boolean;
        sub_online: boolean | null;
        estop_latched: boolean | null;
      }>(
        `SELECT d.id, d.hardware_id, d.is_decommissioned, h.sub_online, h.estop_latched
         FROM devices d
         LEFT JOIN device_health h ON h.device_id = d.id
         WHERE d.id = $1`,
        [id]
      );
      return res.rows[0] ?? null;
    }
  );

  if (!device || device.is_decommissioned) {
    return NextResponse.json({ error: "Device not found or decommissioned" }, { status: 404 });
  }

  const { commandType, payload, ttlSeconds } = parsed.data;

  // Defense-in-depth server-side safety check (ESP32 Main Node also enforces locally)
  if (commandType === "pump_on") {
    if (device.estop_latched) {
      return NextResponse.json(
        { error: "Emergency stop is latched. Clear E-STOP with authorization before restarting pump." },
        { status: 409 }
      );
    }
    if (device.sub_online === false) {
      return NextResponse.json(
        { error: "Blocked: Subnode is offline. Pump start is disabled until valid sensor readings resume." },
        { status: 409 }
      );
    }
  }

  const credRes = await query<{ command_hmac_enc: string; revoked_at: string | null }>(
    `SELECT command_hmac_enc, revoked_at FROM device_credentials WHERE device_id = $1`,
    [device.id]
  );
  const cred = credRes.rows[0];
  if (!cred || cred.revoked_at) {
    return NextResponse.json({ error: "Device credentials revoked" }, { status: 403 });
  }

  const hmacKey = decryptField(cred.command_hmac_enc);
  const commandId = `cmd_${crypto.randomUUID().replace(/-/g, "")}`;
  const expiresAtMs = Date.now() + ttlSeconds * 1000;
  const signature = signDeviceCommand(hmacKey, commandId, commandType, expiresAtMs);

  const wirePayload = {
    command_id: commandId,
    command_type: commandType,
    payload: payload ?? {},
    expires_at_ms: expiresAtMs,
    signature,
  };

  const sent = await publishDeviceMessage(device.hardware_id, "commands", wirePayload);

  await query(
    `INSERT INTO device_commands (command_id, device_id, issued_by, command_type, payload, signature, status, expires_at, sent_at)
     VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7, to_timestamp($8 / 1000.0), $9)`,
    [
      commandId,
      device.id,
      auth.session.userId,
      commandType,
      JSON.stringify(payload ?? {}),
      signature,
      sent ? "sent" : "queued",
      expiresAtMs,
      sent ? new Date().toISOString() : null,
    ]
  );

  // Immediately mirror E-STOP latch server-side
  if (commandType === "estop") {
    await query(
      `UPDATE device_health SET estop_latched = TRUE, pump_state = 'estop_latched' WHERE device_id = $1`,
      [device.id]
    );
  }

  await recordAuditLog({
    actorId: auth.session.userId,
    actorRole: auth.session.role,
    action: `device.command.${commandType}`,
    resourceType: "device",
    resourceId: device.id,
    details: { commandId, sent },
  });

  return NextResponse.json({ commandId, status: sent ? "sent" : "queued", expiresAtMs }, { status: 202 });
}
