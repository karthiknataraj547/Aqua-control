#include <Arduino.h>
#include <esp_idf_version.h>
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <Update.h>
#include <mbedtls/sha256.h>
#include <esp_now.h>
#include <esp_task_wdt.h>
#include <time.h>
#include "config.h"
#include "ca_cert.h"
#include "protocol.h"
#include "safety_controller.h"
#include "ble_provisioning.h"
#include "mqtt_client.h"

static SafetyController g_safety(PIN_RELAY_CONTACTOR, PIN_ESTOP_BUTTON, PIN_DRY_RUN_SWITCH);
static BleProvisioner g_ble;
static AquaMqttClient g_mqtt(DEVICE_HARDWARE_ID, g_safety);
static ProvisionedCreds g_creds{};

static uint32_t g_lastTelemetryMs = 0;
static uint32_t g_lastHeartbeatMs = 0;
static volatile bool g_pktPending = false;
static AqSensorPacket g_lastPkt{};

// ESP-NOW receive callback (supports both ESP32 Arduino Core 2.x and 3.x)
#if ESP_IDF_VERSION >= ESP_IDF_VERSION_VAL(5, 0, 0)
static void onEspNowRecv(const esp_now_recv_info_t* /*info*/, const uint8_t* data, int len) {
#else
static void onEspNowRecv(const uint8_t* /*mac*/, const uint8_t* data, int len) {
#endif
  if (len != sizeof(AqSensorPacket)) return;
  AqSensorPacket pkt{};
  memcpy(&pkt, data, sizeof(pkt));
  if (!aq_validate_packet(pkt)) return;
  g_lastPkt = pkt;
  g_pktPending = true;
}

static void connectWifi() {
  if (!g_creds.valid || strlen(g_creds.ssid) == 0) return;
  WiFi.mode(WIFI_STA);
  WiFi.begin(g_creds.ssid, g_creds.wifi_pass);
  Serial.printf("[MAIN] Connecting to Wi-Fi %s\n", g_creds.ssid);
}

void setup() {
  Serial.begin(115200);
  pinMode(PIN_STATUS_LED, OUTPUT);
  pinMode(PIN_PROVISION_BTN, INPUT_PULLUP);

  // 1. Safe output state FIRST before Wi-Fi/MQTT/BLE
  g_safety.begin();

  // 2. Load stored credentials or launch BLE provisioning
  const bool forceProv = (digitalRead(PIN_PROVISION_BTN) == LOW);
  if (forceProv || !BleProvisioner::loadStoredCreds(g_creds)) {
    Serial.println("[MAIN] Entering authenticated BLE provisioning mode");
    g_ble.begin(DEVICE_HARDWARE_ID, "AQC-POP-DEMO", BLE_PROVISION_TIMEOUT_MS);
  } else {
    connectWifi();
    configTime(0, 0, "pool.ntp.org", "time.nist.gov");
    g_mqtt.configure(
        strlen(g_creds.mqtt_host) ? g_creds.mqtt_host : DEFAULT_MQTT_HOST,
        DEFAULT_MQTT_PORT,
        g_creds.mqtt_user,
        g_creds.mqtt_pass,
        g_creds.hmac_key,
        strlen(AQUACONTROL_MQTT_CA_CERT_PEM) > 32 ? AQUACONTROL_MQTT_CA_CERT_PEM : nullptr);
  }

  // 3. Initialize ESP-NOW receiver for Sub Node packets
  if (esp_now_init() == ESP_OK) {
    esp_now_register_recv_cb(onEspNowRecv);
  } else {
    Serial.println("[MAIN] ESP-NOW init failed");
  }

  // 4. Hardware task watchdog (supports both ESP32 Arduino Core 2.x and 3.x)
#if ESP_IDF_VERSION >= ESP_IDF_VERSION_VAL(5, 0, 0)
  esp_task_wdt_config_t wdtCfg{};
  wdtCfg.timeout_ms = WDT_TIMEOUT_SEC * 1000UL;
  wdtCfg.trigger_panic = true;
  esp_task_wdt_reconfigure(&wdtCfg);
#else
  esp_task_wdt_init(WDT_TIMEOUT_SEC, true);
#endif
  esp_task_wdt_add(NULL);
  Serial.printf("[MAIN] Ready. FW=%s MAC=%s\n", FIRMWARE_VERSION, WiFi.macAddress().c_str());
}

void loop() {
  esp_task_wdt_reset();
  const uint32_t now = millis();

  // Handle BLE provisioning flow + timeout watchdog
  if (g_ble.isActive()) {
    ProvisionedCreds incoming{};
    if (g_ble.consumeCredentials(incoming)) {
      BleProvisioner::saveStoredCreds(incoming);
      g_creds = incoming;
      g_ble.stop();
      ESP.restart();
    } else if (g_ble.isTimedOut(now)) {
      Serial.println("[BLE] Provisioning timed out — stopping radio safely");
      g_ble.stop();
    }
  }

  // Process newly received ESP-NOW Sub Node packet
  if (g_pktPending) {
    g_pktPending = false;
    const AqSensorPacket pkt = g_lastPkt;
    const bool ultrasonicOk = (pkt.sensor_flags & FLAG_ULTRASONIC_OK) != 0;
    const bool tdsOk = (pkt.sensor_flags & FLAG_TDS_OK) != 0;
    g_safety.onSubnodePacket(
        pkt.distance_mm / 10.0f,
        pkt.tds_ppm_x10 / 10.0f,
        pkt.temp_c_x10 / 10.0f,
        ultrasonicOk,
        tdsOk);
  }

  // LOCAL-FIRST SAFETY TICK (runs regardless of Wi-Fi or MQTT status!)
  g_safety.tick(now);

  // Wi-Fi + MQTT servicing (non-blocking relative to safety logic)
  if (g_creds.valid && WiFi.status() == WL_CONNECTED) {
    if (g_mqtt.ensureConnected(now)) {
      g_mqtt.loop();
      const SafetySnapshot snap = g_safety.snapshot(now);

      const char* evName = nullptr;
      const char* evReason = nullptr;
      if (g_safety.consumeDirtyEvent(&evName, &evReason)) {
        g_mqtt.publishEvent(evName, evReason, snap.level_pct);
      }

      if (now - g_lastTelemetryMs >= TELEMETRY_PUBLISH_MS) {
        g_lastTelemetryMs = now;
        g_mqtt.publishTelemetry(snap, WiFi.RSSI(), -50, now / 1000UL);
      }
      if (now - g_lastHeartbeatMs >= HEARTBEAT_PUBLISH_MS) {
        g_lastHeartbeatMs = now;
        g_mqtt.publishHeartbeat(snap, WiFi.RSSI(), now / 1000UL, FIRMWARE_VERSION);
      }

      // Handle remote decommission / factory reset safely AFTER flushing ACK
      bool isFactoryReset = false;
      if (g_mqtt.consumeResetRequest(isFactoryReset)) {
        for (int i = 0; i < 10; ++i) {
          g_mqtt.loop();
          delay(40);
        }
        if (isFactoryReset) {
          Serial.println("[MAIN] Wiping stored Wi-Fi/MQTT credentials & rebooting into provisioning mode");
          BleProvisioner::clearStoredCreds();
          ESP.restart();
        }
      }

      // Handle HTTPS SHA-256 verified OTA firmware update
      String otaUrl, otaSha256;
      if (g_mqtt.consumeOtaRequest(otaUrl, otaSha256)) {
        Serial.printf("[OTA] Starting verified download: %s\n", otaUrl.c_str());
        WiFiClientSecure client;
        if (strlen(AQUACONTROL_MQTT_CA_CERT_PEM) > 32) {
          client.setCACert(AQUACONTROL_MQTT_CA_CERT_PEM);
        } else {
          client.setInsecure();
        }
        HTTPClient http;
        if (http.begin(client, otaUrl) && http.GET() == HTTP_CODE_OK) {
          const int len = http.getSize();
          if (len > 0 && Update.begin(len)) {
            mbedtls_sha256_context shaCtx;
            mbedtls_sha256_init(&shaCtx);
            mbedtls_sha256_starts(&shaCtx, 0);
            WiFiClient* stream = http.getStreamPtr();
            uint8_t buf[1024];
            size_t written = 0;
            while (http.connected() && (written < static_cast<size_t>(len))) {
              esp_task_wdt_reset();
              size_t avail = stream->available();
              if (avail) {
                int c = stream->readBytes(buf, min(avail, sizeof(buf)));
                if (c > 0) {
                  mbedtls_sha256_update(&shaCtx, buf, c);
                  Update.write(buf, c);
                  written += c;
                }
              } else {
                delay(10);
              }
            }
            uint8_t digest[32];
            mbedtls_sha256_finish(&shaCtx, digest);
            mbedtls_sha256_free(&shaCtx);
            char hex[65];
            for (int i = 0; i < 32; ++i) sprintf(hex + i * 2, "%02x", digest[i]);
            hex[64] = '\0';

            if (otaSha256.equalsIgnoreCase(hex) && Update.end(true)) {
              Serial.println("[OTA] Verified & flashed successfully — rebooting");
              g_mqtt.publishEvent("ota_success", hex, snap.level_pct);
              delay(400);
              ESP.restart();
            } else {
              Serial.println("[OTA] SHA-256 mismatch or Update.end failed — aborting");
              Update.abort();
              g_mqtt.publishEvent("ota_failed", "checksum_mismatch", snap.level_pct);
            }
          }
        }
        http.end();
      }
    }
  }

  digitalWrite(PIN_STATUS_LED, g_safety.snapshot(now).relay_on ? HIGH : LOW);
  delay(20);
}
