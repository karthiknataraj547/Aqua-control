-- =============================================================================
-- AquaControl Firmware OTA Management & Distribution System (PostgreSQL Schema)
-- Adds all 10 normalized OTA tables with auditability, compatibility checks,
-- per-device customer approval enforcement, signed download tokens & rollback.
-- =============================================================================

CREATE TABLE IF NOT EXISTS ota_firmware_releases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  version TEXT NOT NULL,
  hardware_model TEXT NOT NULL DEFAULT 'ESP32-WROOM-32',
  node_type TEXT NOT NULL CHECK (node_type IN ('main', 'sub')),
  channel TEXT NOT NULL DEFAULT 'stable' CHECK (channel IN ('stable', 'beta', 'testing')),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  release_notes TEXT NOT NULL DEFAULT '',
  bug_fixes TEXT NOT NULL DEFAULT '',
  new_features TEXT NOT NULL DEFAULT '',
  security_notes TEXT NOT NULL DEFAULT '',
  min_bootloader_version TEXT NOT NULL DEFAULT '1.0.0',
  expected_downtime_sec INTEGER NOT NULL DEFAULT 90,
  sha256_checksum TEXT NOT NULL,
  file_size_bytes BIGINT NOT NULL DEFAULT 0,
  is_signed BOOLEAN NOT NULL DEFAULT FALSE,
  signature_hex TEXT,
  is_validated BOOLEAN NOT NULL DEFAULT FALSE,
  created_by TEXT,
  published_by TEXT,
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (hardware_model, node_type, version)
);

CREATE TABLE IF NOT EXISTS firmware_assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  release_id UUID NOT NULL REFERENCES ota_firmware_releases(id) ON DELETE CASCADE,
  storage_key TEXT NOT NULL,
  storage_provider TEXT NOT NULL DEFAULT 's3',
  original_filename TEXT NOT NULL,
  content_type TEXT NOT NULL DEFAULT 'application/octet-stream',
  sha256_checksum TEXT NOT NULL,
  size_bytes BIGINT NOT NULL,
  signature_verified BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS firmware_compatibility (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  release_id UUID NOT NULL REFERENCES ota_firmware_releases(id) ON DELETE CASCADE,
  hardware_model TEXT NOT NULL,
  node_type TEXT NOT NULL CHECK (node_type IN ('main', 'sub')),
  min_bootloader_version TEXT NOT NULL DEFAULT '1.0.0',
  min_current_version TEXT,
  max_current_version TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ota_deployments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  release_id UUID NOT NULL REFERENCES ota_firmware_releases(id) ON DELETE RESTRICT,
  deployment_type TEXT NOT NULL CHECK (deployment_type IN ('single', 'selected', 'mass')),
  target_hardware_model TEXT,
  target_node_type TEXT CHECK (target_node_type IN ('main', 'sub')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('scheduled', 'active', 'cancelled', 'completed')),
  scheduled_at TIMESTAMPTZ,
  approval_deadline_at TIMESTAMPTZ,
  created_by TEXT NOT NULL,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ota_deployment_devices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  deployment_id UUID NOT NULL REFERENCES ota_deployments(id) ON DELETE CASCADE,
  device_id UUID NOT NULL,
  customer_id UUID,
  hardware_id TEXT NOT NULL,
  hardware_model TEXT NOT NULL DEFAULT 'ESP32-WROOM-32',
  node_type TEXT NOT NULL CHECK (node_type IN ('main', 'sub')),
  current_version TEXT NOT NULL,
  target_version TEXT NOT NULL,
  approval_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (approval_status IN ('pending', 'approved', 'rejected', 'remind_later')),
  ota_status TEXT NOT NULL DEFAULT 'awaiting_approval'
    CHECK (ota_status IN (
      'awaiting_approval', 'queued', 'waiting_device', 'preparing',
      'downloading', 'verifying', 'installing', 'rebooting',
      'verifying_connection', 'successful', 'failed', 'cancelled', 'rolled_back'
    )),
  progress_pct INTEGER NOT NULL DEFAULT 0 CHECK (progress_pct BETWEEN 0 AND 100),
  downloaded_bytes BIGINT NOT NULL DEFAULT 0,
  error_message TEXT,
  remind_count INTEGER NOT NULL DEFAULT 0,
  last_reminded_at TIMESTAMPTZ,
  last_stage_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (deployment_id, device_id, node_type)
);

CREATE TABLE IF NOT EXISTS ota_approvals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  deployment_device_id UUID NOT NULL REFERENCES ota_deployment_devices(id) ON DELETE CASCADE,
  device_id UUID NOT NULL,
  customer_id UUID NOT NULL,
  decision TEXT NOT NULL CHECK (decision IN ('approved', 'rejected', 'remind_later')),
  note TEXT,
  decided_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ota_download_tokens (
  token_hash TEXT PRIMARY KEY,
  deployment_device_id UUID NOT NULL REFERENCES ota_deployment_devices(id) ON DELETE CASCADE,
  device_id UUID NOT NULL,
  release_id UUID NOT NULL REFERENCES ota_firmware_releases(id) ON DELETE CASCADE,
  nonce TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  revoked BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ota_device_progress (
  id BIGSERIAL PRIMARY KEY,
  deployment_device_id UUID NOT NULL REFERENCES ota_deployment_devices(id) ON DELETE CASCADE,
  device_id UUID NOT NULL,
  stage TEXT NOT NULL,
  progress_pct INTEGER NOT NULL DEFAULT 0,
  downloaded_bytes BIGINT NOT NULL DEFAULT 0,
  message TEXT,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ota_logs (
  id BIGSERIAL PRIMARY KEY,
  deployment_device_id UUID REFERENCES ota_deployment_devices(id) ON DELETE CASCADE,
  device_id UUID,
  level TEXT NOT NULL DEFAULT 'info' CHECK (level IN ('info', 'warn', 'error')),
  stage TEXT,
  message TEXT NOT NULL,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ota_rollback_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  device_id UUID NOT NULL,
  deployment_device_id UUID REFERENCES ota_deployment_devices(id) ON DELETE SET NULL,
  from_version TEXT NOT NULL,
  to_version TEXT NOT NULL,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'initiated' CHECK (status IN ('initiated', 'completed', 'failed')),
  created_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ota_dep_dev_customer ON ota_deployment_devices (customer_id, approval_status);
CREATE INDEX IF NOT EXISTS idx_ota_dep_dev_status ON ota_deployment_devices (deployment_id, ota_status);
CREATE INDEX IF NOT EXISTS idx_ota_progress_dd ON ota_device_progress (deployment_device_id, recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_ota_logs_dd ON ota_logs (deployment_device_id, recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_ota_tokens_exp ON ota_download_tokens (expires_at) WHERE revoked = FALSE;
