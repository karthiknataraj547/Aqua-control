import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { query } from "@/lib/db";
import { recordAuditLog } from "@/lib/audit";

const createFirmwareSchema = z.object({
  nodeType: z.enum(["main", "sub"]),
  version: z.string().regex(/^\d+\.\d+\.\d+$/, "Use semver format e.g. 2.4.2"),
  releaseChannel: z.enum(["stable", "beta", "canary"]).default("stable"),
  binaryUrl: z.string().url().refine((u) => u.startsWith("https://"), "HTTPS binary URL required"),
  sha256Checksum: z.string().regex(/^[0-9a-fA-F]{64}$/, "64-char SHA-256 hex required"),
  changelog: z.string().trim().min(5).max(2000),
  isMandatory: z.boolean().default(false),
  minFromVersion: z.string().regex(/^\d+\.\d+\.\d+$/).optional(),
});

export async function GET(req: NextRequest) {
  const auth = await requireRole(req, ["admin", "support"]);
  if ("response" in auth) return auth.response;

  const res = await query(`SELECT * FROM firmware_versions ORDER BY created_at DESC LIMIT 50`);
  return NextResponse.json({ releases: res.rows });
}

export async function POST(req: NextRequest) {
  const auth = await requireRole(req, ["admin"]);
  if ("response" in auth) return auth.response;

  const body = await req.json().catch(() => null);
  const parsed = createFirmwareSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten().fieldErrors }, { status: 400 });
  }
  const v = parsed.data;

  const res = await query(
    `INSERT INTO firmware_versions
       (node_type, version, release_channel, binary_url, sha256_checksum, changelog, is_mandatory, min_from_version)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
     RETURNING *`,
    [
      v.nodeType,
      v.version,
      v.releaseChannel,
      v.binaryUrl,
      v.sha256Checksum.toLowerCase(),
      v.changelog,
      v.isMandatory,
      v.minFromVersion ?? null,
    ]
  );

  await recordAuditLog({
    actorId: auth.session.userId,
    actorRole: auth.session.role,
    action: "firmware.published",
    resourceType: "firmware",
    resourceId: res.rows[0]?.id,
    details: { nodeType: v.nodeType, version: v.version, channel: v.releaseChannel },
  });

  return NextResponse.json({ release: res.rows[0] }, { status: 201 });
}
