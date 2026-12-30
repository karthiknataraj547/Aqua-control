#include "mqtt_client.h"
#include <ArduinoJson.h>
#include <mbedtls/md.h>
#include <time.h>

static AquaMqttClient* g_instance = nullptr;

AquaMqttClient::AquaMqttClient(const char* deviceId, SafetyController& safety)
    : safety_(safety), mqtt_(tls_) {
  strlcpy(deviceId_, deviceId, sizeof(deviceId_));
  g_instance = this;
}

void AquaMqttClient::configure(const char* host, uint16_t port, const char* username,
                               const char* password, const char* hmacKey, const char* caCertPem) {
  host_ = host;
  port_ = port;
  user_ = username;
  pass_ = password;
  hmacKey_ = hmacKey;

  if (caCertPem && strlen(caCertPem) > 0) {
    tls_.setCACert(caCertPem);
  } else {
    // Production: always pin your CA certificate!
    tls_.setInsecure();
  }

  mqtt_.setServer(host_.c_str(), port_);
  mqtt_.setBufferSize(1536);
  mqtt_.setCallback([this](char* topic, uint8_t* payload, unsigned int len) {
    this->handleMessage(topic, payload, len);
  });
}

bool AquaMqttClient::ensureConnected(uint32_t nowMs) {
  if (mqtt_.connected()) return true;
  if (nowMs - lastReconnectAttemptMs_ < 5000) return false;
  lastReconnectAttemptMs_ = nowMs;

  String statusTopic = String("devices/") + deviceId_ + "/status";
  String cmdTopic = String("devices/") + deviceId_ + "/commands";
  String cfgTopic = String("devices/") + deviceId_ + "/config";

  const bool connected = mqtt_.connect(
      deviceId_, user_.c_str(), pass_.c_str(),
      statusTopic.c_str(), 1, true, "{\"online\":false,\"reason\":\"lwt_disconnect\"}");

  if (connected) {
    mqtt_.publish(statusTopic.c_str(), "{\"online\":true}", true);
    mqtt_.subscribe(cmdTopic.c_str(), 1);
    mqtt_.subscribe(cfgTopic.c_str(), 1);
    Serial.println("[MQTT] Connected over TLS");
  }
  return connected;
}

void AquaMqttClient::loop() {
  if (mqtt_.connected()) mqtt_.loop();
}

bool AquaMqttClient::isConnected() {
  return mqtt_.connected();
}

bool AquaMqttClient::verifyHmac(const char* canonical, const char* hexSignature) {
  if (hmacKey_.isEmpty() || !hexSignature || strlen(hexSignature) != 64) return false;

  uint8_t digest[32];
  mbedtls_md_context_t ctx;
  mbedtls_md_init(&ctx);
  mbedtls_md_setup(&ctx, mbedtls_md_info_from_type(MBEDTLS_MD_SHA256), 1);
  mbedtls_md_hmac_starts(&ctx, reinterpret_cast<const uint8_t*>(hmacKey_.c_str()), hmacKey_.length());
  mbedtls_md_hmac_update(&ctx, reinterpret_cast<const uint8_t*>(canonical), strlen(canonical));
  mbedtls_md_hmac_finish(&ctx, digest);
  mbedtls_md_free(&ctx);

  char hex[65];
  for (int i = 0; i < 32; ++i) sprintf(hex + i * 2, "%02x", digest[i]);
  hex[64] = '\0';

  // Constant-time compare
  uint8_t diff = 0;
  for (int i = 0; i < 64; ++i) diff |= (hex[i] ^ hexSignature[i]);
  return diff == 0;
}

bool AquaMqttClient::isDuplicateCommand(const char* commandId) {
  for (int i = 0; i < DEDUPE_RING; ++i) {
    if (recentCmdIds_[i] == commandId) return true;
  }
  return false;
}

