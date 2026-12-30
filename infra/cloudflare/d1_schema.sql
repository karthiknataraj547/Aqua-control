-- AquaControl Cloudflare D1 Schema (SQLite-compatible, schema only — zero user data)
CREATE TABLE IF NOT EXISTS admin_users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  totp_secret TEXT NOT NULL,
  totp_enabled INTEGER NOT NULL DEFAULT 1,
  role TEXT NOT NULL DEFAULT 'admin',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  admin_id TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (admin_id) REFERENCES admin_users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS customers (
  id TEXT PRIMARY KEY,
  full_name TEXT NOT NULL,
  email TEXT UNIQUE,
  mobile_number TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS devices (
  id TEXT PRIMARY KEY,
  hardware_id TEXT NOT NULL UNIQUE,
  customer_id TEXT,
  name TEXT NOT NULL,
  property_name TEXT DEFAULT 'Primary Property',
  tank_name TEXT DEFAULT 'Overhead Tank',
  capacity_liters REAL DEFAULT 2000,
  mac_address TEXT,
  firmware_version TEXT DEFAULT '2.4.1',
  main_online INTEGER NOT NULL DEFAULT 1,
  sub_online INTEGER NOT NULL DEFAULT 1,
  mqtt_connected INTEGER NOT NULL DEFAULT 1,
  wifi_rssi_dbm INTEGER DEFAULT -58,
  espnow_rssi_dbm INTEGER DEFAULT -52,
  water_level_pct REAL DEFAULT 0,
  water_volume_l REAL DEFAULT 0,
  tds_ppm REAL DEFAULT 0,
  pump_state TEXT NOT NULL DEFAULT 'stopped',
  pump_mode TEXT NOT NULL DEFAULT 'auto',
  estop_latched INTEGER NOT NULL DEFAULT 0,
  health_status TEXT NOT NULL DEFAULT 'normal',
  last_seen_at TEXT NOT NULL DEFAULT (datetime('now')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS telemetry (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  device_id TEXT NOT NULL,
  water_level_pct REAL,
  water_volume_l REAL,
  tds_ppm REAL,
  consumption_l REAL DEFAULT 0,
  pump_running INTEGER NOT NULL DEFAULT 0,
  wifi_rssi_dbm INTEGER,
  recorded_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (device_id) REFERENCES devices(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS alerts (
  id TEXT PRIMARY KEY,
  device_id TEXT,
  severity TEXT NOT NULL DEFAULT 'warning',
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  resolved_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS firmware_releases (
  id TEXT PRIMARY KEY,
  node_type TEXT NOT NULL,
  version TEXT NOT NULL,
  channel TEXT NOT NULL DEFAULT 'stable',
  sha256_checksum TEXT NOT NULL,
  changelog TEXT,
  is_mandatory INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  actor_email TEXT,
  action TEXT NOT NULL,
  target TEXT,
  details TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_telemetry_device_time ON telemetry(device_id, recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);
