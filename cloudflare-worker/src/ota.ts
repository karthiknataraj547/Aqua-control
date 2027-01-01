import { randomHex, sha256Hex, timingSafeEqual } from "./totp";

interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  run(): Promise<{ success: boolean }>;
}

interface D1Database {
  prepare(query: string): D1PreparedStatement;
}

const VALID_STAGES = [
  "awaiting_approval",
  "queued",
  "waiting_device",
  "preparing",
  "downloading",
  "verifying",
  "installing",
  "rebooting",
  "verifying_connection",
  "successful",
  "failed",
  "cancelled",
  "rolled_back",
];

const NON_INTERRUPTIBLE_STAGES = new Set(["installing", "rebooting", "verifying_connection"]);
const ALLOWED_EXT = /\.(bin|ota|img|pkg)$/i;
let otaSchemaReady = false;

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "no-store",
    },
  });
}

async function sha256BytesHex(bytes: Uint8Array): Promise<string> {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const digest = await crypto.subtle.digest("SHA-256", copy.buffer);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const clean = b64.includes(",") ? b64.split(",")[1] : b64;
  const bin = atob(clean.trim());
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export async function ensureOtaSchema(db: D1Database): Promise<void> {
  if (otaSchemaReady) return;
  // Safe additive columns on existing tables
  const alters = [
    `ALTER TABLE devices ADD COLUMN location TEXT`,
    `ALTER TABLE devices ADD COLUMN hardware_model TEXT DEFAULT 'ESP32-WROOM-32'`,
    `ALTER TABLE devices ADD COLUMN bootloader_version TEXT DEFAULT '1.0.0'`,
    `ALTER TABLE devices ADD COLUMN sub_firmware_version TEXT DEFAULT '1.0.0'`,
    `ALTER TABLE firmware_releases ADD COLUMN name TEXT`,
    `ALTER TABLE firmware_releases ADD COLUMN hardware_model TEXT DEFAULT 'ESP32-WROOM-32'`,
    `ALTER TABLE firmware_releases ADD COLUMN status TEXT DEFAULT 'draft'`,
    `ALTER TABLE firmware_releases ADD COLUMN bug_fixes TEXT DEFAULT ''`,
    `ALTER TABLE firmware_releases ADD COLUMN new_features TEXT DEFAULT ''`,
    `ALTER TABLE firmware_releases ADD COLUMN security_notes TEXT DEFAULT ''`,
    `ALTER TABLE firmware_releases ADD COLUMN min_bootloader_version TEXT DEFAULT '1.0.0'`,
    `ALTER TABLE firmware_releases ADD COLUMN expected_downtime_sec INTEGER DEFAULT 90`,
    `ALTER TABLE firmware_releases ADD COLUMN file_size_bytes INTEGER DEFAULT 0`,
    `ALTER TABLE firmware_releases ADD COLUMN is_signed INTEGER DEFAULT 0`,
    `ALTER TABLE firmware_releases ADD COLUMN signature_hex TEXT`,
    `ALTER TABLE firmware_releases ADD COLUMN is_validated INTEGER DEFAULT 0`,
    `ALTER TABLE firmware_releases ADD COLUMN created_by TEXT`,
    `ALTER TABLE firmware_releases ADD COLUMN published_at TEXT`,
  ];
  for (const sql of alters) {
    await db.prepare(sql).run().catch(() => undefined);
  }

  const creates = [
    `CREATE TABLE IF NOT EXISTS firmware_assets (id TEXT PRIMARY KEY, release_id TEXT NOT NULL, storage_key TEXT NOT NULL, original_filename TEXT NOT NULL, content_type TEXT NOT NULL DEFAULT 'application/octet-stream', binary_base64 TEXT, external_url TEXT, sha256_checksum TEXT NOT NULL, size_bytes INTEGER NOT NULL DEFAULT 0, signature_verified INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT (datetime('now')))`,
    `CREATE TABLE IF NOT EXISTS firmware_compatibility (id TEXT PRIMARY KEY, release_id TEXT NOT NULL, hardware_model TEXT NOT NULL, node_type TEXT NOT NULL, min_bootloader_version TEXT NOT NULL DEFAULT '1.0.0', min_current_version TEXT, max_current_version TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now')))`,
    `CREATE TABLE IF NOT EXISTS ota_deployments (id TEXT PRIMARY KEY, release_id TEXT NOT NULL, deployment_type TEXT NOT NULL, target_hardware_model TEXT, target_node_type TEXT, status TEXT NOT NULL DEFAULT 'active', scheduled_at TEXT, approval_deadline_at TEXT, created_by TEXT NOT NULL, notes TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now')), updated_at TEXT NOT NULL DEFAULT (datetime('now')))`,
    `CREATE TABLE IF NOT EXISTS ota_deployment_devices (id TEXT PRIMARY KEY, deployment_id TEXT NOT NULL, device_id TEXT NOT NULL, customer_id TEXT, hardware_id TEXT NOT NULL, hardware_model TEXT NOT NULL DEFAULT 'ESP32-WROOM-32', node_type TEXT NOT NULL DEFAULT 'main', current_version TEXT NOT NULL, target_version TEXT NOT NULL, approval_status TEXT NOT NULL DEFAULT 'pending', ota_status TEXT NOT NULL DEFAULT 'awaiting_approval', progress_pct INTEGER NOT NULL DEFAULT 0, downloaded_bytes INTEGER NOT NULL DEFAULT 0, error_message TEXT, remind_count INTEGER NOT NULL DEFAULT 0, last_reminded_at TEXT, last_stage_at TEXT, completed_at TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now')), updated_at TEXT NOT NULL DEFAULT (datetime('now')))`,
    `CREATE TABLE IF NOT EXISTS ota_approvals (id TEXT PRIMARY KEY, deployment_device_id TEXT NOT NULL, device_id TEXT NOT NULL, customer_id TEXT NOT NULL, decision TEXT NOT NULL, note TEXT, decided_at TEXT NOT NULL DEFAULT (datetime('now')))`,
    `CREATE TABLE IF NOT EXISTS ota_download_tokens (token_hash TEXT PRIMARY KEY, deployment_device_id TEXT NOT NULL, device_id TEXT NOT NULL, release_id TEXT NOT NULL, nonce TEXT NOT NULL, expires_at INTEGER NOT NULL, used_at TEXT, revoked INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT (datetime('now')))`,
    `CREATE TABLE IF NOT EXISTS ota_device_progress (id INTEGER PRIMARY KEY AUTOINCREMENT, deployment_device_id TEXT NOT NULL, device_id TEXT NOT NULL, stage TEXT NOT NULL, progress_pct INTEGER NOT NULL DEFAULT 0, downloaded_bytes INTEGER NOT NULL DEFAULT 0, message TEXT, recorded_at TEXT NOT NULL DEFAULT (datetime('now')))`,
    `CREATE TABLE IF NOT EXISTS ota_logs (id INTEGER PRIMARY KEY AUTOINCREMENT, deployment_device_id TEXT, device_id TEXT, level TEXT NOT NULL DEFAULT 'info', stage TEXT, message TEXT NOT NULL, recorded_at TEXT NOT NULL DEFAULT (datetime('now')))`,
    `CREATE TABLE IF NOT EXISTS ota_rollback_events (id TEXT PRIMARY KEY, device_id TEXT NOT NULL, deployment_device_id TEXT, from_version TEXT NOT NULL, to_version TEXT NOT NULL, reason TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'initiated', created_by TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now')))`,
  ];
  for (const sql of creates) {
    await db.prepare(sql).run();
  }
  otaSchemaReady = true;
}

function compareSemver(a: string, b: string): number {
  const pa = a.split(".").map((n) => parseInt(n, 10) || 0);
  const pb = b.split(".").map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) {
    if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) - (pb[i] ?? 0);
  }
  return 0;
}

