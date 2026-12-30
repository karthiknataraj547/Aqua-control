-- =============================================================================
-- 003_rls.sql — PostgreSQL Row-Level Security for Multi-Tenant Isolation
-- Application sets `app.current_user_id` and `app.current_role` per tx via SET LOCAL.
-- =============================================================================

CREATE OR REPLACE FUNCTION app_user_id() RETURNS UUID AS $$
  SELECT NULLIF(current_setting('app.current_user_id', true), '')::UUID;
$$ LANGUAGE SQL STABLE;

CREATE OR REPLACE FUNCTION app_is_admin() RETURNS BOOLEAN AS $$
  SELECT COALESCE(current_setting('app.current_role', true), '') IN ('admin', 'support', 'service');
$$ LANGUAGE SQL STABLE;

ALTER TABLE properties ENABLE ROW LEVEL SECURITY;
ALTER TABLE tanks ENABLE ROW LEVEL SECURITY;
ALTER TABLE devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE device_health ENABLE ROW LEVEL SECURITY;
ALTER TABLE automation_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE telemetry ENABLE ROW LEVEL SECURITY;
ALTER TABLE pump_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE ticket_comments ENABLE ROW LEVEL SECURITY;

-- Properties
CREATE POLICY properties_isolation ON properties
  USING (app_is_admin() OR owner_id = app_user_id())
  WITH CHECK (app_is_admin() OR owner_id = app_user_id());

-- Tanks
CREATE POLICY tanks_isolation ON tanks
  USING (app_is_admin() OR owner_id = app_user_id())
  WITH CHECK (app_is_admin() OR owner_id = app_user_id());

-- Devices
CREATE POLICY devices_isolation ON devices
  USING (app_is_admin() OR owner_id = app_user_id())
  WITH CHECK (app_is_admin() OR owner_id = app_user_id());

-- Device health (scoped via device ownership)
CREATE POLICY device_health_isolation ON device_health
  USING (
    app_is_admin() OR EXISTS (
      SELECT 1 FROM devices d WHERE d.id = device_health.device_id AND d.owner_id = app_user_id()
    )
  );

-- Automation rules
CREATE POLICY automation_rules_isolation ON automation_rules
  USING (app_is_admin() OR owner_id = app_user_id())
  WITH CHECK (app_is_admin() OR owner_id = app_user_id());

-- Telemetry
CREATE POLICY telemetry_isolation ON telemetry
  USING (app_is_admin() OR owner_id = app_user_id())
  WITH CHECK (app_is_admin() OR owner_id = app_user_id());

-- Pump events
CREATE POLICY pump_events_isolation ON pump_events
  USING (app_is_admin() OR owner_id = app_user_id())
  WITH CHECK (app_is_admin() OR owner_id = app_user_id());

-- Alerts
CREATE POLICY alerts_isolation ON alerts
  USING (app_is_admin() OR owner_id = app_user_id())
  WITH CHECK (app_is_admin() OR owner_id = app_user_id());

-- Support tickets
CREATE POLICY tickets_isolation ON support_tickets
  USING (app_is_admin() OR owner_id = app_user_id())
  WITH CHECK (app_is_admin() OR owner_id = app_user_id());

-- Ticket comments (hide internal notes from non-staff)
CREATE POLICY ticket_comments_isolation ON ticket_comments
  USING (
    app_is_admin() OR (
      NOT is_internal AND EXISTS (
        SELECT 1 FROM support_tickets t WHERE t.id = ticket_comments.ticket_id AND t.owner_id = app_user_id()
      )
    )
  );
