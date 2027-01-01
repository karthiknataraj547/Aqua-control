#pragma once
#include <Arduino.h>

/**
 * AquaControl Safe Dual-Node OTA Manager (ESP32)
 * - Blocks installation whenever pump is running or E-STOP is latched
 * - Verifies SHA-256 checksum before switching active OTA partition
 * - Confirms firmware valid ONLY after post-reboot startup health checks
 * - Supports Subnode-first ordering for two-node safety
 */
struct OtaRequest {
  String deploymentDeviceId;
  String downloadUrl;
  String expectedSha256;
  String targetVersion;
  bool isSubnode;
  String authToken;
};

class OtaManager {
public:
  // Checks pump & safety preconditions before allowing flash writes
  static bool canStartOta(bool pumpRunning, bool estopLatched, bool wifiConnected);

  // Downloads, verifies SHA-256, writes to inactive OTA partition, and triggers reboot
  static bool executeMainNodeOta(
      const OtaRequest& req,
      bool pumpRunning,
      bool estopLatched,
      const String& progressEndpoint);

  // Call after boot once Wi-Fi/MQTT/sensor self-checks pass to cancel automatic rollback
  static void confirmBootHealth();

private:
  static void reportStage(
      const String& progressEndpoint,
      const String& ddId,
      const String& authToken,
      const String& stage,
      int pct,
      size_t downloaded,
      const String& message);
};