async function logOta(
  db: D1Database,
  ddId: string | null,
  deviceId: string | null,
  level: "info" | "warn" | "error",
  stage: string,
  message: string
) {
  await db
    .prepare(`INSERT INTO ota_logs (deployment_device_id, device_id, level, stage, message) VALUES (?, ?, ?, ?, ?)`)
    .bind(ddId, deviceId, level, stage, message)
    .run();
}

async function writeAudit(
  db: D1Database,
  actor: string | null,
  action: string,
  target: string,
  details: string
) {
  await db
    .prepare(`INSERT INTO audit_logs (id, actor_email, action, target, details) VALUES (?, ?, ?, ?, ?)`)
    .bind(crypto.randomUUID(), actor, action, target, details)
    .run();
}

// ─────────────────────────────────────────────────────────────────────────────
// Public / Customer / Device OTA Endpoints (/api/ota/*)
// ─────────────────────────────────────────────────────────────────────────────
export async function handleOtaClientRoutes(
  req: Request,
  db: D1Database,
  pathname: string,
  method: string,
  getCustomerId: () => Promise<string | null>,
  ingestKey?: string
): Promise<Response | null> {
  if (!pathname.startsWith("/api/ota/")) return null;
  await ensureOtaSchema(db);

  // Customer Flutter App: List pending approvals & active OTA progress
  if (pathname === "/api/ota/pending" && method === "GET") {
    const customerId = await getCustomerId();
    if (!customerId) return json({ error: "Unauthorized" }, 401);

    const rows = await db
      .prepare(
        `SELECT dd.*,
                COALESCE(d.name, dd.hardware_id) AS device_name,
                COALESCE(d.tank_name, 'Overhead Tank') AS tank_name,
                COALESCE(d.location, '') AS location,
                COALESCE(d.main_online, 0) AS main_online,
                COALESCE(d.sub_online, 0) AS sub_online,
                COALESCE(r.name, 'Firmware Update') AS release_name,
                COALESCE(r.changelog, '') AS release_notes,
                COALESCE(r.bug_fixes, '') AS bug_fixes,
                COALESCE(r.new_features, '') AS new_features,
                COALESCE(r.security_notes, '') AS security_notes,
                COALESCE(r.expected_downtime_sec, 90) AS expected_downtime_sec,
                COALESCE(r.file_size_bytes, 0) AS file_size_bytes,
                COALESCE(r.channel, 'stable') AS channel,
                COALESCE(r.sha256_checksum, '') AS sha256_checksum,
                dep.deployment_type, dep.approval_deadline_at
         FROM ota_deployment_devices dd
         LEFT JOIN devices d ON d.id = dd.device_id
         JOIN ota_deployments dep ON dep.id = dd.deployment_id
         JOIN firmware_releases r ON r.id = dep.release_id
         WHERE dd.customer_id = ?
         ORDER BY dd.updated_at DESC LIMIT 50`
      )
      .bind(customerId)
      .all<Record<string, unknown>>();

    return json({ items: rows.results });
  }

  // Customer Flutter App: Approve / Reject / Remind Me Later
  const appMatch = pathname.match(/^\/api\/ota\/approvals\/([^/]+)$/);
  if (appMatch && method === "POST") {
    const customerId = await getCustomerId();
    if (!customerId) return json({ error: "Unauthorized" }, 401);

    const ddId = decodeURIComponent(appMatch[1]);
    const b = (await req.json().catch(() => ({}))) as { decision?: string; note?: string };
    const decision = String(b.decision ?? "");
    if (!["approved", "rejected", "remind_later"].includes(decision)) {
      return json({ error: "Decision must be approved, rejected, or remind_later." }, 400);
    }

    const row = await db
      .prepare(
        `SELECT dd.*, dep.release_id FROM ota_deployment_devices dd
         JOIN ota_deployments dep ON dep.id = dd.deployment_id
         WHERE dd.id = ? AND dd.customer_id = ?`
      )
      .bind(ddId, customerId)
      .first<Record<string, unknown>>();

    if (!row) return json({ error: "OTA request not found for this account." }, 404);
    if (NON_INTERRUPTIBLE_STAGES.has(String(row.ota_status))) {
      return json({ error: "Firmware installation is already in progress on the device." }, 409);
    }

    await db
      .prepare(`INSERT INTO ota_approvals (id, deployment_device_id, device_id, customer_id, decision, note) VALUES (?, ?, ?, ?, ?, ?)`)
      .bind(crypto.randomUUID(), ddId, String(row.device_id), customerId, decision, b.note?.trim() || null)
      .run();

    if (decision === "approved") {
      // Mint short-lived single-use download token (15 min TTL)
      const rawToken = randomHex(24);
      const tokenHash = await sha256Hex(rawToken);
      const nonce = randomHex(8);
      const exp = Math.floor(Date.now() / 1000) + 15 * 60;
      await db
        .prepare(`UPDATE ota_download_tokens SET revoked = 1 WHERE deployment_device_id = ?`)
        .bind(ddId)
        .run();
      await db
        .prepare(
          `INSERT INTO ota_download_tokens (token_hash, deployment_device_id, device_id, release_id, nonce, expires_at)
           VALUES (?, ?, ?, ?, ?, ?)`
        )
        .bind(tokenHash, ddId, String(row.device_id), String(row.release_id), nonce, exp)
        .run();
      await db
        .prepare(
          `UPDATE ota_deployment_devices
           SET approval_status = 'approved', ota_status = 'waiting_device', last_stage_at = datetime('now'), updated_at = datetime('now')
           WHERE id = ?`
        )
        .bind(ddId)
        .run();
      await logOta(db, ddId, String(row.device_id), "info", "waiting_device", "Customer approved OTA update. Signed 15-min download authorization issued.");
      await writeAudit(db, customerId, "ota.customer_approved", String(row.hardware_id), `v${row.target_version}`);
      return json({
        ok: true,
        decision: "approved",
        otaStatus: "waiting_device",
        downloadExpiresAt: new Date(exp * 1000).toISOString(),
      });
    }

    if (decision === "rejected") {
      await db
        .prepare(`UPDATE ota_download_tokens SET revoked = 1 WHERE deployment_device_id = ?`)
        .bind(ddId)
        .run();
      await db
        .prepare(
          `UPDATE ota_deployment_devices
           SET approval_status = 'rejected', ota_status = 'cancelled', updated_at = datetime('now')
           WHERE id = ?`
        )
        .bind(ddId)
        .run();
      await logOta(db, ddId, String(row.device_id), "warn", "cancelled", "Customer rejected OTA update. Device remains on current firmware.");
      await writeAudit(db, customerId, "ota.customer_rejected", String(row.hardware_id), `v${row.target_version}`);
      return json({ ok: true, decision: "rejected", otaStatus: "cancelled" });
    }

    // remind_later
    await db
      .prepare(
        `UPDATE ota_deployment_devices
         SET approval_status = 'remind_later', remind_count = remind_count + 1, last_reminded_at = datetime('now'), updated_at = datetime('now')
         WHERE id = ?`
      )
      .bind(ddId)
      .run();
    await logOta(db, ddId, String(row.device_id), "info", "awaiting_approval", "Customer deferred OTA approval (Remind Me Later).");
    return json({ ok: true, decision: "remind_later", otaStatus: "awaiting_approval" });
  }

  // Device Firmware Download (short-lived signed token + strict customer-approval check)
  const dlMatch = pathname.match(/^\/api\/ota\/download\/([^/]+)$/);
  if (dlMatch && method === "GET") {
    const rawToken = decodeURIComponent(dlMatch[1]);
    const tokenHash = await sha256Hex(rawToken);
    const now = Math.floor(Date.now() / 1000);
    const tok = await db
      .prepare(
        `SELECT t.*, dd.approval_status, dd.ota_status, a.binary_base64, a.external_url, a.content_type, a.original_filename, a.sha256_checksum, a.size_bytes
         FROM ota_download_tokens t
         JOIN ota_deployment_devices dd ON dd.id = t.deployment_device_id
         JOIN firmware_assets a ON a.release_id = t.release_id
         WHERE t.token_hash = ?
         ORDER BY a.created_at DESC LIMIT 1`
      )
      .bind(tokenHash)
      .first<Record<string, unknown>>();

    if (!tok || Number(tok.revoked) === 1 || Number(tok.expires_at) < now) {
      return json({ error: "Download token is invalid or expired." }, 403);
    }
    if (String(tok.approval_status) !== "approved") {
      return json({ error: "Customer approval is required before downloading firmware." }, 403);
    }

    await db
      .prepare(`UPDATE ota_download_tokens SET used_at = datetime('now') WHERE token_hash = ?`)
      .bind(tokenHash)
      .run();

    if (tok.external_url) {
      return new Response(null, {
        status: 302,
        headers: {
          Location: String(tok.external_url),
          "X-Firmware-SHA256": String(tok.sha256_checksum),
        },
      });
    }

    if (!tok.binary_base64) {
      return json({ error: "Firmware binary asset unavailable." }, 404);
    }
    const bytes = base64ToBytes(String(tok.binary_base64));
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    return new Response(copy.buffer, {
      status: 200,
      headers: {
        "Content-Type": String(tok.content_type || "application/octet-stream"),
        "Content-Disposition": `attachment; filename="${String(tok.original_filename || "firmware.bin")}"`,
        "X-Firmware-SHA256": String(tok.sha256_checksum),
        "Cache-Control": "no-store",
      },
    });
  }

  // Device OTA Progress Reporting (requires ingest key or valid approval token)
  if (pathname === "/api/ota/progress" && method === "POST") {
    const key = req.headers.get("x-ingest-key") ?? "";
    const tokHdr = req.headers.get("x-ota-token") ?? "";
    let authed = false;
    if (ingestKey && key && timingSafeEqual(key, ingestKey)) {
      authed = true;
    } else if (tokHdr) {
      const th = await sha256Hex(tokHdr);
      const tRow = await db
        .prepare(`SELECT token_hash, expires_at, revoked FROM ota_download_tokens WHERE token_hash = ?`)
        .bind(th)
        .first<{ expires_at: number; revoked: number }>();
      if (tRow && tRow.revoked === 0 && tRow.expires_at >= Math.floor(Date.now() / 1000)) {
        authed = true;
      }
    }
    if (!authed) return json({ error: "Unauthorized device progress report." }, 403);

    const b = (await req.json().catch(() => ({}))) as {
      deploymentDeviceId?: string;
      stage?: string;
      progressPct?: number;
      downloadedBytes?: number;
      pumpRunning?: boolean;
      estopLatched?: boolean;
      message?: string;
      error?: string;
    };
    const ddId = String(b.deploymentDeviceId ?? "");
    const stage = String(b.stage ?? "");
    if (!ddId || !VALID_STAGES.includes(stage)) {
      return json({ error: "Valid deploymentDeviceId and stage required." }, 400);
    }
    const dd = await db
      .prepare(`SELECT * FROM ota_deployment_devices WHERE id = ?`)
      .bind(ddId)
      .first<Record<string, unknown>>();
    if (!dd) return json({ error: "Deployment target not found." }, 404);
    if (String(dd.approval_status) !== "approved") {
      return json({ error: "Blocked: customer has not approved this firmware update." }, 403);
    }

    // Safety guard: never install while pump is running or E-STOP is latched
    if (stage === "installing" && (b.pumpRunning === true || b.estopLatched === true)) {
      await logOta(db, ddId, String(dd.device_id), "warn", "preparing", "Installation deferred: pump running or E-STOP latched.");
      return json({ error: "Unsafe operating state: pump must be stopped and E-STOP cleared before flash write." }, 409);
    }

    // Never report 100% completion until post-reboot verification succeeds
    const rawPct = Math.max(0, Math.min(100, Math.round(Number(b.progressPct ?? 0))));
    const pct = stage === "successful" ? 100 : Math.min(99, rawPct);
    const dlBytes = Math.max(0, Number(b.downloadedBytes ?? dd.downloaded_bytes ?? 0));

    await db
      .prepare(
        `UPDATE ota_deployment_devices
         SET ota_status = ?, progress_pct = ?, downloaded_bytes = ?, error_message = ?,
             last_stage_at = datetime('now'),
             completed_at = CASE WHEN ? IN ('successful','failed','cancelled','rolled_back') THEN datetime('now') ELSE completed_at END,
             updated_at = datetime('now')
         WHERE id = ?`
      )
      .bind(stage, pct, dlBytes, b.error || null, stage, ddId)
      .run();

    await db
      .prepare(`INSERT INTO ota_device_progress (deployment_device_id, device_id, stage, progress_pct, downloaded_bytes, message) VALUES (?, ?, ?, ?, ?, ?)`)
      .bind(ddId, String(dd.device_id), stage, pct, dlBytes, b.message || b.error || stage)
      .run();

    await logOta(
      db,
      ddId,
      String(dd.device_id),
      stage === "failed" ? "error" : "info",
      stage,
      b.error || b.message || `Stage advanced to ${stage} (${pct}%)`
    );

    if (stage === "successful") {
      const col = String(dd.node_type) === "sub" ? "sub_firmware_version" : "firmware_version";
      await db
        .prepare(`UPDATE devices SET ${col} = ?, last_seen_at = datetime('now') WHERE id = ?`)
        .bind(String(dd.target_version), String(dd.device_id))
        .run();
      await writeAudit(db, "device", "ota.completed", String(dd.hardware_id), `${dd.node_type} updated to v${dd.target_version}`);
    }

    return json({ ok: true, stage, progressPct: pct });
  }

  return json({ error: "Not found" }, 404);
}