void AquaMqttClient::rememberCommand(const char* commandId) {
  recentCmdIds_[recentCmdHead_] = commandId;
  recentCmdHead_ = (recentCmdHead_ + 1) % DEDUPE_RING;
}

void AquaMqttClient::handleMessage(char* topic, uint8_t* payload, unsigned int length) {
  JsonDocument doc;
  if (deserializeJson(doc, payload, length) != DeserializationError::Ok) {
    return;
  }

  String t(topic);
  if (t.endsWith("/config")) {
    AutomationConfig cfg{};
    cfg.enabled = doc["enabled"] | true;
    cfg.start_below_pct = doc["start_below_pct"] | 25.0f;
    cfg.stop_at_pct = doc["stop_at_pct"] | 90.0f;
    cfg.max_runtime_ms = (doc["max_pump_runtime_min"] | 45UL) * 60UL * 1000UL;
    cfg.min_rest_ms = (doc["min_rest_time_min"] | 15UL) * 60UL * 1000UL;
    cfg.subnode_timeout_ms = (doc["subnode_timeout_sec"] | 30UL) * 1000UL;
    cfg.dry_run_protection = doc["dry_run_protection"] | true;
    safety_.updateConfig(cfg);
    return;
  }

  if (!t.endsWith("/commands")) return;

  const char* cmdId = doc["command_id"] | "";
  const char* cmdType = doc["command_type"] | "";
  const long long expiresAt = doc["expires_at_ms"] | 0LL;
  const char* sig = doc["signature"] | "";

  if (strlen(cmdId) == 0 || isDuplicateCommand(cmdId)) return;

  // Expiration check against SNTP wall clock (if synced)
  time_t nowSec = time(nullptr);
  if (nowSec > 1700000000 && expiresAt > 0 && static_cast<long long>(nowSec) * 1000LL > expiresAt) {
    publishAck(cmdId, false, "command_expired");
    return;
  }

  // Canonical string verified identically on the Next.js backend:
  // `${command_id}|${command_type}|${expires_at_ms}`
  String canonical = String(cmdId) + "|" + cmdType + "|" + String(expiresAt);
  if (!verifyHmac(canonical.c_str(), sig)) {
    publishAck(cmdId, false, "invalid_signature");
    return;
  }
  rememberCommand(cmdId);

  const uint32_t nowMs = millis();
  if (strcmp(cmdType, "pump_on") == 0) {
    const char* reason = "";
    const bool ok = safety_.requestManualStart(nowMs, &reason);
    publishAck(cmdId, ok, reason);
  } else if (strcmp(cmdType, "pump_off") == 0) {
    safety_.requestStop("remote_pump_off");
    publishAck(cmdId, true, "stopped");
  } else if (strcmp(cmdType, "set_mode") == 0) {
    const char* mode = doc["payload"]["mode"] | "auto";
    safety_.setMode(strcmp(mode, "manual") == 0 ? PumpMode::MANUAL : PumpMode::AUTO);
    publishAck(cmdId, true, mode);
  } else if (strcmp(cmdType, "estop") == 0) {
    safety_.triggerEStop("remote_estop");
    publishAck(cmdId, true, "estop_latched");
  } else if (strcmp(cmdType, "clear_estop") == 0) {
    const char* reason = "";
    const bool ok = safety_.clearEStop(nowMs, &reason);
    publishAck(cmdId, ok, reason);
  } else if (strcmp(cmdType, "ota_update") == 0) {
    const char* url = doc["payload"]["binary_url"] | "";
    const char* sha = doc["payload"]["sha256_checksum"] | "";
    if (strncmp(url, "https://", 8) != 0 || strlen(sha) != 64) {
      publishAck(cmdId, false, "invalid_ota_metadata");
    } else {
      safety_.requestStop("ota_update_safe_stop");
      pendingOtaUrl_ = url;
      pendingOtaSha256_ = sha;
      pendingOta_ = true;
      publishAck(cmdId, true, "ota_scheduled");
    }
  } else if (strcmp(cmdType, "decommission") == 0 || strcmp(cmdType, "factory_reset") == 0) {
    safety_.enterSafeDecommission();
    pendingReset_ = true;
    pendingFactoryReset_ = (strcmp(cmdType, "factory_reset") == 0);
    publishAck(cmdId, true, pendingFactoryReset_ ? "factory_reset_scheduled" : "decommissioned_safe_state");
  } else {
    publishAck(cmdId, false, "unknown_command");
  }
}

