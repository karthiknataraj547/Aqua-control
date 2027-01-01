#include "ota_manager.h"
#include <HTTPClient.h>
#include <Update.h>
#include <WiFi.h>
#include <esp_ota_ops.h>
#include <mbedtls/sha256.h>

bool OtaManager::canStartOta(bool pumpRunning, bool estopLatched, bool wifiConnected) {
  if (!wifiConnected) return false;
  if (pumpRunning) return false;    // Never flash while motor is running
  if (estopLatched) return false;   // Never flash while emergency stop is latched
  return true;
}

void OtaManager::reportStage(
    const String& progressEndpoint,
    const String& ddId,
    const String& authToken,
    const String& stage,
    int pct,
    size_t downloaded,
    const String& message) {
  if (progressEndpoint.isEmpty() || WiFi.status() != WL_CONNECTED) return;
  HTTPClient http;
  http.begin(progressEndpoint);
  http.addHeader("Content-Type", "application/json");
  if (!authToken.isEmpty()) http.addHeader("x-ota-token", authToken);

  String payload = String("{\"deploymentDeviceId\":\"") + ddId +
                   "\",\"stage\":\"" + stage +
                   "\",\"progressPct\":" + String(pct) +
                   ",\"downloadedBytes\":" + String(downloaded) +
                   ",\"message\":\"" + message + "\"}";
  http.POST(payload);
  http.end();
}

bool OtaManager::executeMainNodeOta(
    const OtaRequest& req,
    bool pumpRunning,
    bool estopLatched,
    const String& progressEndpoint) {
  if (!canStartOta(pumpRunning, estopLatched, WiFi.status() == WL_CONNECTED)) {
    reportStage(progressEndpoint, req.deploymentDeviceId, req.authToken, "preparing", 0, 0,
                "Deferred: pump running or unsafe state");
    return false;
  }

  reportStage(progressEndpoint, req.deploymentDeviceId, req.authToken, "preparing", 5, 0,
              "Preparing inactive OTA partition");

  HTTPClient http;
  http.begin(req.downloadUrl);
  http.setFollowRedirects(HTTPC_STRICT_FOLLOW_REDIRECTS);
  int code = http.GET();
  if (code != HTTP_CODE_OK) {
    reportStage(progressEndpoint, req.deploymentDeviceId, req.authToken, "failed", 0, 0,
                "HTTP download failed: " + String(code));
    http.end();
    return false;
  }

  int contentLen = http.getSize();
  if (contentLen <= 0 || !Update.begin(contentLen, U_FLASH)) {
    reportStage(progressEndpoint, req.deploymentDeviceId, req.authToken, "failed", 0, 0,
                "Insufficient OTA partition space");
    http.end();
    return false;
  }

  mbedtls_sha256_context shaCtx;
  mbedtls_sha256_init(&shaCtx);
  mbedtls_sha256_starts(&shaCtx, 0);

  WiFiClient* stream = http.getStreamPtr();
  uint8_t buf[1024];
  size_t total = 0;
  int lastReportedPct = -1;

  while (http.connected() && (total < static_cast<size_t>(contentLen))) {
    size_t avail = stream->available();
    if (!avail) {
      delay(10);
      continue;
    }
    int readBytes = stream->readBytes(buf, avail > sizeof(buf) ? sizeof(buf) : avail);
    if (readBytes <= 0) continue;
    mbedtls_sha256_update(&shaCtx, buf, readBytes);
    if (Update.write(buf, readBytes) != static_cast<size_t>(readBytes)) {
      Update.abort();
      mbedtls_sha256_free(&shaCtx);
      reportStage(progressEndpoint, req.deploymentDeviceId, req.authToken, "failed", 0, total,
                  "Flash write failed");
      http.end();
      return false;
    }
    total += readBytes;
    int pct = 10 + (total * 60) / contentLen;
    if (pct >= lastReportedPct + 10) {
      lastReportedPct = pct;
      reportStage(progressEndpoint, req.deploymentDeviceId, req.authToken, "downloading", pct, total,
                  "Downloading firmware");
    }
  }
  http.end();

  uint8_t hash[32];
  mbedtls_sha256_finish(&shaCtx, hash);
  mbedtls_sha256_free(&shaCtx);

  char hex[65];
  for (int i = 0; i < 32; i++) sprintf(hex + i * 2, "%02x", hash[i]);
  hex[64] = '\0';

  reportStage(progressEndpoint, req.deploymentDeviceId, req.authToken, "verifying", 78, total,
              "Verifying SHA-256 checksum");

  if (!req.expectedSha256.isEmpty() && !req.expectedSha256.equalsIgnoreCase(String(hex))) {
    Update.abort();
    reportStage(progressEndpoint, req.deploymentDeviceId, req.authToken, "failed", 0, total,
                "SHA-256 mismatch — aborted safely");
    return false;
  }

  reportStage(progressEndpoint, req.deploymentDeviceId, req.authToken, "installing", 88, total,
              "Finalizing OTA partition");

  if (!Update.end(true)) {
    reportStage(progressEndpoint, req.deploymentDeviceId, req.authToken, "failed", 0, total,
                "Update finalize error");
    return false;
  }

  reportStage(progressEndpoint, req.deploymentDeviceId, req.authToken, "rebooting", 95, total,
              "Rebooting into new firmware");
  delay(400);
  ESP.restart();
  return true;
}

void OtaManager::confirmBootHealth() {
  const esp_partition_t* running = esp_ota_get_running_partition();
  esp_ota_img_states_t state;
  if (esp_ota_get_state_partition(running, &state) == ESP_OK) {
    if (state == ESP_OTA_IMG_PENDING_VERIFY) {
      esp_ota_mark_app_valid_cancel_rollback();
    }
  }
}
