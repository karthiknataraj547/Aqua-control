#pragma once
#include <Arduino.h>
#include <WiFiClientSecure.h>
#include <PubSubClient.h>
#include "safety_controller.h"

// =============================================================================
// Secure MQTT over TLS Client (QoS 1, LWT, Signed Commands, Replay Protection)
// =============================================================================

class AquaMqttClient {
 public:
  AquaMqttClient(const char* deviceId, SafetyController& safety);
  void configure(const char* host, uint16_t port, const char* username,
                 const char* password, const char* hmacKey, const char* caCertPem = nullptr);
  bool ensureConnected(uint32_t nowMs);
  void loop();
  bool isConnected();

  void publishTelemetry(const SafetySnapshot& snap, int wifiRssi, int espnowRssi, uint32_t uptimeSec);
  void publishHeartbeat(const SafetySnapshot& snap, int wifiRssi, uint32_t uptimeSec, const char* fwVersion);
  void publishEvent(const char* eventName, const char* reason, float levelPct);
  void publishAck(const char* commandId, bool ok, const char* message);

  // Consumed by main loop so credential wipe / OTA execute safely outside MQTT callback
  bool consumeResetRequest(bool& factoryResetOut);
  bool consumeOtaRequest(String& urlOut, String& sha256Out);

 private:
  void handleMessage(char* topic, uint8_t* payload, unsigned int length);
  bool verifyHmac(const char* canonical, const char* hexSignature);
  bool isDuplicateCommand(const char* commandId);
  void rememberCommand(const char* commandId);

  char deviceId_[48];
  SafetyController& safety_;
  WiFiClientSecure tls_;
  PubSubClient mqtt_;

  String host_;
  uint16_t port_ = 8883;
  String user_;
  String pass_;
  String hmacKey_;
  uint32_t lastReconnectAttemptMs_ = 0;

  static constexpr int DEDUPE_RING = 16;
  String recentCmdIds_[DEDUPE_RING];
  int recentCmdHead_ = 0;

  bool pendingReset_ = false;
  bool pendingFactoryReset_ = false;
  bool pendingOta_ = false;
  String pendingOtaUrl_;
  String pendingOtaSha256_;
};
