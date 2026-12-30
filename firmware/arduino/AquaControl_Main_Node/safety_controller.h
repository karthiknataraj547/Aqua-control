#pragma once
#include <stdint.h>
#include "tank_math.h"

enum class PumpMode : uint8_t { AUTO = 0, MANUAL = 1 };
enum class PumpState : uint8_t { STOPPED = 0, RUNNING = 1, FAULT = 2, ESTOP_LATCHED = 3 };

struct AutomationConfig {
  bool     enabled = true;
  float    start_below_pct = 25.0f;
  float    stop_at_pct = 90.0f;
  uint32_t max_runtime_ms = 45UL * 60UL * 1000UL;
  uint32_t min_rest_ms = 15UL * 60UL * 1000UL;
  uint32_t subnode_timeout_ms = 30000;
  bool     dry_run_protection = true;
  AqTankConfig tank{TANK_CYLINDRICAL, 2000.0f, 160.0f, 126.0f, 0.0f, 0.0f, 165.0f, 15.0f};
};

struct SafetySnapshot {
  PumpState pump_state = PumpState::STOPPED;
  PumpMode  pump_mode = PumpMode::AUTO;
  bool      relay_on = false;
  bool      estop_latched = false;
  bool      subnode_online = false;
  bool      sensor_valid = false;
  bool      dry_run_ok = true;
  float     level_pct = 0.0f;
  float     volume_l = 0.0f;
  float     tds_ppm = 0.0f;
  float     temp_c = 25.0f;
  uint32_t  current_run_sec = 0;
  uint32_t  total_run_sec = 0;
  const char* fault_reason = "none";
};

class SafetyController {
 public:
  SafetyController(int relayPin, int estopPin, int dryRunPin);
  void begin();

  void updateConfig(const AutomationConfig& cfg);
  void onSubnodePacket(float distanceCm, float tdsPpm, float tempC, bool ultrasonicOk, bool tdsOk);
  void tick(uint32_t nowMs);

  // Command API (returns true if accepted, false if blocked by safety interlock)
  bool requestManualStart(uint32_t nowMs, const char** reasonOut);
  void requestStop(const char* reason);
  void setMode(PumpMode mode);
  void triggerEStop(const char* reason);
  bool clearEStop(uint32_t nowMs, const char** reasonOut);
  void enterSafeDecommission();

  SafetySnapshot snapshot(uint32_t nowMs) const;
  bool consumeDirtyEvent(const char** eventNameOut, const char** eventReasonOut);

 private:
  void setRelay(bool on, uint32_t nowMs);
  void persistEStop(bool latched);
  void raiseEvent(const char* name, const char* reason);

  int relayPin_;
  int estopPin_;
  int dryRunPin_;

  AutomationConfig cfg_{};
  PumpState state_ = PumpState::STOPPED;
  PumpMode  mode_ = PumpMode::AUTO;
  bool relayOn_ = false;
  bool estopLatched_ = false;

  uint32_t lastSubnodeMs_ = 0;
  bool subnodeEverSeen_ = false;
  bool ultrasonicOk_ = false;
  bool tdsOk_ = false;
  bool sensorValid_ = false;
  float levelPct_ = 0.0f;
  float volumeL_ = 0.0f;
  float tdsPpm_ = 0.0f;
  float tempC_ = 25.0f;

  uint32_t runStartedMs_ = 0;
  uint32_t lastStoppedMs_ = 0;
  uint32_t totalRunSec_ = 0;
  const char* faultReason_ = "none";

  bool pendingEvent_ = false;
  const char* pendingEventName_ = "";
  const char* pendingEventReason_ = "";
};
