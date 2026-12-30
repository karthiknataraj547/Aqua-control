import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { query } from "@/lib/db";

export async function GET(req: NextRequest) {
  const auth = await requireRole(req, ["admin"]);
  if ("response" in auth) return auth.response;

  const res = await query(
    `SELECT a.*, u.full_name AS actor_name
     FROM audit_logs a
     LEFT JOIN users u ON u.id = a.actor_id
     ORDER BY a.created_at DESC
     LIMIT 200`
  );
  return NextResponse.json({ logs: res.rows });
}
