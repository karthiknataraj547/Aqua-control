import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { withTenant } from "@/lib/db";
import { buildAttachmentObjectKey, validateAttachmentMetadata } from "@/lib/storage";

const attachmentSchema = z.object({
  filename: z.string().trim().min(1).max(160),
  contentType: z.string().min(3).max(80),
  sizeBytes: z.number().int().positive(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(req);
  if ("response" in auth) return auth.response;
  const { id: ticketId } = await context.params;

  const body = await req.json().catch(() => null);
  const parsed = attachmentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten().fieldErrors }, { status: 400 });
  }

  const check = validateAttachmentMetadata(parsed.data.contentType, parsed.data.sizeBytes);
  if (!check.ok) {
    return NextResponse.json({ error: check.error }, { status: 400 });
  }

  const objectKey = buildAttachmentObjectKey(ticketId, parsed.data.filename);

  const saved = await withTenant(
    { userId: auth.session.userId, role: auth.session.role },
    async (client) => {
      const own = await client.query(`SELECT id FROM support_tickets WHERE id = $1`, [ticketId]);
      if (!own.rows[0]) return null;
      const ins = await client.query(
        `INSERT INTO ticket_attachments (ticket_id, object_key, content_type, size_bytes)
         VALUES ($1, $2, $3, $4)
         RETURNING *`,
        [ticketId, objectKey, parsed.data.contentType, parsed.data.sizeBytes]
      );
      return ins.rows[0];
    }
  );

  if (!saved) {
    return NextResponse.json({ error: "Ticket not found" }, { status: 404 });
  }

  const publicEndpoint = process.env.S3_PUBLIC_ENDPOINT ?? "http://localhost:9000";
  const bucket = process.env.S3_BUCKET ?? "aquacontrol-attachments";

  return NextResponse.json(
    {
      attachment: saved,
      uploadTarget: {
        bucket,
        objectKey,
        endpoint: `${publicEndpoint}/${bucket}/${objectKey}`,
        note: "Sign with S3/MinIO SDK PutObjectCommand in production before returning upload URL.",
      },
    },
    { status: 201 }
  );
}
