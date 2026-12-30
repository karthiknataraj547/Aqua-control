import crypto from "node:crypto";

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "video/mp4",
  "video/quicktime",
]);

export function validateAttachmentMetadata(contentType: string, sizeBytes: number): {
  ok: boolean;
  error?: string;
} {
  const maxBytes = Number(process.env.MAX_UPLOAD_MB ?? 25) * 1024 * 1024;
  if (!ALLOWED_MIME_TYPES.has(contentType)) {
    return { ok: false, error: "Unsupported file type. Allowed: JPEG, PNG, WebP, MP4, MOV." };
  }
  if (sizeBytes <= 0 || sizeBytes > maxBytes) {
    return { ok: false, error: `File must be between 1 byte and ${maxBytes / (1024 * 1024)} MB.` };
  }
  return { ok: true };
}

export function buildAttachmentObjectKey(ticketId: string, filename: string): string {
  const ext = filename.split(".").pop()?.replace(/[^a-zA-Z0-9]/g, "").slice(0, 8) || "bin";
  return `tickets/${ticketId}/${crypto.randomUUID()}.${ext}`;
}
