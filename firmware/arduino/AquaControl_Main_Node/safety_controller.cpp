#include "safety_controller.h"
#include <Arduino.h>
#include <Preferences.h>

static Preferences g_safetyPrefs;

SafetyController::SafetyController(int relayPin, int estopPin, int dryRunPin)
    : relayPin_(relayPin), estopPin_(estopPin), dryRunPin_(dryRunPin) {}

void SafetyController::begin() {
  // Always force pump contactor OFF immediately on boot before restoring state
  pinMode(relayPin_, OUTPUT);
  digitalWrite(relayPin_, LOW);
  pinMode(estopPin_, INPUT_PULLUP);
  pinMode(dryRunPin_, INPUT_PULLUP);

  g_safetyPrefs.begin("aq_safety", false);
  estopLatched_ = g_safetyPrefs.getBool("estop", false);
  if (estopLatched_) {
    state_ = PumpState::ESTOP_LATCHED;
    faultReason_ = "estop_latched_reboot";
  } else {
    state_ = PumpState::STOPPED;
  }
  lastStoppedMs_ = millis();
}

void SafetyController::persistEStop(bool latched) {
  estopLatched_ = latched;
  g_safetyPrefs.putBool("estop", latched);
}

void SafetyController::raiseEvent(const char* name, const char* reason) {
  pendingEvent_ = true;
  pendingEventName_ = name;
  pendingEventReason_ = reason;
}

bool SafetyController::consumeDirtyEvent(const char** eventNameOut, const char** eventReasonOut) {
  if (!pendingEvent_) return false;
  pendingEvent_ = false;
  if (eventNameOut) *eventNameOut = pendingEventName_;
  if (eventReasonOut) *eventReasonOut = pendingEventReason_;
  return true;
}

void SafetyController::updateConfig(const AutomationConfig& cfg) {
  // Enforce local safety bounds even if cloud sends invalid values
  AutomationConfig safe = cfg;
  if (safe.start_below_pct < 5.0f) safe.start_below_pct = 5.0f;
  if (safe.stop_at_pct > 100.0f) safe.stop_at_pct = 100.0f;
  if (safe.stop_at_pct < safe.start_below_pct + 5.0f) {
    safe.stop_at_pct = min(100.0f, safe.start_below_pct + 10.0f);
  }
  if (safe.max_runtime_ms < 60000UL) safe.max_runtime_ms = 60000UL;
  if (safe.subnode_timeout_ms < 10000UL) safe.subnode_timeout_ms = 10000UL;
  cfg_ = safe;
}

void SafetyController::setRelay(bool on, uint32_t nowMs) {
  if (on && !relayOn_) {
    digitalWrite(relayPin_, HIGH);
    relayOn_ = true;
    runStartedMs_ = nowMs;
    state_ = PumpState::RUNNING;
    raiseEvent("pump_started", "relay_on");
  } else if (!on && relayOn_) {
    digitalWrite(relayPin_, LOW);
    relayOn_ = false;
    totalRunSec_ += (nowMs - runStartedMs_) / 1000UL;
    lastStoppedMs_ = nowMs;
    raiseEvent("pump_stopped", faultReason_);
  }
}

void SafetyController::onSubnodePacket(float distanceCm, float tdsPpm, float tempC,
                                       bool ultrasonicOk, bool tdsOk) {
  lastSubnodeMs_ = millis();
  subnodeEverSeen_ = true;
  ultrasonicOk_ = ultrasonicOk;
  tdsOk_ = tdsOk;
  tempC_ = tempC;
  if (tdsOk) tdsPpm_ = tdsPpm;

  if (ultrasonicOk) {
    AqTankReading reading = aq_compute_tank_reading(cfg_.tank, distanceCm);
    sensorValid_ = reading.valid;
    if (reading.valid) {
      levelPct_ = reading.level_pct;
      volumeL_ = reading.volume_liters;
      // Clear transient sensor fault once valid data resumes (never auto-clear E-STOP!)
      if (state_ == PumpState::FAULT && !estopLatched_) {
        state_ = PumpState::STOPPED;
        faultReason_ = "none";
        raiseEvent("sensor_recovered", "valid_reading_restored");
      }
    }
  } else {
    sensorValid_ = false;
  }
}

