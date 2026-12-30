import { query } from "./db";

export async function recordAuditLog(params: {
  actorId: string | null;
  actorRole: string | null;
  action: string;
  resourceType: string;
  resourceId?: string | null;
  ipAddress?: string | null;
  details?: Record<string, unknown>;
}): Promise<void> {
  try {
    await query(
      `INSERT INTO audit_logs (actor_id, actor_role, action, resource_type, resource_id, ip_address, details)
       VALUES ($1, $2, $3, $4, $5, $6::inet, $7::jsonb)`,
      [
        params.actorId,
        params.actorRole,
        params.action,
        params.resourceType,
        params.resourceId ?? null,
        params.ipAddress ?? null,
        JSON.stringify(params.details ?? {}),
      ]
    );
  } catch (err) {
    console.error("[AuditLog] Failed to persist audit entry:", err);
  }
}
