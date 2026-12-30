import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { decommissionSchema } from "@/lib/validation";
import { query, withTenant } from "@/lib/db";
import { decryptField, signDeviceCommand } from "@/lib/crypto";
import { publishDeviceMessage } from "@/lib/mqtt";
import { recordAuditLog } from "@/lib/audit";

/**
 * Secure Remote Device Removal & Decommission Flow:
 * 1. Verifies confirmation hardware ID and server-side ownership.
 * 2. Sends signed decommission/factory_reset command if reachable (queues otherwise).
 * 3. Immediately revokes MQTT credentials & cloud access regardless of online status.
 * 4. Disassociates device from user's account and records audit trail.
 */
export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(req);
  if ("response" in auth) return auth.response;
  const { id } = await context.params;

  const body = await req.json().catch(() => null);
  const parsed = decommissionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten().fieldErrors }, { status: 400 });
  }

  const device = await withTenant(
    { userId: auth.session.userId, role: auth.session.role },
    async (client) => {
      const res = await client.query<{ id: string; hardware_id: string }>(
        `SELECT id, hardware_id FROM devices WHERE id = $1`,
        [id]
      );
      return res.rows[0] ?? null;
    }
  );

  if (!device) return NextResponse.json({ error: "Device not found" }, { status: 404 });
  if (device.hardware_id !== parsed.data.confirmHardwareId) {
    return NextResponse.json({ error: "Hardware ID confirmation mismatch" }, { status: 400 });
  }

  let commandSent = false;
  const credRes = await query<{ command_hmac_enc: string }>(
    `SELECT command_hmac_enc FROM device_credentials WHERE device_id = $1`,
    [device.id]
  );
  if (credRes.rows[0]) {
    const hmacKey = decryptField(credRes.rows[0].command_hmac_enc);
    const commandId = `dec_${crypto.randomUUID().replace(/-/g, "")}`;
    const cmdType = parsed.data.factoryReset ? "factory_reset" : "decommission";
    const expiresAtMs = Date.now() + 7 * 24 * 60 * 60 * 1000;
    const signature = signDeviceCommand(hmacKey, commandId, cmdType, expiresAtMs);
    commandSent = await publishDeviceMessage(device.hardware_id, "commands", {
      command_id: commandId,
      command_type: cmdType,
      expires_at_ms: expiresAtMs,
      signature,
    });

    await query(
      `INSERT INTO device_commands (command_id, device_id, issued_by, command_type, signature, status, expires_at, sent_at)
       VALUES ($1, $2, $3, $4, $5, $6, to_timestamp($7 / 1000.0), $8)`,
      [
        commandId,
        device.id,
        auth.session.userId,
        cmdType,
        signature,
        commandSent ? "sent" : "queued",
        expiresAtMs,
        commandSent ? new Date().toISOString() : null,
      ]
    );
  }

  // Immediately revoke cloud & MQTT credentials and unlink from user account
  await query(`UPDATE device_credentials SET revoked_at = NOW() WHERE device_id = $1`, [device.id]);
  await query(`UPDATE tanks SET device_id = NULL WHERE device_id = $1`, [device.id]);
  await query(
    `UPDATE devices SET
       owner_id = NULL, property_id = NULL, is_claimed = FALSE,
       is_decommissioned = TRUE, health_status = 'decommissioned',
       pending_factory_reset = $2, decommissioned_at = NOW()
     WHERE id = $1`,
    [device.id, parsed.data.factoryReset && !commandSent]
  );

  await recordAuditLog({
    actorId: auth.session.userId,
    actorRole: auth.session.role,
    action: "device.decommissioned",
    resourceType: "device",
    resourceId: device.id,
    details: {
      hardwareId: device.hardware_id,
      factoryResetRequested: parsed.data.factoryReset,
      commandDeliveredImmediately: commandSent,
      reason: parsed.data.reason ?? null,
    },
  });

  return NextResponse.json({
    removed: true,
    cloudAccessRevoked: true,
    factoryResetQueued: parsed.data.factoryReset && !commandSent,
    commandSent,
  });
}
