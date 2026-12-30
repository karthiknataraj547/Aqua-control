import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { automationRuleSchema } from "@/lib/validation";
import { withTenant } from "@/lib/db";
import { publishDeviceMessage } from "@/lib/mqtt";
import { recordAuditLog } from "@/lib/audit";

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if ("response" in auth) return auth.response;
  const tankId = req.nextUrl.searchParams.get("tankId");

  const rules = await withTenant(
    { userId: auth.session.userId, role: auth.session.role },
    async (client) => {
      const res = await client.query(
        `SELECT r.*, t.name AS tank_name
         FROM automation_rules r
         JOIN tanks t ON t.id = r.tank_id
         WHERE ($1::uuid IS NULL OR r.tank_id = $1::uuid)`,
        [tankId]
      );
      return res.rows;
    }
  );
  return NextResponse.json({ rules });
}

export async function PUT(req: NextRequest) {
  const auth = await requireAuth(req);
  if ("response" in auth) return auth.response;

  const body = await req.json().catch(() => null);
  const parsed = automationRuleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const v = parsed.data;

  const result = await withTenant(
    { userId: auth.session.userId, role: auth.session.role },
    async (client) => {
      const updated = await client.query(
        `UPDATE automation_rules SET
           enabled=$1, start_below_pct=$2, stop_at_pct=$3, max_pump_runtime_min=$4,
           min_rest_time_min=$5, low_water_alert_pct=$6, high_water_alert_pct=$7,
           tds_max_alert_ppm=$8, subnode_timeout_sec=$9, alert_subnode_offline=$10,
           alert_sensor_fault=$11, alert_pump_failure=$12, dry_run_protection=$13,
           synced_version = synced_version + 1
         WHERE tank_id=$14
         RETURNING *`,
        [
          v.enabled, v.startBelowPct, v.stopAtPct, v.maxPumpRuntimeMin,
          v.minRestTimeMin, v.lowWaterAlertPct, v.highWaterAlertPct,
          v.tdsMaxAlertPpm, v.subnodeTimeoutSec, v.alertSubnodeOffline,
          v.alertSensorFault, v.alertPumpFailure, v.dryRunProtection, v.tankId,
        ]
      );
      const rule = updated.rows[0];
      if (!rule) return null;

      const devRes = await client.query<{ hardware_id: string }>(
        `SELECT d.hardware_id FROM tanks t JOIN devices d ON d.id = t.device_id WHERE t.id = $1`,
        [v.tankId]
      );
      return { rule, hardwareId: devRes.rows[0]?.hardware_id ?? null };
    }
  );

  if (!result) return NextResponse.json({ error: "Tank rule not found" }, { status: 404 });

  if (result.hardwareId) {
    await publishDeviceMessage(result.hardwareId, "config", {
      enabled: v.enabled,
      start_below_pct: v.startBelowPct,
      stop_at_pct: v.stopAtPct,
      max_pump_runtime_min: v.maxPumpRuntimeMin,
      min_rest_time_min: v.minRestTimeMin,
      subnode_timeout_sec: v.subnodeTimeoutSec,
      dry_run_protection: v.dryRunProtection,
    });
  }

  await recordAuditLog({
    actorId: auth.session.userId,
    actorRole: auth.session.role,
    action: "automation.updated",
    resourceType: "tank",
    resourceId: v.tankId,
    details: { startBelowPct: v.startBelowPct, stopAtPct: v.stopAtPct, enabled: v.enabled },
  });

  return NextResponse.json({ rule: result.rule });
}
