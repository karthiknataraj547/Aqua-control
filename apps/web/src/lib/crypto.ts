import crypto from "node:crypto";

const SCRYPT_KEYLEN = 64;

export function hashSecret(value: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(value, salt, SCRYPT_KEYLEN).toString("hex");
  return `${salt}:${derived}`;
}

export function verifySecret(value: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  const derived = crypto.scryptSync(value, salt, SCRYPT_KEYLEN);
  const expected = Buffer.from(expectedHex, "hex");
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function sha256Hex(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

export function generateOpaqueToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString("base64url");
}

export function timingSafeEqualStr(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}

function getEncryptionKey(): Buffer {
  const hex = process.env.ENCRYPTION_KEY_HEX;
  if (hex && hex.length === 64) {
    return Buffer.from(hex, "hex");
  }
  // Dev fallback derived deterministically from SESSION_SECRET (set ENCRYPTION_KEY_HEX in production)
  return crypto
    .createHash("sha256")
    .update(process.env.SESSION_SECRET ?? "aquacontrol-dev-only-key")
    .digest();
}

export function encryptField(plaintext: string): string {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString("hex")}.${authTag.toString("hex")}.${encrypted.toString("hex")}`;
}

export function decryptField(payload: string): string {
  const parts = payload.split(".");
  if (parts.length !== 3) throw new Error("Malformed encrypted payload");
  const [ivHex, tagHex, dataHex] = parts;
  const key = getEncryptionKey();
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, Buffer.from(ivHex, "hex"));
  decipher.setAuthTag(Buffer.from(tagHex, "hex"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataHex, "hex")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}

/**
 * Signs a device command identically to ESP32 `AquaMqttClient::verifyHmac`:
 * canonical = `${commandId}|${commandType}|${expiresAtMs}`
 */
export function signDeviceCommand(
  hmacKey: string,
  commandId: string,
  commandType: string,
  expiresAtMs: number
): string {
  const canonical = `${commandId}|${commandType}|${expiresAtMs}`;
  return crypto.createHmac("sha256", hmacKey).update(canonical).digest("hex");
}

export function hashOtp(mobileNumber: string, code: string): string {
  const secret = process.env.OTP_HASH_SECRET ?? "aquacontrol-dev-otp-secret";
  return crypto.createHmac("sha256", secret).update(`${mobileNumber}:${code}`).digest("hex");
}
