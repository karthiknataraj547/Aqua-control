#pragma once
#include <stdint.h>

// Hardware Identity (burn uniquely per device during factory provisioning)
#define DEVICE_HARDWARE_ID     "AQC-MAIN-0001"
#define FIRMWARE_VERSION       "2.4.1"

// GPIO Pinout (Main Node — drives motor contactor via opto-isolated relay)
static constexpr int PIN_RELAY_CONTACTOR = 26;  // HIGH = energize contactor coil
static constexpr int PIN_ESTOP_BUTTON    = 27;  // INPUT_PULLUP, LOW = physical E-STOP pressed
static constexpr int PIN_DRY_RUN_SWITCH  = 14;  // INPUT_PULLUP, LOW = water source present
static constexpr int PIN_PROVISION_BTN   = 12;  // INPUT_PULLUP, hold 5s for BLE provisioning
static constexpr int PIN_STATUS_LED      = 2;

// Safety Timing Defaults (synced from cloud automation_rules, clamped locally)
static constexpr uint32_t DEFAULT_SUBNODE_TIMEOUT_MS = 30000;
static constexpr uint32_t DEFAULT_MAX_RUNTIME_MS     = 45UL * 60UL * 1000UL;
static constexpr uint32_t DEFAULT_MIN_REST_MS        = 15UL * 60UL * 1000UL;
static constexpr uint32_t TELEMETRY_PUBLISH_MS       = 5000;
static constexpr uint32_t HEARTBEAT_PUBLISH_MS       = 15000;
static constexpr uint32_t BLE_PROVISION_TIMEOUT_MS   = 180000; // 3 min watchdog
static constexpr uint32_t WDT_TIMEOUT_SEC            = 12;

// MQTT Broker Defaults (overridden by provisioned NVS values)
#define DEFAULT_MQTT_HOST      "mqtt.aquacontrol.local"
static constexpr uint16_t DEFAULT_MQTT_PORT = 8883;

// Paired Sub Node MAC
static constexpr uint8_t SUBNODE_PEER_MAC[6] = {0xAA, 0xBB, 0xCC, 0xDD, 0xEE, 0x11};
