import {
  buildOtpAuthUri,
  generateBase32Secret,
  hashPassword,
  randomHex,
  sha256Hex,
  timingSafeEqual,
  verifyPassword,
  verifyTotp,
} from "./totp";

interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  run(): Promise<{ success: boolean }>;
}

interface D1Database {
  prepare(query: string): D1PreparedStatement;
}

interface Fetcher {
  fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response>;
}

export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  INGEST_API_KEY?: string;
}

const SESSION_COOKIE = "aqc_admin_session";
const SESSION_TTL_SEC = 7 * 24 * 60 * 60;
const DEVICE_ONLINE_TIMEOUT_SEC = 60; // Server watchdog offline threshold
let schemaReady = false;

function computeWatchdogStatus(row: Record<string, unknown>) {
  const rawLastSeen = String(row.last_seen_at ?? "");
  const parsedMs = rawLastSeen ? Date.parse(rawLastSeen.replace(" ", "T") + (rawLastSeen.endsWith("Z") ? "" : "Z")) : NaN;
  const secondsSinceSeen = Number.isFinite(parsedMs)
    ? Math.max(0, Math.floor((Date.now() - parsedMs) / 1000))
    : 999999;
  const online = secondsSinceSeen <= DEVICE_ONLINE_TIMEOUT_SEC && row.mqtt_connected === 1;
  const subOnline = online && row.sub_online === 1;
  const healthStatus = !online
    ? "offline"
    : row.estop_latched === 1
    ? "critical"
    : !subOnline
    ? "warning"
    : String(row.health_status ?? "normal");
  return {
    ...row,
    online,
    main_online: online ? 1 : 0,
    sub_online: subOnline ? 1 : 0,
    mqtt_connected: online ? 1 : 0,
    health_status: healthStatus,
    seconds_since_seen: secondsSinceSeen,
    watchdog_timeout_sec: DEVICE_ONLINE_TIMEOUT_SEC,
  };
}

async function runWatchdogSweep(db: D1Database): Promise<void> {
  // Automatically flip stale devices to offline inside D1
  await db
    .prepare(
      `UPDATE devices
       SET main_online = 0, mqtt_connected = 0, health_status = 'offline'
       WHERE main_online = 1
         AND (strftime('%s', 'now') - strftime('%s', last_seen_at)) > ?`
    )
    .bind(DEVICE_ONLINE_TIMEOUT_SEC)
    .run();
}

async function ensureSchema(db: D1Database): Promise<void> {
  if (schemaReady) return;
  const statements = [
    `CREATE TABLE IF NOT EXISTS admin_users (id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, full_name TEXT NOT NULL, password_hash TEXT NOT NULL, totp_secret TEXT NOT NULL, totp_enabled INTEGER NOT NULL DEFAULT 1, role TEXT NOT NULL DEFAULT 'admin', created_at TEXT NOT NULL DEFAULT (datetime('now')))`,
    `CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, admin_id TEXT NOT NULL, expires_at INTEGER NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')), FOREIGN KEY (admin_id) REFERENCES admin_users(id) ON DELETE CASCADE)`,
    `CREATE TABLE IF NOT EXISTS customers (id TEXT PRIMARY KEY, full_name TEXT NOT NULL, email TEXT UNIQUE, mobile_number TEXT, password_hash TEXT, status TEXT NOT NULL DEFAULT 'active', created_at TEXT NOT NULL DEFAULT (datetime('now')))`,
    `CREATE TABLE IF NOT EXISTS customer_sessions (token_hash TEXT PRIMARY KEY, customer_id TEXT NOT NULL, expires_at INTEGER NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')), FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE)`,
    `CREATE TABLE IF NOT EXISTS devices (id TEXT PRIMARY KEY, hardware_id TEXT NOT NULL UNIQUE, customer_id TEXT, name TEXT NOT NULL, property_name TEXT DEFAULT 'Primary Property', tank_name TEXT DEFAULT 'Overhead Tank', capacity_liters REAL DEFAULT 2000, mac_address TEXT, firmware_version TEXT DEFAULT '2.4.1', main_online INTEGER NOT NULL DEFAULT 1, sub_online INTEGER NOT NULL DEFAULT 1, mqtt_connected INTEGER NOT NULL DEFAULT 1, wifi_rssi_dbm INTEGER DEFAULT -58, espnow_rssi_dbm INTEGER DEFAULT -52, water_level_pct REAL DEFAULT 0, water_volume_l REAL DEFAULT 0, tds_ppm REAL DEFAULT 0, pump_state TEXT NOT NULL DEFAULT 'stopped', pump_mode TEXT NOT NULL DEFAULT 'auto', estop_latched INTEGER NOT NULL DEFAULT 0, health_status TEXT NOT NULL DEFAULT 'normal', last_seen_at TEXT NOT NULL DEFAULT (datetime('now')), created_at TEXT NOT NULL DEFAULT (datetime('now')), FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL)`,
    `CREATE TABLE IF NOT EXISTS telemetry (id INTEGER PRIMARY KEY AUTOINCREMENT, device_id TEXT NOT NULL, water_level_pct REAL, water_volume_l REAL, tds_ppm REAL, consumption_l REAL DEFAULT 0, pump_running INTEGER NOT NULL DEFAULT 0, wifi_rssi_dbm INTEGER, recorded_at TEXT NOT NULL DEFAULT (datetime('now')), FOREIGN KEY (device_id) REFERENCES devices(id) ON DELETE CASCADE)`,
    `CREATE TABLE IF NOT EXISTS alerts (id TEXT PRIMARY KEY, device_id TEXT, severity TEXT NOT NULL DEFAULT 'warning', title TEXT NOT NULL, message TEXT NOT NULL, resolved_at TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now')))`,
    `CREATE TABLE IF NOT EXISTS firmware_releases (id TEXT PRIMARY KEY, node_type TEXT NOT NULL, version TEXT NOT NULL, channel TEXT NOT NULL DEFAULT 'stable', sha256_checksum TEXT NOT NULL, changelog TEXT, is_mandatory INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT (datetime('now')))`,
    `CREATE TABLE IF NOT EXISTS audit_logs (id TEXT PRIMARY KEY, actor_email TEXT, action TEXT NOT NULL, target TEXT, details TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now')))`,
  ];
  for (const sql of statements) {
    await db.prepare(sql).run();
  }
  // Safe additive migration for existing D1 tables created before mobile auth
  await db.prepare(`ALTER TABLE customers ADD COLUMN password_hash TEXT`).run().catch(() => undefined);
  schemaReady = true;
}