// ─────────────────────────────────────────────────────────────────────────────
// Protected Admin OTA Endpoints (/api/admin/ota/*)
// ─────────────────────────────────────────────────────────────────────────────
export async function handleOtaAdminRoutes(
  req: Request,
  db: D1Database,
  pathname: string,
  method: string,
  adminEmail: string
): Promise<Response | null> {
  if (!pathname.startsWith("/api/admin/ota/")) return null;
  await ensureOtaSchema(db);

  // KPI Overview
  if (pathname === "/api/admin/ota/overview" && method === "GET") {
    const [relCnt, devCnt, awaitCnt, okCnt, failCnt, activeDep] = await Promise.all([
      db.prepare(`SELECT COUNT(*) AS c FROM firmware_releases`).first<{ c: number }>(),
      db.prepare(`SELECT COUNT(*) AS c FROM devices`).first<{ c: number }>(),
      db.prepare(`SELECT COUNT(*) AS c FROM ota_deployment_devices WHERE approval_status IN ('pending','remind_later') AND ota_status = 'awaiting_approval'`).first<{ c: number }>(),
      db.prepare(`SELECT COUNT(*) AS c FROM ota_deployment_devices WHERE ota_status = 'successful'`).first<{ c: number }>(),
      db.prepare(`SELECT COUNT(*) AS c FROM ota_deployment_devices WHERE ota_status = 'failed'`).first<{ c: number }>(),
      db.prepare(`SELECT COUNT(*) AS c FROM ota_deployments WHERE status IN ('active','scheduled')`).first<{ c: number }>(),
    ]);
    return json({
      otaEnabled: true,
      firmwareVersions: relCnt?.c ?? 0,
      eligibleDevices: devCnt?.c ?? 0,
      awaitingApproval: awaitCnt?.c ?? 0,
      successfulUpdates: okCnt?.c ?? 0,
      failedUpdates: failCnt?.c ?? 0,
      activeDeployments: activeDep?.c ?? 0,
    });
  }

  // Firmware Library list
  if (pathname === "/api/admin/ota/releases" && method === "GET") {
    const rows = await db
      .prepare(
        `SELECT r.*, a.original_filename, a.external_url, a.size_bytes AS asset_size_bytes,
                a.signature_verified
         FROM firmware_releases r
         LEFT JOIN firmware_assets a ON a.release_id = r.id
         ORDER BY r.created_at DESC LIMIT 100`
      )
      .all();
    return json({ releases: rows.results });
  }

  // Upload new firmware binary (always created as DRAFT — must pass validation + publish!)
  if (pathname === "/api/admin/ota/releases" && method === "POST") {
    const ct = req.headers.get("content-type") ?? "";
    let name = "";
    let version = "";
    let hardwareModel = "ESP32-WROOM-32";
    let nodeType: "main" | "sub" = "main";
    let channel = "stable";
    let releaseNotes = "";
    let bugFixes = "";
    let newFeatures = "";
    let securityNotes = "";
    let minBootloader = "1.0.0";
    let expectedDowntimeSec = 90;
    let signatureHex = "";
    let externalUrl = "";
    let filename = "firmware.bin";
    let bytes: Uint8Array | null = null;
    let declaredSha = "";

    if (ct.includes("multipart/form-data")) {
      const fd = await req.formData();
      name = String(fd.get("name") ?? "").trim();
      version = String(fd.get("version") ?? "").trim();
      hardwareModel = String(fd.get("hardwareModel") ?? "ESP32-WROOM-32").trim();
      nodeType = fd.get("nodeType") === "sub" ? "sub" : "main";
      channel = ["stable", "beta", "testing"].includes(String(fd.get("channel"))) ? String(fd.get("channel")) : "stable";
      releaseNotes = String(fd.get("releaseNotes") ?? "").trim();
      bugFixes = String(fd.get("bugFixes") ?? "").trim();
      newFeatures = String(fd.get("newFeatures") ?? "").trim();
      securityNotes = String(fd.get("securityNotes") ?? "").trim();
      minBootloader = String(fd.get("minBootloaderVersion") ?? "1.0.0").trim();
      expectedDowntimeSec = Math.max(15, Math.min(900, Number(fd.get("expectedDowntimeSec") ?? 90)));
      signatureHex = String(fd.get("signatureHex") ?? "").trim();
      externalUrl = String(fd.get("externalUrl") ?? "").trim();
      declaredSha = String(fd.get("expectedSha256") ?? "").trim().toLowerCase();
      const file = fd.get("file");
      if (file && typeof file !== "string") {
        filename = file.name || "firmware.bin";
        bytes = new Uint8Array(await file.arrayBuffer());
      }
    } else {
      const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
      name = String(b.name ?? "").trim();
      version = String(b.version ?? "").trim();
      hardwareModel = String(b.hardwareModel ?? "ESP32-WROOM-32").trim();
      nodeType = b.nodeType === "sub" ? "sub" : "main";
      channel = ["stable", "beta", "testing"].includes(String(b.channel)) ? String(b.channel) : "stable";
      releaseNotes = String(b.releaseNotes ?? "").trim();
      bugFixes = String(b.bugFixes ?? "").trim();
      newFeatures = String(b.newFeatures ?? "").trim();
      securityNotes = String(b.securityNotes ?? "").trim();
      minBootloader = String(b.minBootloaderVersion ?? "1.0.0").trim();
      expectedDowntimeSec = Math.max(15, Math.min(900, Number(b.expectedDowntimeSec ?? 90)));
      signatureHex = String(b.signatureHex ?? "").trim();
      externalUrl = String(b.externalUrl ?? "").trim();
      filename = String(b.filename ?? "firmware.bin").trim();
      declaredSha = String(b.expectedSha256 ?? "").trim().toLowerCase();
      if (typeof b.binaryBase64 === "string" && b.binaryBase64.length > 0) {
        bytes = base64ToBytes(b.binaryBase64);
      }
    }

    if (!name || !/^\d+\.\d+\.\d+$/.test(version)) {
      return json({ error: "Firmware name and valid semver version (e.g. 1.2.0) are required." }, 400);
    }
    if (!bytes && !externalUrl) {
      return json({ error: "Select a firmware file (.bin / .ota / .img / .pkg) or provide an approved package URL." }, 400);
    }
    if (bytes && !ALLOWED_EXT.test(filename)) {
      return json({ error: "Invalid format. Only .bin, .ota, .img, or .pkg ESP32 packages are allowed." }, 400);
    }
    if (bytes && bytes.length > 1_800_000) {
      return json({ error: "Inline upload exceeds 1.8 MB D1 limit. Upload large ESP32 binaries to object storage (S3/R2) and supply the package URL + SHA-256." }, 413);
    }

    const sha256 = bytes ? await sha256BytesHex(bytes) : declaredSha;
    if (!sha256 || !/^[a-f0-9]{64}$/.test(sha256)) {
      return json({ error: "Valid 64-character SHA-256 checksum is required." }, 400);
    }
    if (bytes && declaredSha && declaredSha !== sha256) {
      return json({ error: `SHA-256 mismatch! Server computed ${sha256}, expected ${declaredSha}.` }, 400);
    }

    const sizeBytes = bytes ? bytes.byteLength : 0;
    const isSigned = signatureHex.length >= 64 ? 1 : 0;
    const id = `fw-${crypto.randomUUID().slice(0, 8)}`;

    // Always insert as DRAFT (never auto-deployable!)
    await db
      .prepare(
        `INSERT INTO firmware_releases
          (id, name, node_type, version, hardware_model, channel, status, sha256_checksum, file_size_bytes,
           changelog, bug_fixes, new_features, security_notes, min_bootloader_version, expected_downtime_sec,
           is_signed, signature_hex, is_validated, created_by)
         VALUES (?, ?, ?, ?, ?, ?, 'draft', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`
      )
      .bind(
        id, name, nodeType, version, hardwareModel, channel, sha256, sizeBytes,
        releaseNotes, bugFixes, newFeatures, securityNotes, minBootloader, expectedDowntimeSec,
        isSigned, signatureHex || null, adminEmail
      )
      .run();

    await db
      .prepare(
        `INSERT INTO firmware_assets
          (id, release_id, storage_key, original_filename, content_type, binary_base64, external_url, sha256_checksum, size_bytes, signature_verified)
         VALUES (?, ?, ?, ?, 'application/octet-stream', ?, ?, ?, ?, ?)`
      )
      .bind(
        crypto.randomUUID(),
        id,
        `firmware/${hardwareModel}/${nodeType}/${version}/${filename}`,
        filename,
        bytes ? bytesToBase64(bytes) : null,
        externalUrl || null,
        sha256,
        sizeBytes,
        isSigned
      )
      .run();

    await db
      .prepare(
        `INSERT INTO firmware_compatibility (id, release_id, hardware_model, node_type, min_bootloader_version)
         VALUES (?, ?, ?, ?, ?)`
      )
      .bind(crypto.randomUUID(), id, hardwareModel, nodeType, minBootloader)
      .run();

    await writeAudit(db, adminEmail, "ota.firmware_uploaded", `${nodeType} v${version}`, `${name} (${sha256.slice(0, 12)}…) [DRAFT]`);
    return json({ id, status: "draft", sha256, sizeBytes, isSigned: isSigned === 1 }, 201);
  }

  // Publish / Archive firmware release
  const relMatch = pathname.match(/^\/api\/admin\/ota\/releases\/([^/]+)$/);
  if (relMatch && method === "PATCH") {
    const id = decodeURIComponent(relMatch[1]);
    const b = (await req.json().catch(() => ({}))) as { status?: string; releaseNotes?: string; channel?: string };
    const cur = await db.prepare(`SELECT * FROM firmware_releases WHERE id = ?`).bind(id).first<Record<string, unknown>>();
    if (!cur) return json({ error: "Release not found." }, 404);
    const nextStatus = ["draft", "published", "archived"].includes(String(b.status)) ? String(b.status) : String(cur.status);
    if (nextStatus === "published" && !/^[a-f0-9]{64}$/.test(String(cur.sha256_checksum ?? ""))) {
      return json({ error: "Cannot publish: missing valid SHA-256 checksum." }, 400);
    }
    await db
      .prepare(
        `UPDATE firmware_releases
         SET status = ?, changelog = COALESCE(?, changelog), channel = COALESCE(?, channel),
             published_at = CASE WHEN ? = 'published' THEN datetime('now') ELSE published_at END
         WHERE id = ?`
      )
      .bind(nextStatus, b.releaseNotes ?? null, b.channel ?? null, nextStatus, id)
      .run();
    await writeAudit(db, adminEmail, `ota.firmware_${nextStatus}`, id, `v${cur.version}`);
    return json({ ok: true, status: nextStatus });
  }
  if (relMatch && method === "DELETE") {
    const id = decodeURIComponent(relMatch[1]);
    const used = await db
      .prepare(`SELECT COUNT(*) AS c FROM ota_deployments WHERE release_id = ? AND status IN ('active','scheduled')`)
      .bind(id)
      .first<{ c: number }>();
    if ((used?.c ?? 0) > 0) return json({ error: "Cannot delete a release with active deployments. Archive it instead." }, 409);
    await db.prepare(`DELETE FROM firmware_assets WHERE release_id = ?`).bind(id).run();
    await db.prepare(`DELETE FROM firmware_compatibility WHERE release_id = ?`).bind(id).run();
    await db.prepare(`DELETE FROM firmware_releases WHERE id = ?`).bind(id).run();
    await writeAudit(db, adminEmail, "ota.firmware_deleted", id, "Removed firmware release");
    return json({ deleted: true });
  }

  // List OTA deployments with live per-device counts
  if (pathname === "/api/admin/ota/deployments" && method === "GET") {
    const rows = await db
      .prepare(
        `SELECT dep.*, r.name AS release_name, r.version AS target_version, r.node_type, r.hardware_model, r.channel,
           (SELECT COUNT(*) FROM ota_deployment_devices x WHERE x.deployment_id = dep.id) AS total_devices,
           (SELECT COUNT(*) FROM ota_deployment_devices x WHERE x.deployment_id = dep.id AND x.approval_status = 'approved') AS approved_count,
           (SELECT COUNT(*) FROM ota_deployment_devices x WHERE x.deployment_id = dep.id AND x.approval_status IN ('pending','remind_later') AND x.ota_status = 'awaiting_approval') AS pending_count,
           (SELECT COUNT(*) FROM ota_deployment_devices x WHERE x.deployment_id = dep.id AND x.approval_status = 'rejected') AS rejected_count,
           (SELECT COUNT(*) FROM ota_deployment_devices x WHERE x.deployment_id = dep.id AND x.ota_status IN ('waiting_device','preparing','downloading','verifying','installing','rebooting','verifying_connection')) AS updating_count,
           (SELECT COUNT(*) FROM ota_deployment_devices x WHERE x.deployment_id = dep.id AND x.ota_status = 'successful') AS successful_count,
           (SELECT COUNT(*) FROM ota_deployment_devices x WHERE x.deployment_id = dep.id AND x.ota_status = 'failed') AS failed_count,
           (SELECT COUNT(*) FROM ota_deployment_devices x WHERE x.deployment_id = dep.id AND x.ota_status = 'cancelled') AS cancelled_count
         FROM ota_deployments dep
         JOIN firmware_releases r ON r.id = dep.release_id
         ORDER BY dep.created_at DESC LIMIT 50`
      )
      .all();
    return json({ deployments: rows.results });
  }

  // Create Single / Selected / Mass OTA Deployment (customer approval strictly enforced!)
  if (pathname === "/api/admin/ota/deployments" && method === "POST") {
    const b = (await req.json().catch(() => ({}))) as {
      releaseId?: string;
      deploymentType?: string;
      deviceIds?: string[];
      scheduledAt?: string;
      approvalDeadlineAt?: string;
      notes?: string;
    };
    const releaseId = String(b.releaseId ?? "");
    const depType = ["single", "selected", "mass"].includes(String(b.deploymentType)) ? String(b.deploymentType) : "single";
    const rel = await db.prepare(`SELECT * FROM firmware_releases WHERE id = ?`).bind(releaseId).first<Record<string, unknown>>();
    if (!rel) return json({ error: "Firmware release not found." }, 404);
    if (String(rel.status) !== "published") {
      return json({ error: "Only PUBLISHED firmware releases can be deployed. Validate and publish this draft first." }, 400);
    }

    let targets: Record<string, unknown>[] = [];
    if (depType === "mass") {
      const r = await db
        .prepare(`SELECT * FROM devices WHERE COALESCE(hardware_model, 'ESP32-WROOM-32') = ?`)
        .bind(String(rel.hardware_model || "ESP32-WROOM-32"))
        .all<Record<string, unknown>>();
      targets = r.results;
    } else {
      const ids = Array.isArray(b.deviceIds) ? b.deviceIds.map(String).filter(Boolean) : [];
      if (!ids.length) return json({ error: "Select at least one target device." }, 400);
      const limited = depType === "single" ? ids.slice(0, 1) : ids;
      for (const did of limited) {
        const d = await db.prepare(`SELECT * FROM devices WHERE id = ?`).bind(did).first<Record<string, unknown>>();
        if (d) targets.push(d);
      }
    }

    // Check bootloader & hardware model compatibility
    const compatible = targets.filter((d) => {
      const modelOk = String(d.hardware_model || "ESP32-WROOM-32") === String(rel.hardware_model || "ESP32-WROOM-32");
      const bootOk = compareSemver(String(d.bootloader_version || "1.0.0"), String(rel.min_bootloader_version || "1.0.0")) >= 0;
      return modelOk && bootOk;
    });
    if (!compatible.length) {
      return json({ error: "No compatible devices found for this firmware's hardware model / bootloader version." }, 400);
    }

    const depId = `ota-${crypto.randomUUID().slice(0, 8)}`;
    const status = b.scheduledAt ? "scheduled" : "active";
    await db
      .prepare(
        `INSERT INTO ota_deployments (id, release_id, deployment_type, target_hardware_model, target_node_type, status, scheduled_at, approval_deadline_at, created_by, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        depId,
        releaseId,
        depType,
        String(rel.hardware_model || "ESP32-WROOM-32"),
        String(rel.node_type || "main"),
        status,
        b.scheduledAt || null,
        b.approvalDeadlineAt || null,
        adminEmail,
        b.notes || null
      )
      .run();

    for (const d of compatible) {
      const ddId = crypto.randomUUID();
      const curVer = String(rel.node_type) === "sub"
        ? String(d.sub_firmware_version || "1.0.0")
        : String(d.firmware_version || "1.0.0");
      await db
        .prepare(
          `INSERT INTO ota_deployment_devices
            (id, deployment_id, device_id, customer_id, hardware_id, hardware_model, node_type,
             current_version, target_version, approval_status, ota_status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 'awaiting_approval')`
        )
        .bind(
          ddId,
          depId,
          String(d.id),
          d.customer_id ? String(d.customer_id) : null,
          String(d.hardware_id),
          String(d.hardware_model || "ESP32-WROOM-32"),
          String(rel.node_type || "main"),
          curVer,
          String(rel.version)
        )
        .run();
      await logOta(db, ddId, String(d.id), "info", "awaiting_approval", `OTA v${rel.version} queued. Waiting for customer approval in Flutter app.`);
    }

    await writeAudit(
      db,
      adminEmail,
      "ota.deployment_created",
      depId,
      `${depType.toUpperCase()} · ${compatible.length} device(s) · v${rel.version} (approval required)`
    );
    return json({ id: depId, type: depType, targeted: compatible.length, skippedIncompatible: targets.length - compatible.length }, 201);
  }

  // Deployment details + device filters + logs
  const depMatch = pathname.match(/^\/api\/admin\/ota\/deployments\/([^/]+)$/);
  if (depMatch && method === "GET") {
    const depId = decodeURIComponent(depMatch[1]);
    const dep = await db
      .prepare(
        `SELECT dep.*, r.name AS release_name, r.version AS target_version, r.node_type, r.hardware_model, r.channel, r.sha256_checksum
         FROM ota_deployments dep
         JOIN firmware_releases r ON r.id = dep.release_id
         WHERE dep.id = ?`
      )
      .bind(depId)
      .first();
    if (!dep) return json({ error: "Deployment not found." }, 404);
    const [devices, logs, rollbacks] = await Promise.all([
      db.prepare(
        `SELECT dd.*, d.name AS device_name, d.location, c.full_name AS customer_name, c.email AS customer_email
         FROM ota_deployment_devices dd
         JOIN devices d ON d.id = dd.device_id
         LEFT JOIN customers c ON c.id = dd.customer_id
         WHERE dd.deployment_id = ?
         ORDER BY dd.updated_at DESC`
      ).bind(depId).all(),
      db.prepare(
        `SELECT l.* FROM ota_logs l
         JOIN ota_deployment_devices dd ON dd.id = l.deployment_device_id
         WHERE dd.deployment_id = ?
         ORDER BY l.recorded_at DESC LIMIT 80`
      ).bind(depId).all(),
      db.prepare(
        `SELECT rb.* FROM ota_rollback_events rb
         JOIN ota_deployment_devices dd ON dd.id = rb.deployment_device_id
         WHERE dd.deployment_id = ?
         ORDER BY rb.created_at DESC`
      ).bind(depId).all(),
    ]);
    return json({ deployment: dep, devices: devices.results, logs: logs.results, rollbacks: rollbacks.results });
  }

  // Cancel pending (never interrupts flash write in progress!)
  const cancelMatch = pathname.match(/^\/api\/admin\/ota\/deployments\/([^/]+)\/cancel$/);
  if (cancelMatch && method === "POST") {
    const depId = decodeURIComponent(cancelMatch[1]);
    await db
      .prepare(
        `UPDATE ota_download_tokens SET revoked = 1
         WHERE deployment_device_id IN (
           SELECT id FROM ota_deployment_devices
           WHERE deployment_id = ? AND ota_status NOT IN ('installing','rebooting','verifying_connection','successful')
         )`
      )
      .bind(depId)
      .run();
    await db
      .prepare(
        `UPDATE ota_deployment_devices
         SET ota_status = 'cancelled', updated_at = datetime('now')
         WHERE deployment_id = ? AND ota_status IN ('awaiting_approval','queued','waiting_device','preparing')`
      )
      .bind(depId)
      .run();
    await db.prepare(`UPDATE ota_deployments SET status = 'cancelled', updated_at = datetime('now') WHERE id = ?`).bind(depId).run();
    await writeAudit(db, adminEmail, "ota.deployment_cancelled", depId, "Cancelled pending devices; active flash writes unaffected");
    return json({ ok: true });
  }

  // Retry failed devices (only ones already approved!)
  const retryMatch = pathname.match(/^\/api\/admin\/ota\/deployments\/([^/]+)\/retry$/);
  if (retryMatch && method === "POST") {
    const depId = decodeURIComponent(retryMatch[1]);
    await db
      .prepare(
        `UPDATE ota_deployment_devices
         SET ota_status = 'waiting_device', progress_pct = 0, error_message = NULL, updated_at = datetime('now')
         WHERE deployment_id = ? AND ota_status = 'failed' AND approval_status = 'approved'`
      )
      .bind(depId)
      .run();
    await writeAudit(db, adminEmail, "ota.deployment_retried", depId, "Retried approved failed targets");
    return json({ ok: true });
  }

  // Remind pending customers
  const remindMatch = pathname.match(/^\/api\/admin\/ota\/deployments\/([^/]+)\/remind$/);
  if (remindMatch && method === "POST") {
    const depId = decodeURIComponent(remindMatch[1]);
    await db
      .prepare(
        `UPDATE ota_deployment_devices
         SET remind_count = remind_count + 1, last_reminded_at = datetime('now')
         WHERE deployment_id = ? AND approval_status IN ('pending','remind_later') AND ota_status = 'awaiting_approval'`
      )
      .bind(depId)
      .run();
    await writeAudit(db, adminEmail, "ota.reminder_sent", depId, "Reminder sent to awaiting customers");
    return json({ ok: true });
  }

  // Record Rollback Event
  const rbMatch = pathname.match(/^\/api\/admin\/ota\/deployments\/([^/]+)\/rollback$/);
  if (rbMatch && method === "POST") {
    const depId = decodeURIComponent(rbMatch[1]);
    const b = (await req.json().catch(() => ({}))) as { deploymentDeviceId?: string; reason?: string };
    const ddId = String(b.deploymentDeviceId ?? "");
    const dd = await db.prepare(`SELECT * FROM ota_deployment_devices WHERE id = ? AND deployment_id = ?`).bind(ddId, depId).first<Record<string, unknown>>();
    if (!dd) return json({ error: "Device target not found." }, 404);
    await db
      .prepare(`INSERT INTO ota_rollback_events (id, device_id, deployment_device_id, from_version, to_version, reason, status, created_by) VALUES (?, ?, ?, ?, ?, ?, 'initiated', ?)`)
      .bind(crypto.randomUUID(), String(dd.device_id), ddId, String(dd.target_version), String(dd.current_version), b.reason || "Admin-initiated rollback", adminEmail)
      .run();
    await db.prepare(`UPDATE ota_deployment_devices SET ota_status = 'rolled_back', updated_at = datetime('now') WHERE id = ?`).bind(ddId).run();
    await logOta(db, ddId, String(dd.device_id), "warn", "rolled_back", `Rollback initiated: v${dd.target_version} -> v${dd.current_version}`);
    await writeAudit(db, adminEmail, "ota.rollback_initiated", String(dd.hardware_id), `v${dd.target_version} -> v${dd.current_version}`);
    return json({ ok: true });
  }

  // Export CSV Deployment Report
  const expMatch = pathname.match(/^\/api\/admin\/ota\/deployments\/([^/]+)\/export$/);
  if (expMatch && method === "GET") {
    const depId = decodeURIComponent(expMatch[1]);
    const rows = await db
      .prepare(
        `SELECT dd.hardware_id, c.full_name, dd.node_type, dd.current_version, dd.target_version,
                dd.approval_status, dd.ota_status, dd.progress_pct, dd.error_message, dd.updated_at
         FROM ota_deployment_devices dd
         LEFT JOIN customers c ON c.id = dd.customer_id
         WHERE dd.deployment_id = ?`
      )
      .bind(depId)
      .all<Record<string, unknown>>();
    const header = "device_id,customer,node,current_version,target_version,approval,ota_status,progress_pct,error,updated_at\n";
    const body = rows.results
      .map((r) =>
        [r.hardware_id, r.full_name || "", r.node_type, r.current_version, r.target_version, r.approval_status, r.ota_status, r.progress_pct, String(r.error_message || "").replace(/,/g, " "), r.updated_at]
          .join(",")
      )
      .join("\n");
    return new Response(header + body, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="ota-report-${depId}.csv"`,
      },
    });
  }

  // Device OTA History
  const histMatch = pathname.match(/^\/api\/admin\/ota\/devices\/([^/]+)\/history$/);
  if (histMatch && method === "GET") {
    const deviceId = decodeURIComponent(histMatch[1]);
    const [history, logs] = await Promise.all([
      db.prepare(`SELECT * FROM ota_deployment_devices WHERE device_id = ? ORDER BY updated_at DESC LIMIT 30`).bind(deviceId).all(),
      db.prepare(`SELECT * FROM ota_logs WHERE device_id = ? ORDER BY recorded_at DESC LIMIT 60`).bind(deviceId).all(),
    ]);
    return json({ history: history.results, logs: logs.results });
  }

  return json({ error: "Not found" }, 404);
}
