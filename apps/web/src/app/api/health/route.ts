import { NextResponse } from "next/server";
import { query } from "@/lib/db";

export async function GET() {
  let dbOk = false;
  try {
    await query("SELECT 1");
    dbOk = true;
  } catch {
    dbOk = false;
  }

  return NextResponse.json(
    {
      status: dbOk ? "ok" : "degraded",
      service: "aquacontrol-api",
      timestamp: new Date().toISOString(),
      database: dbOk ? "connected" : "unavailable",
    },
    { status: dbOk ? 200 : 503 }
  );
}
