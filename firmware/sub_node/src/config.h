#pragma once
#include <stdint.h>

// Sub Node Hardware Pinout (ESP32)
static constexpr int PIN_A02_RX         = 16;   // UART2 RX <- A02YYUW TX
static constexpr int PIN_A02_TX         = 17;   // UART2 TX -> A02YYUW RX (mode select)
static constexpr int PIN_TDS_ADC        = 34;   // ADC1_CH6 <- Analog TDS module
static constexpr int PIN_STATUS_LED     = 2;

// Timing
static constexpr uint32_t TELEMETRY_INTERVAL_MS = 3000;
static constexpr uint32_t HEARTBEAT_INTERVAL_MS = 5000;
static constexpr uint32_t WDT_TIMEOUT_SEC       = 10;

// A02YYUW sensor valid range (mm) — datasheet ~30 mm to 4500 mm
static constexpr uint16_t A02_MIN_MM = 30;
static constexpr uint16_t A02_MAX_MM = 4500;

// Default water temperature if no temp probe is fitted
static constexpr float DEFAULT_WATER_TEMP_C = 25.0f;

// Main Node MAC address for ESP-NOW pairing (replace with your Main Node MAC)
static constexpr uint8_t MAIN_NODE_MAC[6] = {0xAA, 0xBB, 0xCC, 0xDD, 0xEE, 0x01};
