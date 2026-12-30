-- =============================================================================
-- 001_schema.sql — AquaControl Core Multi-Tenant Schema (PostgreSQL 16)
-- Supports multiple properties and multiple tanks per user.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_available_extensions WHERE name = 'timescaledb') THEN
    CREATE EXTENSION IF NOT EXISTS "timescaledb";
  END IF;
END $$;

-- Enumerations
CREATE TYPE user_role AS ENUM ('user', 'support', 'admin');
CREATE TYPE user_status AS ENUM ('active', 'suspended', 'deleted');
CREATE TYPE tank_shape AS ENUM ('rectangular', 'cylindrical', 'custom');
CREATE TYPE pump_mode AS ENUM ('auto', 'manual');
CREATE TYPE pump_state AS ENUM ('running', 'stopped', 'fault', 'estop_latched');
CREATE TYPE device_health_status AS ENUM ('normal', 'warning', 'critical', 'offline', 'decommissioned');
CREATE TYPE command_status AS ENUM ('queued', 'sent', 'acked', 'failed', 'expired', 'rejected');
CREATE TYPE ticket_status AS ENUM ('new', 'assigned', 'in_progress', 'waiting_customer', 'resolved', 'closed');
CREATE TYPE ticket_category AS ENUM (
  'device_offline',
  'water_level_sensor',
  'tds_sensor',
  'pump_not_starting',
  'pump_not_stopping',
  'automation_issue',
  'wifi_connectivity',
  'other'
);
CREATE TYPE alert_severity AS ENUM ('info', 'warning', 'critical');

