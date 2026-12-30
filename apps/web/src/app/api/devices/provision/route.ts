import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { deviceProvisionSchema } from "@/lib/validation";
import { query } from "@/lib/db";
import { encryptField, generateOpaqueToken, hashSecret, verifySecret } from "@/lib/crypto";
import { recordAuditLog } from "@/lib/audit";

/**
 * Verifies Proof-of-Possession (PoP), claims the device for the authenticated user,
 * and issues unique per-device MQTT credentials + HMAC signing key for BLE transfer.
 */
export async function POST(req: NextRequest) {
  const auth = await requireAuth(req);
  if ("response" in auth) return auth.response;

  const body = await req.json().catch(() => null);
  const parsed = deviceProvisionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten().fieldErrors }, { status: 400 });
  }

  const { hardwareId, macAddress, popCode, propertyId, name } = parsed.data;

  // Verify target property belongs to user
  const prop = await query<{ owner_id: string }>(`SELECT owner_id FROM properties WHERE id = $1`, [
    propertyId,
  ]);
  if (!prop.rows[0] || prop.rows[0].owner_id !== auth.session.userId) {
    return NextResponse.json({ error: "Property not found" }, { status: 404 });
  }

  // Locate factory-registered device and prevent hijacking an already-claimed device
  const existing = await query<{
    id: string;
    owner_id: string | null;
    is_claimed: boolean;
    pop_code_hash: string | null;
  }>(
    `SELECT d.id, d.owner_id, d.is_claimed, c.pop_code_hash
     FROM devices d
     LEFT JOIN device_credentials c ON c.device_id = d.id
     WHERE d.hardware_id = $1 AND UPPER(d.mac_address) = UPPER($2)`,
    [hardwareId, macAddress]
  );

  const row = existing.rows[0];
  if (!row) {
    return NextResponse.json({ error: "Unrecognized hardware device" }, { status: 404 });
  }
  if (row.is_claimed && row.owner_id && row.owner_id !== auth.session.userId) {
    return NextResponse.json({ error: "Device is already claimed by another account" }, { status: 409 });
  }
  if (row.pop_code_hash && !verifySecret(popCode, row.pop_code_hash)) {
    return NextResponse.json({ error: "Invalid Proof-of-Possession code" }, { status: 403 });
  }

  const mqttUsername = `dev_${hardwareId.toLowerCase().replace(/[^a-z0-9]/g, "_")}`;
  const mqttPassword = generateOpaqueToken(24);
  const hmacKey = generateOpaqueToken(32);

  await query(
    `UPDATE devices SET
       owner_id = $1, property_id = $2, name = $3, is_claimed = TRUE,
       is_decommissioned = FALSE, provisioned_at = NOW()
     WHERE id = $4`,
    [auth.session.userId, propertyId, name, row.id]
  );

  await query(
    `INSERT INTO device_credentials (device_id, mqtt_username, mqtt_password_hash, command_hmac_enc, pop_code_hash, rotated_at, revoked_at)
     VALUES ($1, $2, $3, $4, $5, NOW(), NULL)
     ON CONFLICT (device_id) DO UPDATE SET
       mqtt_username = EXCLUDED.mqtt_username,
       mqtt_password_hash = EXCLUDED.mqtt_password_hash,
       command_hmac_enc = EXCLUDED.command_hmac_enc,
       rotated_at = NOW(),
       revoked_at = NULL`,
    [row.id, mqttUsername, hashSecret(mqttPassword), encryptField(hmacKey), hashSecret(popCode)]
  );

  await query(
    `INSERT INTO device_health (device_id) VALUES ($1) ON CONFLICT (device_id) DO NOTHING`,
    [row.id]
  );

  await recordAuditLog({
    actorId: auth.session.userId,
    actorRole: auth.session.role,
    action: "device.provisioned",
    resourceType: "device",
    resourceId: row.id,
    details: { hardwareId, propertyId },
  });

  // Return one-time credentials strictly for BLE encrypted transfer to ESP32
  return NextResponse.json({
    deviceId: row.id,
    hardwareId,
    mqtt: {
      host: process.env.APP_DOMAIN ? `mqtt.${process.env.APP_DOMAIN}` : "mqtt.aquacontrol.local",
      port: 8883,
      username: mqttUsername,
      password: mqttPassword,
    },
    hmacKey,
  });
}