void AquaMqttClient::publishTelemetry(const SafetySnapshot& snap, int wifiRssi, int espnowRssi, uint32_t uptimeSec) {
  if (!mqtt_.connected()) return;
  JsonDocument doc;
  doc["water_level_pct"] = snap.level_pct;
  doc["water_volume_l"] = snap.volume_l;
  doc["tds_ppm"] = snap.tds_ppm;
  doc["temperature_c"] = snap.temp_c;
  doc["pump_running"] = snap.relay_on;
  doc["pump_mode"] = (snap.pump_mode == PumpMode::AUTO) ? "auto" : "manual";
  doc["estop_latched"] = snap.estop_latched;
  doc["sub_online"] = snap.subnode_online;
  doc["sensor_health_ok"] = snap.sensor_valid;
  doc["wifi_rssi_dbm"] = wifiRssi;
  doc["espnow_rssi_dbm"] = espnowRssi;
  doc["uptime_sec"] = uptimeSec;
  doc["fault_reason"] = snap.fault_reason;

  String out;
  serializeJson(doc, out);
  String topic = String("devices/") + deviceId_ + "/telemetry";
  mqtt_.publish(topic.c_str(), out.c_str(), false);
}

void AquaMqttClient::publishHeartbeat(const SafetySnapshot& snap, int wifiRssi, uint32_t uptimeSec, const char* fwVersion) {
  if (!mqtt_.connected()) return;
  JsonDocument doc;
  doc["fw_version"] = fwVersion;
  doc["main_online"] = true;
  doc["sub_online"] = snap.subnode_online;
  doc["wifi_rssi_dbm"] = wifiRssi;
  doc["uptime_sec"] = uptimeSec;
  doc["estop_latched"] = snap.estop_latched;
  String out;
  serializeJson(doc, out);
  String topic = String("devices/") + deviceId_ + "/heartbeat";
  mqtt_.publish(topic.c_str(), out.c_str(), false);
}

void AquaMqttClient::publishEvent(const char* eventName, const char* reason, float levelPct) {
  if (!mqtt_.connected()) return;
  JsonDocument doc;
  doc["event"] = eventName;
  doc["reason"] = reason;
  doc["water_level_pct"] = levelPct;
  String out;
  serializeJson(doc, out);
  String topic = String("devices/") + deviceId_ + "/events";
  mqtt_.publish(topic.c_str(), out.c_str(), false);
}

void AquaMqttClient::publishAck(const char* commandId, bool ok, const char* message) {
  if (!mqtt_.connected()) return;
  JsonDocument doc;
  doc["command_id"] = commandId;
  doc["ok"] = ok;
  doc["message"] = message;
  String out;
  serializeJson(doc, out);
  String topic = String("devices/") + deviceId_ + "/ack";
  mqtt_.publish(topic.c_str(), out.c_str(), false);
}

bool AquaMqttClient::consumeResetRequest(bool& factoryResetOut) {
  if (!pendingReset_) return false;
  pendingReset_ = false;
  factoryResetOut = pendingFactoryReset_;
  pendingFactoryReset_ = false;
  return true;
}

bool AquaMqttClient::consumeOtaRequest(String& urlOut, String& sha256Out) {
  if (!pendingOta_) return false;
  pendingOta_ = false;
  urlOut = pendingOtaUrl_;
  sha256Out = pendingOtaSha256_;
  pendingOtaUrl_ = "";
  pendingOtaSha256_ = "";
  return true;
}
