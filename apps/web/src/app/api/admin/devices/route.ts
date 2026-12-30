import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { getAdminDevices } from "@/lib/admin-data";

export async function GET(req: NextRequest) {
  const auth = await requireRole(req, ["admin", "support"]);
  if ("response" in auth) return auth.response;
  const devices = await getAdminDevices();
  return NextResponse.json({ devices });
}