void SafetyController::tick(uint32_t nowMs) {
  // 1. Hardware E-STOP input always wins immediately
  if (digitalRead(estopPin_) == LOW) {
    if (!estopLatched_) {
      triggerEStop("hardware_estop_button");
    }
    setRelay(false, nowMs);
    return;
  }

  if (estopLatched_) {
    state_ = PumpState::ESTOP_LATCHED;
    setRelay(false, nowMs);
    return;
  }

  // 2. Subnode heartbeat watchdog (CRITICAL DISCONNECTION LOGIC)
  const bool subOnline = subnodeEverSeen_ && (nowMs - lastSubnodeMs_ <= cfg_.subnode_timeout_ms);
  if (!subOnline) {
    if (relayOn_ || state_ != PumpState::FAULT) {
      faultReason_ = "subnode_disconnected";
      state_ = PumpState::FAULT;
      setRelay(false, nowMs);
      raiseEvent("subnode_offline", "heartbeat_timeout");
    }
    return;
  }

  // 3. Sensor plausibility check
  if (!ultrasonicOk_ || !sensorValid_) {
    if (relayOn_ || state_ != PumpState::FAULT) {
      faultReason_ = "invalid_level_sensor";
      state_ = PumpState::FAULT;
      setRelay(false, nowMs);
      raiseEvent("sensor_fault", "invalid_ultrasonic_reading");
    }
    return;
  }

  // 4. Dry-run protection
  const bool dryRunOk = !cfg_.dry_run_protection || (digitalRead(dryRunPin_) == LOW);
  if (!dryRunOk && relayOn_) {
    faultReason_ = "dry_run_detected";
    state_ = PumpState::FAULT;
    setRelay(false, nowMs);
    raiseEvent("dry_run_fault", "source_water_absent");
    return;
  }

  // 5. Overflow cutoff (applies in BOTH Auto and Manual modes)
  if (relayOn_ && levelPct_ >= cfg_.stop_at_pct) {
    faultReason_ = "target_level_reached";
    setRelay(false, nowMs);
    state_ = PumpState::STOPPED;
    return;
  }

  // 6. Maximum runtime cutoff
  if (relayOn_ && (nowMs - runStartedMs_ >= cfg_.max_runtime_ms)) {
    faultReason_ = "max_runtime_exceeded";
    state_ = PumpState::FAULT;
    setRelay(false, nowMs);
    raiseEvent("max_runtime_fault", "pump_cutoff_exceeded");
    return;
  }

  // 7. Local-first automatic pump control
  if (mode_ == PumpMode::AUTO && cfg_.enabled && state_ != PumpState::FAULT) {
    const bool restedEnough = (nowMs - lastStoppedMs_ >= cfg_.min_rest_ms) || (totalRunSec_ == 0);
    if (!relayOn_ && levelPct_ <= cfg_.start_below_pct && dryRunOk && restedEnough) {
      faultReason_ = "auto_low_level";
      setRelay(true, nowMs);
    }
  }
}

bool SafetyController::requestManualStart(uint32_t nowMs, const char** reasonOut) {
  if (estopLatched_) {
    if (reasonOut) *reasonOut = "blocked_estop_latched";
    return false;
  }
  const bool subOnline = subnodeEverSeen_ && (nowMs - lastSubnodeMs_ <= cfg_.subnode_timeout_ms);
  if (!subOnline) {
    if (reasonOut) *reasonOut = "blocked_subnode_offline";
    return false;
  }
  if (!ultrasonicOk_ || !sensorValid_) {
    if (reasonOut) *reasonOut = "blocked_sensor_invalid";
    return false;
  }
  if (cfg_.dry_run_protection && digitalRead(dryRunPin_) != LOW) {
    if (reasonOut) *reasonOut = "blocked_dry_run";
    return false;
  }
  if (levelPct_ >= cfg_.stop_at_pct) {
    if (reasonOut) *reasonOut = "blocked_tank_full";
    return false;
  }
  mode_ = PumpMode::MANUAL;
  faultReason_ = "manual_start";
  setRelay(true, nowMs);
  if (reasonOut) *reasonOut = "started";
  return true;
}

void SafetyController::requestStop(const char* reason) {
  faultReason_ = reason;
  setRelay(false, millis());
  if (!estopLatched_ && state_ != PumpState::FAULT) {
    state_ = PumpState::STOPPED;
  }
}

void SafetyController::setMode(PumpMode mode) {
  mode_ = mode;
}

void SafetyController::triggerEStop(const char* reason) {
  persistEStop(true);
  faultReason_ = reason;
  state_ = PumpState::ESTOP_LATCHED;
  setRelay(false, millis());
  raiseEvent("estop_activated", reason);
}

bool SafetyController::clearEStop(uint32_t nowMs, const char** reasonOut) {
  if (digitalRead(estopPin_) == LOW) {
    if (reasonOut) *reasonOut = "physical_estop_still_pressed";
    return false;
  }
  const bool subOnline = subnodeEverSeen_ && (nowMs - lastSubnodeMs_ <= cfg_.subnode_timeout_ms);
  if (!subOnline || !sensorValid_) {
    if (reasonOut) *reasonOut = "sensor_not_healthy";
    return false;
  }
  persistEStop(false);
  state_ = PumpState::STOPPED;
  faultReason_ = "none";
  raiseEvent("estop_cleared", "authorized_reset");
  if (reasonOut) *reasonOut = "cleared";
  return true;
}

void SafetyController::enterSafeDecommission() {
  triggerEStop("device_decommissioned");
}

SafetySnapshot SafetyController::snapshot(uint32_t nowMs) const {
  SafetySnapshot s{};
  s.pump_state = state_;
  s.pump_mode = mode_;
  s.relay_on = relayOn_;
  s.estop_latched = estopLatched_;
  s.subnode_online = subnodeEverSeen_ && (nowMs - lastSubnodeMs_ <= cfg_.subnode_timeout_ms);
  s.sensor_valid = sensorValid_;
  s.dry_run_ok = !cfg_.dry_run_protection || (digitalRead(dryRunPin_) == LOW);
  s.level_pct = levelPct_;
  s.volume_l = volumeL_;
  s.tds_ppm = tdsPpm_;
  s.temp_c = tempC_;
  s.current_run_sec = relayOn_ ? ((nowMs - runStartedMs_) / 1000UL) : 0;
  s.total_run_sec = totalRunSec_ + s.current_run_sec;
  s.fault_reason = faultReason_;
  return s;
}
