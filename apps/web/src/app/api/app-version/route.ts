import { NextRequest, NextResponse } from "next/server";
import { query } from "@/lib/db";

function compareSemver(a: string, b: string): number {
  const pa = a.split(".").map((n) => parseInt(n, 10) || 0);
  const pb = b.split(".").map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) {
    if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) - (pb[i] ?? 0);
  }
  return 0;
}

export async function GET(req: NextRequest) {
  const platform = req.nextUrl.searchParams.get("platform") === "ios" ? "ios" : "android";
  const currentVersion = req.nextUrl.searchParams.get("currentVersion") ?? "1.0.0";

  try {
    const res = await query<{
      latest_version: string;
      min_supported_version: string;
      is_mandatory: boolean;
      changelog: string;
      store_url: string;
    }>(
      `SELECT latest_version, min_supported_version, is_mandatory, changelog, store_url
       FROM app_releases
       WHERE platform = $1
       ORDER BY published_at DESC
       LIMIT 1`,
      [platform]
    );
    const r = res.rows[0];
    if (r) {
      const updateAvailable = compareSemver(currentVersion, r.latest_version) < 0;
      const belowMin = compareSemver(currentVersion, r.min_supported_version) < 0;
      return NextResponse.json({
        platform,
        currentVersion,
        latestVersion: r.latest_version,
        minSupportedVersion: r.min_supported_version,
        updateAvailable,
        mandatoryUpdate: updateAvailable && (r.is_mandatory || belowMin),
        changelog: r.changelog,
        storeUrl: r.store_url,
      });
    }
  } catch {
    // Fallback static manifest when DB is not initialized yet
  }

  return NextResponse.json({
    platform,
    currentVersion,
    latestVersion: "1.4.0",
    minSupportedVersion: "1.2.0",
    updateAvailable: compareSemver(currentVersion, "1.4.0") < 0,
    mandatoryUpdate: compareSemver(currentVersion, "1.2.0") < 0,
    changelog: "Interactive 3D overhead tank view, BLE provisioning watchdog, and subnode reconnect alerts.",
    storeUrl:
      platform === "ios"
        ? "https://apps.apple.com/app/aquacontrol/id000000000"
        : "https://play.google.com/store/apps/details?id=com.aquacontrol.app",
  });
}
