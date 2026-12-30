-- =============================================================================
-- 002_timescale.sql — TimescaleDB Hypertable, Compression & 400-Day Retention
-- Automatically activates when running on TimescaleDB (Docker/Cloud).
-- Safely skips Timescale-specific calls on plain local PostgreSQL.
-- Guarantees at least 365 days of historical telemetry before retention runs.
-- =============================================================================

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'timescaledb') THEN
    RAISE NOTICE 'TimescaleDB extension not installed; skipping hypertable/compression/retention setup.';
    RETURN;
  END IF;

  PERFORM create_hypertable(
    'telemetry',
    by_range('recorded_at', INTERVAL '7 days'),
    if_not_exists => TRUE
  );

  EXECUTE $sql$
    ALTER TABLE telemetry SET (
      timescaledb.compress,
      timescaledb.compress_segmentby = 'device_id, tank_id',
      timescaledb.compress_orderby = 'recorded_at DESC'
    )
  $sql$;

  PERFORM add_compression_policy('telemetry', INTERVAL '7 days', if_not_exists => TRUE);
  PERFORM add_retention_policy('telemetry', INTERVAL '400 days', if_not_exists => TRUE);

  EXECUTE $sql$
    CREATE MATERIALIZED VIEW IF NOT EXISTS telemetry_hourly
    WITH (timescaledb.continuous) AS
    SELECT
      time_bucket('1 hour', recorded_at) AS bucket,
      device_id,
      tank_id,
      owner_id,
      AVG(water_level_pct)       AS avg_level_pct,
      MIN(water_level_pct)       AS min_level_pct,
      MAX(water_level_pct)       AS max_level_pct,
      AVG(water_volume_l)        AS avg_volume_l,
      AVG(tds_ppm)               AS avg_tds_ppm,
      MAX(tds_ppm)               AS max_tds_ppm,
      SUM(consumption_l)         AS total_consumption_l,
      SUM(filling_duration_sec)  AS total_filling_sec,
      AVG(wifi_rssi_dbm)         AS avg_wifi_rssi,
      COUNT(*)                   AS sample_count
    FROM telemetry
    GROUP BY bucket, device_id, tank_id, owner_id
    WITH NO DATA
  $sql$;

  PERFORM add_continuous_aggregate_policy('telemetry_hourly',
    start_offset => INTERVAL '3 days',
    end_offset   => INTERVAL '1 hour',
    schedule_interval => INTERVAL '30 minutes',
    if_not_exists => TRUE
  );

  EXECUTE $sql$
    CREATE MATERIALIZED VIEW IF NOT EXISTS telemetry_daily
    WITH (timescaledb.continuous) AS
    SELECT
      time_bucket('1 day', recorded_at) AS bucket,
      device_id,
      tank_id,
      owner_id,
      AVG(water_level_pct)       AS avg_level_pct,
      MIN(water_level_pct)       AS min_level_pct,
      MAX(water_level_pct)       AS max_level_pct,
      AVG(tds_ppm)               AS avg_tds_ppm,
      SUM(consumption_l)         AS total_consumption_l,
      SUM(filling_duration_sec)  AS total_filling_sec,
      COUNT(*)                   AS sample_count
    FROM telemetry
    GROUP BY bucket, device_id, tank_id, owner_id
    WITH NO DATA
  $sql$;

  PERFORM add_continuous_aggregate_policy('telemetry_daily',
    start_offset => INTERVAL '14 days',
    end_offset   => INTERVAL '1 day',
    schedule_interval => INTERVAL '1 hour',
    if_not_exists => TRUE
  );
END $$;