-- 1. Users
CREATE TABLE users (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email             TEXT UNIQUE,
  mobile_number     TEXT UNIQUE,
  full_name         TEXT NOT NULL,
  avatar_url        TEXT,
  google_sub        TEXT UNIQUE,
  password_hash     TEXT,
  role              user_role NOT NULL DEFAULT 'user',
  status            user_status NOT NULL DEFAULT 'active',
  email_verified    BOOLEAN NOT NULL DEFAULT FALSE,
  mobile_verified   BOOLEAN NOT NULL DEFAULT FALSE,
  last_active_at    TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Server-side Sessions (hashed tokens only)
CREATE TABLE user_sessions (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id           UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash        TEXT NOT NULL UNIQUE,
  device_info       TEXT,
  ip_address        INET,
  expires_at        TIMESTAMPTZ NOT NULL,
  revoked_at        TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_user_sessions_user ON user_sessions(user_id);
CREATE INDEX idx_user_sessions_expires ON user_sessions(expires_at) WHERE revoked_at IS NULL;

-- 3. OTP Verification Challenges
CREATE TABLE otp_challenges (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mobile_number     TEXT NOT NULL,
  code_hash         TEXT NOT NULL,
  purpose           TEXT NOT NULL CHECK (purpose IN ('login', 'change_mobile', 'verify_email')),
  attempts          INT NOT NULL DEFAULT 0,
  max_attempts      INT NOT NULL DEFAULT 5,
  expires_at        TIMESTAMPTZ NOT NULL,
  consumed_at       TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_otp_mobile ON otp_challenges(mobile_number, created_at DESC);

-- 4. Properties (Multi-property per user)
CREATE TABLE properties (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id          UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name              TEXT NOT NULL,
  address           TEXT,
  timezone          TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_properties_owner ON properties(owner_id);

-- 5. Firmware Versions
CREATE TABLE firmware_versions (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  node_type         TEXT NOT NULL CHECK (node_type IN ('main', 'sub')),
  version           TEXT NOT NULL,
  release_channel   TEXT NOT NULL DEFAULT 'stable' CHECK (release_channel IN ('stable', 'beta', 'canary')),
  binary_url        TEXT NOT NULL,
  sha256_checksum   TEXT NOT NULL,
  changelog         TEXT,
  is_mandatory      BOOLEAN NOT NULL DEFAULT FALSE,
  min_from_version  TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(node_type, version)
);

-- 6. Devices (Main Node + paired Sub Node metadata)
CREATE TABLE devices (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hardware_id           TEXT NOT NULL UNIQUE, -- e.g. AQC-MAIN-0001
  owner_id              UUID REFERENCES users(id) ON DELETE SET NULL,
  property_id           UUID REFERENCES properties(id) ON DELETE SET NULL,
  name                  TEXT NOT NULL DEFAULT 'Water Controller',
  model                 TEXT NOT NULL DEFAULT 'AquaControl Pro v2',
  mac_address           TEXT NOT NULL UNIQUE,
  subnode_mac           TEXT,
  main_firmware_version TEXT NOT NULL DEFAULT '1.0.0',
  sub_firmware_version  TEXT,
  health_status         device_health_status NOT NULL DEFAULT 'offline',
  is_claimed            BOOLEAN NOT NULL DEFAULT FALSE,
  is_decommissioned     BOOLEAN NOT NULL DEFAULT FALSE,
  pending_factory_reset BOOLEAN NOT NULL DEFAULT FALSE,
  provisioned_at        TIMESTAMPTZ,
  decommissioned_at     TIMESTAMPTZ,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_devices_owner ON devices(owner_id);
CREATE INDEX idx_devices_property ON devices(property_id);

-- 7. Device Credentials (encrypted / hashed per-device MQTT + HMAC signing secrets)
CREATE TABLE device_credentials (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  device_id           UUID NOT NULL UNIQUE REFERENCES devices(id) ON DELETE CASCADE,
  mqtt_username       TEXT NOT NULL UNIQUE,
  mqtt_password_hash  TEXT NOT NULL,
  command_hmac_enc    TEXT NOT NULL, -- AES-256-GCM encrypted per-device signing key
  pop_code_hash       TEXT NOT NULL, -- BLE Proof-of-Possession hash
  cert_fingerprint    TEXT,
  revoked_at          TIMESTAMPTZ,
  rotated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Tanks (Multi-tank per property, accurate geometry calibration)
CREATE TABLE tanks (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id                UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  property_id             UUID NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  device_id               UUID UNIQUE REFERENCES devices(id) ON DELETE SET NULL,
  name                    TEXT NOT NULL,
  shape                   tank_shape NOT NULL DEFAULT 'cylindrical',
  capacity_liters         NUMERIC(10, 2) NOT NULL CHECK (capacity_liters > 0),
  height_cm               NUMERIC(8, 2) NOT NULL CHECK (height_cm > 0),
  diameter_cm             NUMERIC(8, 2),
  length_cm               NUMERIC(8, 2),
  width_cm                NUMERIC(8, 2),
  sensor_mount_offset_cm  NUMERIC(8, 2) NOT NULL DEFAULT 5.0 CHECK (sensor_mount_offset_cm >= 0),
  empty_distance_cm       NUMERIC(8, 2) NOT NULL CHECK (empty_distance_cm > 0),
  full_distance_cm        NUMERIC(8, 2) NOT NULL CHECK (full_distance_cm >= 0),
  created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_tank_calibration CHECK (empty_distance_cm > full_distance_cm)
);
CREATE INDEX idx_tanks_owner ON tanks(owner_id);
CREATE INDEX idx_tanks_property ON tanks(property_id);

-- 9. Device Live Health Snapshot
CREATE TABLE device_health (
  device_id               UUID PRIMARY KEY REFERENCES devices(id) ON DELETE CASCADE,
  main_online             BOOLEAN NOT NULL DEFAULT FALSE,
  sub_online              BOOLEAN NOT NULL DEFAULT FALSE,
  mqtt_connected          BOOLEAN NOT NULL DEFAULT FALSE,
  wifi_rssi_dbm           INT,
  espnow_rssi_dbm         INT,
  ultrasonic_ok           BOOLEAN NOT NULL DEFAULT TRUE,
  tds_ok                  BOOLEAN NOT NULL DEFAULT TRUE,
  water_level_pct         NUMERIC(5, 2),
  water_volume_l          NUMERIC(10, 2),
  tds_ppm                 NUMERIC(8, 2),
  temperature_c           NUMERIC(5, 2),
  pump_state              pump_state NOT NULL DEFAULT 'stopped',
  pump_mode               pump_mode NOT NULL DEFAULT 'auto',
  estop_latched           BOOLEAN NOT NULL DEFAULT FALSE,
  last_pump_started_at    TIMESTAMPTZ,
  total_pump_runtime_sec  BIGINT NOT NULL DEFAULT 0,
  uptime_sec              BIGINT NOT NULL DEFAULT 0,
  last_heartbeat_at       TIMESTAMPTZ,
  last_espnow_at          TIMESTAMPTZ,
  updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. Automation Rules (Server + synced to ESP32 Main Node)
CREATE TABLE automation_rules (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tank_id                 UUID NOT NULL UNIQUE REFERENCES tanks(id) ON DELETE CASCADE,
  owner_id                UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  enabled                 BOOLEAN NOT NULL DEFAULT TRUE,
  start_below_pct         NUMERIC(5, 2) NOT NULL DEFAULT 25.0,
  stop_at_pct             NUMERIC(5, 2) NOT NULL DEFAULT 90.0,
  max_pump_runtime_min    INT NOT NULL DEFAULT 60 CHECK (max_pump_runtime_min BETWEEN 1 AND 360),
  min_rest_time_min       INT NOT NULL DEFAULT 10 CHECK (min_rest_time_min BETWEEN 0 AND 180),
  low_water_alert_pct     NUMERIC(5, 2) NOT NULL DEFAULT 20.0,
  high_water_alert_pct    NUMERIC(5, 2) NOT NULL DEFAULT 95.0,
  tds_max_alert_ppm       NUMERIC(8, 2) NOT NULL DEFAULT 500.0,
  subnode_timeout_sec     INT NOT NULL DEFAULT 30 CHECK (subnode_timeout_sec BETWEEN 10 AND 300),
  alert_subnode_offline   BOOLEAN NOT NULL DEFAULT TRUE,
  alert_sensor_fault      BOOLEAN NOT NULL DEFAULT TRUE,
  alert_pump_failure      BOOLEAN NOT NULL DEFAULT TRUE,
  dry_run_protection      BOOLEAN NOT NULL DEFAULT TRUE,
  synced_version          INT NOT NULL DEFAULT 1,
  updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_start_lt_stop CHECK (start_below_pct >= 5 AND stop_at_pct <= 100 AND start_below_pct + 5 <= stop_at_pct)
);

-- 11. Telemetry Hypertable (converted in 002_timescale.sql)
CREATE TABLE telemetry (
  recorded_at             TIMESTAMPTZ NOT NULL,
  device_id               UUID NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
  tank_id                 UUID REFERENCES tanks(id) ON DELETE SET NULL,
  owner_id                UUID REFERENCES users(id) ON DELETE SET NULL,
  water_level_pct         NUMERIC(5, 2),
  water_volume_l          NUMERIC(10, 2),
  raw_distance_cm         NUMERIC(8, 2),
  tds_ppm                 NUMERIC(8, 2),
  temperature_c           NUMERIC(5, 2),
  consumption_l           NUMERIC(10, 2) NOT NULL DEFAULT 0,
  pump_running            BOOLEAN NOT NULL DEFAULT FALSE,
  main_online             BOOLEAN NOT NULL DEFAULT TRUE,
  sub_online              BOOLEAN NOT NULL DEFAULT TRUE,
  wifi_rssi_dbm           INT,
  espnow_rssi_dbm         INT,
  sensor_health_ok        BOOLEAN NOT NULL DEFAULT TRUE,
  uptime_sec              BIGINT,
  filling_duration_sec    INT NOT NULL DEFAULT 0,
  PRIMARY KEY (device_id, recorded_at)
);
CREATE INDEX idx_telemetry_tank_time ON telemetry(tank_id, recorded_at DESC);
CREATE INDEX idx_telemetry_owner_time ON telemetry(owner_id, recorded_at DESC);

-- 12. Pump Events
CREATE TABLE pump_events (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  device_id               UUID NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
  tank_id                 UUID REFERENCES tanks(id) ON DELETE SET NULL,
  owner_id                UUID REFERENCES users(id) ON DELETE SET NULL,
  action                  TEXT NOT NULL CHECK (action IN ('started', 'stopped', 'estop', 'estop_cleared', 'fault_stop', 'auto_blocked')),
  trigger_source          TEXT NOT NULL CHECK (trigger_source IN ('auto_local', 'manual_app', 'manual_admin', 'safety_watchdog', 'decommission')),
  reason                  TEXT,
  duration_sec            INT,
  level_pct_at_event      NUMERIC(5, 2),
  created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_pump_events_device_time ON pump_events(device_id, created_at DESC);

-- 13. Device Commands & Acknowledgments (signed + replay-protected)
CREATE TABLE device_commands (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  command_id              TEXT NOT NULL UNIQUE, -- idempotency / replay protection ID
  device_id               UUID NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
  issued_by               UUID REFERENCES users(id) ON DELETE SET NULL,
  command_type            TEXT NOT NULL CHECK (command_type IN ('pump_on', 'pump_off', 'set_mode', 'estop', 'clear_estop', 'sync_config', 'ota_update', 'decommission', 'factory_reset')),
  payload                 JSONB NOT NULL DEFAULT '{}'::jsonb,
  signature               TEXT NOT NULL,
  status                  command_status NOT NULL DEFAULT 'queued',
  expires_at              TIMESTAMPTZ NOT NULL,
  sent_at                 TIMESTAMPTZ,
  acked_at                TIMESTAMPTZ,
  ack_message             TEXT,
  created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_device_commands_device ON device_commands(device_id, created_at DESC);

-- 14. Alerts & Fault Records
CREATE TABLE alerts (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  device_id               UUID REFERENCES devices(id) ON DELETE CASCADE,
  tank_id                 UUID REFERENCES tanks(id) ON DELETE SET NULL,
  owner_id                UUID REFERENCES users(id) ON DELETE SET NULL,
  alert_type              TEXT NOT NULL,
  severity                alert_severity NOT NULL DEFAULT 'warning',
  title                   TEXT NOT NULL,
  message                 TEXT NOT NULL,
  metadata                JSONB NOT NULL DEFAULT '{}'::jsonb,
  acknowledged_at         TIMESTAMPTZ,
  acknowledged_by         UUID REFERENCES users(id) ON DELETE SET NULL,
  resolved_at             TIMESTAMPTZ,
  created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_alerts_owner_time ON alerts(owner_id, created_at DESC);
CREATE INDEX idx_alerts_open ON alerts(severity, created_at DESC) WHERE resolved_at IS NULL;

-- 15. Customer Support Tickets
CREATE TABLE support_tickets (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_number           TEXT NOT NULL UNIQUE, -- e.g. AQC-TKT-2026-0001
  owner_id                UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  device_id               UUID REFERENCES devices(id) ON DELETE SET NULL,
  assigned_to             UUID REFERENCES users(id) ON DELETE SET NULL,
  category                ticket_category NOT NULL,
  status                  ticket_status NOT NULL DEFAULT 'new',
  priority                TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('low', 'normal', 'high', 'critical')),
  subject                 TEXT NOT NULL,
  description             TEXT NOT NULL,
  resolution_notes        TEXT,
  resolved_at             TIMESTAMPTZ,
  created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_tickets_owner ON support_tickets(owner_id, created_at DESC);
CREATE INDEX idx_tickets_status ON support_tickets(status, created_at DESC);

-- 16. Ticket Comments
CREATE TABLE ticket_comments (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id               UUID NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
  author_id               UUID REFERENCES users(id) ON DELETE SET NULL,
  is_internal             BOOLEAN NOT NULL DEFAULT FALSE,
  body                    TEXT NOT NULL,
  created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 17. Ticket Attachments (S3/MinIO object references only)
CREATE TABLE ticket_attachments (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id               UUID NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
  object_key              TEXT NOT NULL,
  content_type            TEXT NOT NULL,
  size_bytes              BIGINT NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 26214400),
  created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 18. App Update Engine Releases
CREATE TABLE app_releases (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  platform                TEXT NOT NULL CHECK (platform IN ('android', 'ios')),
  latest_version          TEXT NOT NULL,
  min_supported_version   TEXT NOT NULL,
  is_mandatory            BOOLEAN NOT NULL DEFAULT FALSE,
  changelog               TEXT NOT NULL,
  store_url               TEXT NOT NULL,
  sha256_signature        TEXT,
  published_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(platform, latest_version)
);

-- 19. Immutable Audit Logs
CREATE TABLE audit_logs (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id                UUID REFERENCES users(id) ON DELETE SET NULL,
  actor_role              TEXT,
  action                  TEXT NOT NULL,
  resource_type           TEXT NOT NULL,
  resource_id             TEXT,
  ip_address              INET,
  details                 JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_audit_logs_time ON audit_logs(created_at DESC);
CREATE INDEX idx_audit_logs_actor ON audit_logs(actor_id, created_at DESC);

-- Auto-update updated_at trigger
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_users_updated BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_properties_updated BEFORE UPDATE ON properties FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_devices_updated BEFORE UPDATE ON devices FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_tanks_updated BEFORE UPDATE ON tanks FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_device_health_updated BEFORE UPDATE ON device_health FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_automation_rules_updated BEFORE UPDATE ON automation_rules FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_support_tickets_updated BEFORE UPDATE ON support_tickets FOR EACH ROW EXECUTE FUNCTION set_updated_at();
