#include <Arduino.h>
#include <esp_idf_version.h>
#include <WiFi.h>
#include <esp_now.h>
#include <esp_task_wdt.h>
#include "config.h"
#include "protocol.h"
#include "a02yyuw_sensor.h"
#include "tds_sensor.h"

A02YYUWSensor ultrasonic(Serial2, PIN_A02_RX, PIN_A02_TX, A02_MIN_MM, A02_MAX_MM);
TdsSensor tdsSensor(PIN_TDS_ADC);

static uint32_t g_seq = 0;
static uint32_t g_lastTelemetryMs = 0;
static uint32_t g_lastHeartbeatMs = 0;
static volatile bool g_lastTxOk = false;

#if ESP_IDF_VERSION >= ESP_IDF_VERSION_VAL(5, 5, 0)
static void onDataSent(const wifi_tx_info_t* /*info*/, esp_now_send_status_t status) {
#else
static void onDataSent(const uint8_t* /*mac*/, esp_now_send_status_t status) {
#endif
  g_lastTxOk = (status == ESP_NOW_SEND_SUCCESS);
}

static bool sendPacket(AqPacketType type, uint16_t distMm, float tdsPpm, float tempC, uint8_t flags) {
  AqSensorPacket pkt{};
  pkt.magic = AQC_MAGIC;
  pkt.version = AQC_PROTOCOL_VERSION;
  pkt.type = static_cast<uint8_t>(type);
  pkt.seq = ++g_seq;
  pkt.distance_mm = distMm;
  pkt.tds_ppm_x10 = static_cast<uint16_t>(constrain(tdsPpm * 10.0f, 0.0f, 65000.0f));
  pkt.temp_c_x10 = static_cast<int16_t>(tempC * 10.0f);
  pkt.supply_mv = 5000; // Replace with ADC divider measurement for battery builds
  pkt.sensor_flags = flags;
  pkt.uptime_sec = millis() / 1000UL;
  pkt.crc16 = aq_crc16(reinterpret_cast<const uint8_t*>(&pkt), sizeof(AqSensorPacket) - sizeof(pkt.crc16));

  esp_err_t res = esp_now_send(MAIN_NODE_MAC, reinterpret_cast<const uint8_t*>(&pkt), sizeof(pkt));
  return res == ESP_OK;
}

void setup() {
  Serial.begin(115200);
  pinMode(PIN_STATUS_LED, OUTPUT);
  digitalWrite(PIN_STATUS_LED, LOW);

  ultrasonic.begin();
  tdsSensor.begin();

  WiFi.mode(WIFI_STA);
  WiFi.disconnect();

  if (esp_now_init() != ESP_OK) {
    Serial.println("[SUB] ESP-NOW init failed, rebooting...");
    delay(2000);
    ESP.restart();
  }
  esp_now_register_send_cb(onDataSent);

  esp_now_peer_info_t peerInfo{};
  memcpy(peerInfo.peer_addr, MAIN_NODE_MAC, 6);
  peerInfo.channel = 0; // Follow current channel
  peerInfo.encrypt = false; // Enable LMK encryption in production provisioning
  if (esp_now_add_peer(&peerInfo) != ESP_OK) {
    Serial.println("[SUB] Failed to register Main Node peer");
  }

#if ESP_IDF_VERSION >= ESP_IDF_VERSION_VAL(5, 0, 0)
  esp_task_wdt_config_t wdtCfg{};
  wdtCfg.timeout_ms = WDT_TIMEOUT_SEC * 1000UL;
  wdtCfg.trigger_panic = true;
  esp_task_wdt_reconfigure(&wdtCfg);
#else
  esp_task_wdt_init(WDT_TIMEOUT_SEC, true);
#endif
  esp_task_wdt_add(NULL);
  Serial.printf("[SUB] Ready. MAC=%s\n", WiFi.macAddress().c_str());
}

void loop() {
  esp_task_wdt_reset();
  const uint32_t now = millis();

  if (now - g_lastTelemetryMs >= TELEMETRY_INTERVAL_MS) {
    g_lastTelemetryMs = now;
    uint16_t distMm = 0;
    bool outOfRange = false;
    float tdsPpm = 0.0f;
    uint8_t flags = 0;

    if (ultrasonic.readDistanceMm(distMm, outOfRange)) {
      flags |= FLAG_ULTRASONIC_OK;
    } else if (outOfRange) {
      flags |= FLAG_OUT_OF_RANGE;
    }

    if (tdsSensor.readPpm(DEFAULT_WATER_TEMP_C, tdsPpm)) {
      flags |= FLAG_TDS_OK;
    }

    const bool ok = sendPacket(PKT_SENSOR_TELEMETRY, distMm, tdsPpm, DEFAULT_WATER_TEMP_C, flags);
    digitalWrite(PIN_STATUS_LED, ok ? HIGH : LOW);
    Serial.printf("[SUB] TX seq=%lu dist=%umm tds=%.1fppm flags=0x%02X ok=%d\n",
                  static_cast<unsigned long>(g_seq), distMm, tdsPpm, flags, ok ? 1 : 0);
  } else if (now - g_lastHeartbeatMs >= HEARTBEAT_INTERVAL_MS) {
    g_lastHeartbeatMs = now;
    sendPacket(PKT_HEARTBEAT, 0, 0.0f, DEFAULT_WATER_TEMP_C, 0);
  }

  delay(20);
}