function json(data: unknown, status = 200, headers?: Record<string, string>): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "no-store",
      ...headers,
    },
  });
}

function redirect(location: string): Response {
  return new Response(null, { status: 302, headers: { Location: location, "Cache-Control": "no-store" } });
}

function parseCookies(req: Request): Record<string, string> {
  const raw = req.headers.get("cookie") ?? "";
  const map: Record<string, string> = {};
  for (const part of raw.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) map[k] = decodeURIComponent(v);
  }
  return map;
}

function setSessionCookie(token: string, maxAgeSec = SESSION_TTL_SEC): string {
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAgeSec}`;
}

function clearSessionCookie(): string {
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
}

async function getAdminSession(req: Request, env: Env): Promise<{
  id: string;
  email: string;
  full_name: string;
  role: string;
} | null> {
  const cookies = parseCookies(req);
  const token = cookies[SESSION_COOKIE];
  if (!token) return null;
  const tokenHash = await sha256Hex(token);
  const now = Math.floor(Date.now() / 1000);
  const row = await env.DB.prepare(
    `SELECT a.id, a.email, a.full_name, a.role, s.expires_at
     FROM sessions s
     JOIN admin_users a ON a.id = s.admin_id
     WHERE s.token_hash = ?`
  )
    .bind(tokenHash)
    .first<{ id: string; email: string; full_name: string; role: string; expires_at: number }>();

  if (!row || row.expires_at < now) return null;
  return { id: row.id, email: row.email, full_name: row.full_name, role: row.role };
}

async function createSession(adminId: string, env: Env): Promise<string> {
  const token = randomHex(32);
  const tokenHash = await sha256Hex(token);
  const expiresAt = Math.floor(Date.now() / 1000) + SESSION_TTL_SEC;
  await env.DB.prepare(
    `INSERT INTO sessions (token_hash, admin_id, expires_at) VALUES (?, ?, ?)`
  )
    .bind(tokenHash, adminId, expiresAt)
    .run();
  return token;
}

async function writeAudit(
  env: Env,
  actorEmail: string | null,
  action: string,
  target: string,
  details = ""
) {
  await env.DB.prepare(
    `INSERT INTO audit_logs (id, actor_email, action, target, details) VALUES (?, ?, ?, ?, ?)`
  )
    .bind(crypto.randomUUID(), actorEmail, action, target, details)
    .run();
}

async function serveAsset(env: Env, req: Request, assetPath: string): Promise<Response> {
  const url = new URL(req.url);
  url.pathname = assetPath;
  const res = await env.ASSETS.fetch(new Request(url.toString(), { method: "GET" }));
  const headers = new Headers(res.headers);
  headers.set("X-Frame-Options", "DENY");
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set("Cache-Control", assetPath.endsWith(".js") ? "public, max-age=3600" : "no-store");
  return new Response(res.body, { status: res.status, headers });
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    const { pathname } = url;
    const method = req.method.toUpperCase();

    try {
      await ensureSchema(env.DB);

      // Allow static JS helper (local QR encoder)
      if (pathname === "/qr.js" && method === "GET") {
        return serveAsset(env, req, "/qr.js");
      }

      // Block direct access to internal HTML filenames (enforce /admin gate!)
      if (pathname === "/admin.html" || pathname === "/login.html" || pathname === "/landing.html") {
        return redirect("/admin");
      }

      // Public landing page — NEVER exposes the admin panel at /
      if (pathname === "/" && method === "GET") {
        return serveAsset(env, req, "/landing.html");
      }

      // Health endpoint connected to real Cloudflare D1
      if (pathname === "/api/health" && method === "GET") {
        await env.DB.prepare("SELECT 1 AS ok").first();
        return json({
          status: "ok",
          service: "aquacontrol-cloudflare-worker",
          database: "d1-connected",
          timestamp: new Date().toISOString(),
        });
      }

      // ─────────────────────────────────────────────────────────────────────
      // Mobile App Customer Authentication (Real Cloudflare D1 — No OTP)
      // ─────────────────────────────────────────────────────────────────────
      if (pathname === "/api/auth/login" && method === "POST") {
        const body = (await req.json().catch(() => ({}))) as {
          mode?: "login" | "register";
          email?: string;
          password?: string;
          fullName?: string;
        };
        const mode = body.mode === "register" ? "register" : "login";
        const email = (body.email ?? "").trim().toLowerCase();
        const password = body.password ?? "";
        const fullName = (body.fullName ?? email.split("@")[0] ?? "User").trim();

        if (!email.includes("@") || password.length < 8) {
          return json({ error: "Enter a valid email and a password of at least 8 characters." }, 400);
        }

        if (mode === "register") {
          const existing = await env.DB.prepare("SELECT id FROM customers WHERE email = ?")
            .bind(email)
            .first<{ id: string }>();
          if (existing) {
            return json({ error: "An account with this email already exists." }, 409);
          }
          const id = crypto.randomUUID();
          const pwHash = await hashPassword(password);
          await env.DB.prepare(
            `INSERT INTO customers (id, full_name, email, password_hash, status) VALUES (?, ?, ?, ?, 'active')`
          )
            .bind(id, fullName, email, pwHash)
            .run();

          const token = randomHex(32);
          const tokenHash = await sha256Hex(token);
          const exp = Math.floor(Date.now() / 1000) + 30 * 24 * 60 * 60;
          await env.DB.prepare(
            `INSERT INTO customer_sessions (token_hash, customer_id, expires_at) VALUES (?, ?, ?)`
          )
            .bind(tokenHash, id, exp)
            .run();

          await writeAudit(env, email, "mobile.register", id, fullName);
          return json(
            { token, user: { id, email, full_name: fullName, role: "user" }, expiresAt: new Date(exp * 1000).toISOString() },
            201
          );
        }

        const user = await env.DB.prepare(
          `SELECT id, full_name, email, password_hash, status FROM customers WHERE email = ?`
        )
          .bind(email)
          .first<{ id: string; full_name: string; email: string; password_hash: string | null; status: string }>();

        if (!user || !user.password_hash || !(await verifyPassword(password, user.password_hash))) {
          return json({ error: "Invalid email or password." }, 401);
        }
        if (user.status !== "active") {
          return json({ error: "Account is suspended or deactivated." }, 403);
        }

        const token = randomHex(32);
        const tokenHash = await sha256Hex(token);
        const exp = Math.floor(Date.now() / 1000) + 30 * 24 * 60 * 60;
        await env.DB.prepare(
          `INSERT INTO customer_sessions (token_hash, customer_id, expires_at) VALUES (?, ?, ?)`
        )
          .bind(tokenHash, user.id, exp)
          .run();

        await writeAudit(env, email, "mobile.login", user.id, "Email login");
        return json({
          token,
          user: { id: user.id, email: user.email, full_name: user.full_name, role: "user" },
          expiresAt: new Date(exp * 1000).toISOString(),
        });
      }

      if (pathname === "/api/devices" && method === "GET") {
        const authHdr = req.headers.get("authorization") ?? "";
        const bearer = authHdr.startsWith("Bearer ") ? authHdr.slice(7).trim() : "";
        if (!bearer) return json({ error: "Unauthorized" }, 401);
        const th = await sha256Hex(bearer);
        const sess = await env.DB.prepare(
          `SELECT customer_id, expires_at FROM customer_sessions WHERE token_hash = ?`
        )
          .bind(th)
          .first<{ customer_id: string; expires_at: number }>();
        if (!sess || sess.expires_at < Math.floor(Date.now() / 1000)) {
          return json({ error: "Unauthorized" }, 401);
        }
        const rows = await env.DB.prepare(
          `SELECT * FROM devices WHERE customer_id = ? ORDER BY created_at DESC`
        )
          .bind(sess.customer_id)
          .all<Record<string, unknown>>();
        return json({ devices: rows.results.map(computeWatchdogStatus) });
      }

      // Customer device provisioning (registers claimed device as OFFLINE until real heartbeat arrives)
      if (pathname === "/api/devices/provision" && method === "POST") {
        const authHdr = req.headers.get("authorization") ?? "";
        const bearer = authHdr.startsWith("Bearer ") ? authHdr.slice(7).trim() : "";
        if (!bearer) return json({ error: "Unauthorized" }, 401);
        const th = await sha256Hex(bearer);
        const sess = await env.DB.prepare(
          `SELECT customer_id, expires_at FROM customer_sessions WHERE token_hash = ?`
        )
          .bind(th)
          .first<{ customer_id: string; expires_at: number }>();
        if (!sess || sess.expires_at < Math.floor(Date.now() / 1000)) {
          return json({ error: "Unauthorized" }, 401);
        }
        const b = (await req.json().catch(() => ({}))) as {
          hardwareId?: string;
          macAddress?: string;
          popCode?: string;
          name?: string;
        };
        const hwId = String(b.hardwareId ?? "").trim();
        if (!hwId) return json({ error: "hardwareId is required" }, 400);

        const existing = await env.DB.prepare("SELECT id FROM devices WHERE hardware_id = ?")
          .bind(hwId)
          .first<{ id: string }>();

        let deviceId = existing?.id;
        if (deviceId) {
          await env.DB.prepare(
            `UPDATE devices SET customer_id = ?, name = COALESCE(?, name), mac_address = COALESCE(?, mac_address),
               main_online = 0, sub_online = 0, mqtt_connected = 0, health_status = 'offline'
             WHERE id = ?`
          )
            .bind(sess.customer_id, b.name || null, b.macAddress || null, deviceId)
            .run();
        } else {
          deviceId = crypto.randomUUID();
          await env.DB.prepare(
            `INSERT INTO devices (id, hardware_id, customer_id, name, mac_address, main_online, sub_online, mqtt_connected, health_status, last_seen_at)
             VALUES (?, ?, ?, ?, ?, 0, 0, 0, 'offline', datetime('now', '-10 minutes'))`
          )
            .bind(deviceId, hwId, sess.customer_id, b.name || hwId, b.macAddress || null)
            .run();
        }

        const mqttUser = `dev_${hwId.toLowerCase().replace(/[^a-z0-9]/g, "_")}`;
        const mqttPass = randomHex(18);
        const hmacKey = randomHex(24);
        await writeAudit(env, sess.customer_id, "device.provisioned", hwId, "Awaiting hardware MQTT heartbeat");
        return json({
          deviceId,
          hardwareId: hwId,
          mqtt: { host: "mqtt.aquacontrol.local", port: 8883, username: mqttUser, password: mqttPass },
          hmacKey,
          watchdogTimeoutSec: DEVICE_ONLINE_TIMEOUT_SEC,
        });
      }

      // Server Watchdog Connection Verification endpoint (polled by Setup Wizard & App)
      const statusMatch = pathname.match(/^\/api\/devices\/([^/]+)\/status$/);
      if (statusMatch && method === "GET") {
        const authHdr = req.headers.get("authorization") ?? "";
        const bearer = authHdr.startsWith("Bearer ") ? authHdr.slice(7).trim() : "";
        let authorized = false;
        let customerId: string | null = null;
        if (bearer) {
          const th = await sha256Hex(bearer);
          const sess = await env.DB.prepare(
            `SELECT customer_id, expires_at FROM customer_sessions WHERE token_hash = ?`
          )
            .bind(th)
            .first<{ customer_id: string; expires_at: number }>();
          if (sess && sess.expires_at >= Math.floor(Date.now() / 1000)) {
            authorized = true;
            customerId = sess.customer_id;
          }
        }
        if (!authorized) {
          const adminSess = await getAdminSession(req, env);
          if (adminSess) authorized = true;
        }
        if (!authorized) return json({ error: "Unauthorized" }, 401);

        await runWatchdogSweep(env.DB);
        const idOrHw = decodeURIComponent(statusMatch[1]);
        const dev = await env.DB.prepare(
          customerId
            ? `SELECT * FROM devices WHERE (id = ? OR hardware_id = ?) AND customer_id = ?`
            : `SELECT * FROM devices WHERE id = ? OR hardware_id = ?`
        )
          .bind(...(customerId ? [idOrHw, idOrHw, customerId] : [idOrHw, idOrHw]))
          .first<Record<string, unknown>>();

        if (!dev) return json({ error: "Device not found" }, 404);
        const evaluated = computeWatchdogStatus(dev);
        return json({
          deviceId: evaluated.id,
          hardwareId: evaluated.hardware_id,
          online: evaluated.online,
          main_online: evaluated.main_online === 1,
          sub_online: evaluated.sub_online === 1,
          mqtt_connected: evaluated.mqtt_connected === 1,
          health_status: evaluated.health_status,
          last_seen_at: evaluated.last_seen_at,
          seconds_since_seen: evaluated.seconds_since_seen,
          watchdog_timeout_sec: DEVICE_ONLINE_TIMEOUT_SEC,
        });
      }

      if (pathname === "/api/tanks" && method === "POST") {
        const authHdr = req.headers.get("authorization") ?? "";
        const bearer = authHdr.startsWith("Bearer ") ? authHdr.slice(7).trim() : "";
        if (!bearer) return json({ error: "Unauthorized" }, 401);
        const th = await sha256Hex(bearer);
        const sess = await env.DB.prepare(
          `SELECT customer_id, expires_at FROM customer_sessions WHERE token_hash = ?`
        )
          .bind(th)
          .first<{ customer_id: string; expires_at: number }>();
        if (!sess || sess.expires_at < Math.floor(Date.now() / 1000)) {
          return json({ error: "Unauthorized" }, 401);
        }
        const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
        const hwId = String(b.hardwareId || `AQC-${crypto.randomUUID().slice(0, 6).toUpperCase()}`);
        const id = crypto.randomUUID();
        await env.DB.prepare(
          `INSERT INTO devices (id, hardware_id, customer_id, name, tank_name, capacity_liters, health_status)
           VALUES (?, ?, ?, ?, ?, ?, 'normal')`
        )
          .bind(
            id,
            hwId,
            sess.customer_id,
            String(b.name || "Water Tank Controller"),
            String(b.name || "Overhead Tank"),
            Number(b.capacityLiters ?? 2000)
          )
          .run();
        return json({ tank: { id, hardware_id: hwId, name: b.name } }, 201);
      }

      if (pathname === "/api/properties" && (method === "GET" || method === "POST")) {
        const authHdr = req.headers.get("authorization") ?? "";
        const bearer = authHdr.startsWith("Bearer ") ? authHdr.slice(7).trim() : "";
        if (!bearer) return json({ error: "Unauthorized" }, 401);
        if (method === "GET") return json({ properties: [{ id: "default", name: "Primary Property" }] });
        return json({ property: { id: "default", name: "Primary Property" } }, 201);
      }

      if (pathname === "/api/app-version" && method === "GET") {
        return json({
          platform: url.searchParams.get("platform") === "ios" ? "ios" : "android",
          currentVersion: url.searchParams.get("currentVersion") ?? "1.4.0",
          latestVersion: "1.4.0",
          minSupportedVersion: "1.2.0",
          updateAvailable: false,
          mandatoryUpdate: false,
          changelog: "Latest release.",
          storeUrl: "https://play.google.com/store",
        });
      }

      // ─────────────────────────────────────────────────────────────────────
      // Admin Authentication + Google Authenticator (TOTP 2FA)
      // ─────────────────────────────────────────────────────────────────────
      if (pathname === "/api/admin/auth/status" && method === "GET") {
        const countRow = await env.DB.prepare("SELECT COUNT(*) AS cnt FROM admin_users").first<{ cnt: number }>();
        const needsSetup = (countRow?.cnt ?? 0) === 0;
        const session = await getAdminSession(req, env);
        return json({ needsSetup, authenticated: Boolean(session), user: session });
      }

      if (pathname === "/api/admin/auth/setup/begin" && method === "POST") {
        const countRow = await env.DB.prepare("SELECT COUNT(*) AS cnt FROM admin_users").first<{ cnt: number }>();
        if ((countRow?.cnt ?? 0) > 0) {
          return json({ error: "Admin account is already configured. Please sign in." }, 403);
        }
        const body = (await req.json().catch(() => ({}))) as { email?: string };
        const email = (body.email ?? "admin@aquacontrol.app").trim().toLowerCase();
        const secret = generateBase32Secret(20);
        const otpauthUri = buildOtpAuthUri(email, secret, "AquaControl Admin");
        return json({ email, secret, otpauthUri });
      }

      if (pathname === "/api/admin/auth/setup/complete" && method === "POST") {
        const countRow = await env.DB.prepare("SELECT COUNT(*) AS cnt FROM admin_users").first<{ cnt: number }>();
        if ((countRow?.cnt ?? 0) > 0) {
          return json({ error: "Initial setup is locked." }, 403);
        }
        const body = (await req.json().catch(() => ({}))) as {
          fullName?: string;
          email?: string;
          password?: string;
          totpSecret?: string;
          totpCode?: string;
        };
        const email = (body.email ?? "").trim().toLowerCase();
        const fullName = (body.fullName ?? "AquaControl Admin").trim();
        const password = body.password ?? "";
        const totpSecret = (body.totpSecret ?? "").trim().toUpperCase();
        const totpCode = (body.totpCode ?? "").trim();

        if (!email.includes("@") || password.length < 8 || totpSecret.length < 16) {
          return json({ error: "Provide a valid email, 8+ char password, and Authenticator secret." }, 400);
        }
        const validTotp = await verifyTotp(totpSecret, totpCode, 1);
        if (!validTotp) {
          return json({ error: "Invalid 6-digit Google Authenticator code. Check your phone clock and retry." }, 401);
        }

        const adminId = crypto.randomUUID();
        const passwordHash = await hashPassword(password);
        await env.DB.prepare(
          `INSERT INTO admin_users (id, email, full_name, password_hash, totp_secret, totp_enabled, role)
           VALUES (?, ?, ?, ?, ?, 1, 'admin')`
        )
          .bind(adminId, email, fullName, passwordHash, totpSecret)
          .run();

        const token = await createSession(adminId, env);
        await writeAudit(env, email, "admin.setup_completed", email, "Google Authenticator 2FA enrolled");
        return json(
          { ok: true, user: { id: adminId, email, full_name: fullName, role: "admin" } },
          201,
          { "Set-Cookie": setSessionCookie(token) }
        );
      }

      if (pathname === "/api/admin/auth/login" && method === "POST") {
        const body = (await req.json().catch(() => ({}))) as {
          email?: string;
          password?: string;
          totpCode?: string;
        };
        const email = (body.email ?? "").trim().toLowerCase();
        const password = body.password ?? "";
        const totpCode = (body.totpCode ?? "").trim();

        const admin = await env.DB.prepare(
          `SELECT id, email, full_name, password_hash, totp_secret, totp_enabled, role
           FROM admin_users WHERE email = ?`
        )
          .bind(email)
          .first<{
            id: string;
            email: string;
            full_name: string;
            password_hash: string;
            totp_secret: string;
            totp_enabled: number;
            role: string;
          }>();

        if (!admin || !(await verifyPassword(password, admin.password_hash))) {
          return json({ error: "Invalid email or password." }, 401);
        }

        if (admin.totp_enabled === 1) {
          const ok2fa = await verifyTotp(admin.totp_secret, totpCode, 1);
          if (!ok2fa) {
            return json({ error: "Invalid 6-digit Google Authenticator code." }, 401);
          }
        }

        const token = await createSession(admin.id, env);
        await writeAudit(env, admin.email, "admin.login", admin.email, "Verified password + Google Authenticator");
        return json(
          { ok: true, user: { id: admin.id, email: admin.email, full_name: admin.full_name, role: admin.role } },
          200,
          { "Set-Cookie": setSessionCookie(token) }
        );
      }

      if (pathname === "/api/admin/auth/logout" && method === "POST") {
        const cookies = parseCookies(req);
        if (cookies[SESSION_COOKIE]) {
          const tokenHash = await sha256Hex(cookies[SESSION_COOKIE]);
          await env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(tokenHash).run();
        }
        return json({ ok: true }, 200, { "Set-Cookie": clearSessionCookie() });
      }

      // Device telemetry ingest endpoint (requires x-ingest-key secret if configured)
      if (pathname === "/api/ingest" && method === "POST") {
        if (!env.INGEST_API_KEY) {
          return json({ error: "INGEST_API_KEY secret is not configured on this Worker." }, 503);
        }
        const key = req.headers.get("x-ingest-key") ?? "";
        if (!timingSafeEqual(key, env.INGEST_API_KEY)) {
          return json({ error: "Unauthorized ingest key" }, 403);
        }
        const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
        const hwId = String(b.hardware_id ?? "").trim();
        if (!hwId) return json({ error: "hardware_id required" }, 400);

        const dev = await env.DB.prepare("SELECT id FROM devices WHERE hardware_id = ?")
          .bind(hwId)
          .first<{ id: string }>();
        if (!dev) return json({ error: "Unknown device" }, 404);

        const level = Number(b.water_level_pct ?? 0);
        const vol = Number(b.water_volume_l ?? 0);
        const tds = Number(b.tds_ppm ?? 0);
        const pumpOn = b.pump_running ? 1 : 0;
        const rssi = Number(b.wifi_rssi_dbm ?? 0);
        const subOk = b.sub_online === false ? 0 : 1;

        await env.DB.prepare(
          `INSERT INTO telemetry (device_id, water_level_pct, water_volume_l, tds_ppm, pump_running, wifi_rssi_dbm)
           VALUES (?, ?, ?, ?, ?, ?)`
        )
          .bind(dev.id, level, vol, tds, pumpOn, rssi)
          .run();

        await env.DB.prepare(
          `UPDATE devices SET
             water_level_pct = ?, water_volume_l = ?, tds_ppm = ?,
             pump_state = ?, wifi_rssi_dbm = ?, sub_online = ?,
             main_online = 1, mqtt_connected = 1,
             health_status = ?, last_seen_at = datetime('now')
           WHERE id = ?`
        )
          .bind(level, vol, tds, pumpOn ? "running" : "stopped", rssi, subOk, subOk ? "normal" : "warning", dev.id)
          .run();

        return json({ ingested: true }, 201);
      }

      // ─────────────────────────────────────────────────────────────────────
      // Mandatory Protected /api/admin/* Endpoints
      // ─────────────────────────────────────────────────────────────────────
      if (pathname.startsWith("/api/admin/")) {
        const session = await getAdminSession(req, env);
        if (!session) return json({ error: "Unauthorized" }, 401);

        if (pathname === "/api/admin/dashboard" && method === "GET") {
          await runWatchdogSweep(env.DB);
          const [c, d, a, fw] = await Promise.all([
            env.DB.prepare("SELECT COUNT(*) AS cnt FROM customers").first<{ cnt: number }>(),
            env.DB.prepare(
              `SELECT
                 COUNT(*) AS total,
                 SUM(CASE WHEN main_online = 1 THEN 1 ELSE 0 END) AS online,
                 SUM(CASE WHEN main_online = 0 THEN 1 ELSE 0 END) AS main_off,
                 SUM(CASE WHEN main_online = 1 AND sub_online = 0 THEN 1 ELSE 0 END) AS sub_off,
                 SUM(CASE WHEN pump_state = 'running' THEN 1 ELSE 0 END) AS active_pumps,
                 COALESCE(SUM(capacity_liters), 0) AS total_cap
               FROM devices`
            ).first<{
              total: number;
              online: number;
              main_off: number;
              sub_off: number;
              active_pumps: number;
              total_cap: number;
            }>(),
            env.DB.prepare("SELECT COUNT(*) AS cnt FROM alerts WHERE resolved_at IS NULL").first<{ cnt: number }>(),
            env.DB.prepare(
              `SELECT firmware_version AS version, COUNT(*) AS count FROM devices GROUP BY firmware_version ORDER BY count DESC`
            ).all<{ version: string; count: number }>(),
          ]);

          return json({
            user: session,
            stats: {
              totalUsers: c?.cnt ?? 0,
              totalDevices: d?.total ?? 0,
              onlineDevices: d?.online ?? 0,
              mainOffline: d?.main_off ?? 0,
              subOffline: d?.sub_off ?? 0,
              activePumps: d?.active_pumps ?? 0,
              totalCapacityL: d?.total_cap ?? 0,
              openAlerts: a?.cnt ?? 0,
              firmware: fw.results ?? [],
            },
          });
        }

        if (pathname === "/api/admin/users" && method === "GET") {
          const customers = (
            await env.DB.prepare("SELECT * FROM customers ORDER BY created_at DESC").all<{
              id: string;
              full_name: string;
              email: string;
              mobile_number: string;
              status: string;
              created_at: string;
            }>()
          ).results;
          await runWatchdogSweep(env.DB);
          const devices = (
            await env.DB.prepare("SELECT * FROM devices ORDER BY created_at DESC").all<Record<string, unknown>>()
          ).results.map(computeWatchdogStatus);

          const usersWithDevices = customers.map((c) => {
            const owned = devices.filter((d) => d.customer_id === c.id);
            let overallHealth = "offline";
            if (owned.some((d) => d.health_status === "critical")) overallHealth = "critical";
            else if (owned.some((d) => d.health_status === "warning")) overallHealth = "warning";
            else if (owned.length > 0) overallHealth = "normal";
            return { ...c, overallHealth, devices: owned };
          });
          return json({ users: usersWithDevices });
        }

        if (pathname === "/api/admin/customers" && method === "POST") {
          const b = (await req.json().catch(() => ({}))) as {
            fullName?: string;
            email?: string;
            mobileNumber?: string;
          };
          if (!b.fullName) return json({ error: "Customer name required" }, 400);
          const id = crypto.randomUUID();
          await env.DB.prepare(
            `INSERT INTO customers (id, full_name, email, mobile_number) VALUES (?, ?, ?, ?)`
          )
            .bind(id, b.fullName.trim(), b.email?.trim() || null, b.mobileNumber?.trim() || null)
            .run();
          await writeAudit(env, session.email, "customer.created", id, b.fullName.trim());
          return json({ id }, 201);
        }

        if (pathname === "/api/admin/devices" && method === "GET") {
          await runWatchdogSweep(env.DB);
          const rows = await env.DB.prepare(
            `SELECT d.*, c.full_name AS customer_name, c.email AS customer_email
             FROM devices d
             LEFT JOIN customers c ON c.id = d.customer_id
             ORDER BY d.created_at DESC`
          ).all<Record<string, unknown>>();
          return json({ devices: rows.results.map(computeWatchdogStatus) });
        }

        if (pathname === "/api/admin/devices" && method === "POST") {
          const b = (await req.json().catch(() => ({}))) as {
            hardwareId?: string;
            name?: string;
            tankName?: string;
            propertyName?: string;
            capacityLiters?: number;
            customerId?: string;
            macAddress?: string;
          };
          if (!b.hardwareId || !b.name) {
            return json({ error: "hardwareId and name are required" }, 400);
          }
          const id = crypto.randomUUID();
          await env.DB.prepare(
            `INSERT INTO devices (id, hardware_id, customer_id, name, property_name, tank_name, capacity_liters, mac_address)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
          )
            .bind(
              id,
              b.hardwareId.trim(),
              b.customerId || null,
              b.name.trim(),
              b.propertyName?.trim() || "Primary Property",
              b.tankName?.trim() || "Overhead Tank",
              Number(b.capacityLiters ?? 2000),
              b.macAddress?.trim() || null
            )
            .run();
          await writeAudit(env, session.email, "device.registered", b.hardwareId.trim(), b.name.trim());
          return json({ id }, 201);
        }

        if (pathname === "/api/admin/telemetry" && method === "GET") {
          const rows = await env.DB.prepare(
            `SELECT t.*, d.hardware_id, d.tank_name
             FROM telemetry t
             JOIN devices d ON d.id = t.device_id
             ORDER BY t.recorded_at DESC
             LIMIT 100`
          ).all();
          return json({ telemetry: rows.results });
        }

        if (pathname === "/api/admin/alerts" && method === "GET") {
          const rows = await env.DB.prepare(
            `SELECT * FROM alerts ORDER BY created_at DESC LIMIT 100`
          ).all();
          return json({ alerts: rows.results });
        }

        if (pathname === "/api/admin/firmware" && method === "GET") {
          const rows = await env.DB.prepare(
            `SELECT * FROM firmware_releases ORDER BY created_at DESC LIMIT 50`
          ).all();
          return json({ releases: rows.results });
        }

        if (pathname === "/api/admin/audit-logs" && method === "GET") {
          const rows = await env.DB.prepare(
            `SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 100`
          ).all();
          return json({ logs: rows.results });
        }

        // Re-pair / rotate Google Authenticator 2FA QR code (requires current password)
        if (pathname === "/api/admin/auth/2fa/begin" && method === "POST") {
          const body = (await req.json().catch(() => ({}))) as { currentPassword?: string };
          const admin = await env.DB.prepare(
            `SELECT id, email, password_hash FROM admin_users WHERE id = ?`
          )
            .bind(session.id)
            .first<{ id: string; email: string; password_hash: string }>();
          if (!admin || !(await verifyPassword(body.currentPassword ?? "", admin.password_hash))) {
            return json({ error: "Current password is incorrect." }, 401);
          }
          const secret = generateBase32Secret(20);
          const otpauthUri = buildOtpAuthUri(admin.email, secret, "AquaControl Admin");
          return json({ email: admin.email, secret, otpauthUri });
        }

        if (pathname === "/api/admin/auth/2fa/confirm" && method === "POST") {
          const body = (await req.json().catch(() => ({}))) as {
            totpSecret?: string;
            totpCode?: string;
          };
          const totpSecret = (body.totpSecret ?? "").trim().toUpperCase();
          const totpCode = (body.totpCode ?? "").trim();
          if (totpSecret.length < 16 || !(await verifyTotp(totpSecret, totpCode, 1))) {
            return json({ error: "Invalid 6-digit code from Google Authenticator." }, 401);
          }
          await env.DB.prepare(
            `UPDATE admin_users SET totp_secret = ?, totp_enabled = 1 WHERE id = ?`
          )
            .bind(totpSecret, session.id)
            .run();
          await writeAudit(env, session.email, "admin.2fa_rotated", session.email, "Google Authenticator QR re-paired");
          return json({ ok: true });
        }

        return json({ error: "Not found" }, 404);
      }

      // ─────────────────────────────────────────────────────────────────────
      // Mandatory /admin URL Gate
      // ─────────────────────────────────────────────────────────────────────
      if (pathname === "/admin/login" && method === "GET") {
        const session = await getAdminSession(req, env);
        if (session) return redirect("/admin");
        return serveAsset(env, req, "/login.html");
      }

      if (pathname === "/admin" || pathname.startsWith("/admin/")) {
        const session = await getAdminSession(req, env);
        if (!session) return redirect("/admin/login");
        return serveAsset(env, req, "/admin.html");
      }

      // Everything else redirects to public landing page
      return redirect("/");
    } catch (err) {
      console.error("[Worker Error]", err);
      return json({ error: "Internal server error" }, 500);
    }
  },
};
