#pragma once
#include <math.h>
#include <stdint.h>

// =============================================================================
// Tank Geometry Volume Calculator (shared logic mirrored in TS & Dart)
// Computes true volume from measured air-gap distance instead of assuming
// water level % always equals volume %.
// =============================================================================

enum AqTankShape : uint8_t {
  TANK_RECTANGULAR = 0,
  TANK_CYLINDRICAL = 1,
  TANK_CUSTOM      = 2,
};

struct AqTankConfig {
  AqTankShape shape;
  float capacity_liters;
  float height_cm;
  float diameter_cm;
  float length_cm;
  float width_cm;
  float empty_distance_cm;
  float full_distance_cm;
};

struct AqTankReading {
  float level_pct;
  float volume_liters;
  bool  valid;
};

inline AqTankReading aq_compute_tank_reading(const AqTankConfig& cfg, float distance_cm) {
  AqTankReading out{0.0f, 0.0f, false};

  if (!isfinite(distance_cm) || cfg.empty_distance_cm <= cfg.full_distance_cm) {
    return out;
  }

  // Plausibility guard: allow tiny overshoot margin (+/- 15 cm) before declaring invalid
  if (distance_cm < 1.0f || distance_cm > cfg.empty_distance_cm + 25.0f) {
    return out;
  }

  float raw_pct = (cfg.empty_distance_cm - distance_cm) /
                  (cfg.empty_distance_cm - cfg.full_distance_cm) * 100.0f;
  if (raw_pct < 0.0f) raw_pct = 0.0f;
  if (raw_pct > 100.0f) raw_pct = 100.0f;

  float water_height_cm = (raw_pct / 100.0f) * cfg.height_cm;
  float volume_l = 0.0f;

  if (cfg.shape == TANK_CYLINDRICAL && cfg.diameter_cm > 0.0f) {
    const float r = cfg.diameter_cm * 0.5f;
    volume_l = (static_cast<float>(M_PI) * r * r * water_height_cm) / 1000.0f;
  } else if (cfg.shape == TANK_RECTANGULAR && cfg.length_cm > 0.0f && cfg.width_cm > 0.0f) {
    volume_l = (cfg.length_cm * cfg.width_cm * water_height_cm) / 1000.0f;
  } else {
    volume_l = (raw_pct / 100.0f) * cfg.capacity_liters;
  }

  if (volume_l > cfg.capacity_liters) volume_l = cfg.capacity_liters;
  if (volume_l < 0.0f) volume_l = 0.0f;

  out.level_pct = raw_pct;
  out.volume_liters = volume_l;
  out.valid = true;
  return out;
}
