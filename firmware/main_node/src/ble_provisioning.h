#pragma once
#include <Arduino.h>

// =============================================================================
// Authenticated BLE Provisioning Service (NimBLE)
// Accepts JSON Wi-Fi/MQTT credentials ONLY after verifying Proof-of-Possession
// (PoP) token to prevent unauthorized nearby claiming.
// Includes automatic timeout watchdog.
// =============================================================================

struct ProvisionedCreds {
  char ssid[64];
  char wifi_pass[64];
  char mqtt_host[128];
  char mqtt_user[64];
  char mqtt_pass[96];
  char hmac_key[96];
  bool valid = false;
};

class BleProvisioner {
 public:
  void begin(const char* deviceId, const char* popCode, uint32_t timeoutMs);
  void stop();
  bool isActive() const { return active_; }
  bool isTimedOut(uint32_t nowMs) const;
  bool consumeCredentials(ProvisionedCreds& out);

  static bool loadStoredCreds(ProvisionedCreds& out);
  static void saveStoredCreds(const ProvisionedCreds& creds);
  static void clearStoredCreds();

 private:
  bool active_ = false;
  uint32_t startedMs_ = 0;
  uint32_t timeoutMs_ = 180000;
};
