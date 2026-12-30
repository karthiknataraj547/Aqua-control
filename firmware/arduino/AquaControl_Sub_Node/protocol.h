#pragma once
#include <stdint.h>
#include <stddef.h>

// =============================================================================
// AquaControl ESP-NOW Binary Wire Protocol (v1)
// Shared between Main Node (ESP32) and Sub Node (ESP32).
// =============================================================================

static constexpr uint16_t AQC_MAGIC = 0xAC10;
static constexpr uint8_t  AQC_PROTOCOL_VERSION = 1;

enum AqPacketType : uint8_t {
  PKT_SENSOR_TELEMETRY = 0x01,
  PKT_HEARTBEAT        = 0x02,
  PKT_ACK              = 0x03,
};

// Sensor health bitmask
enum AqSensorFlags : uint8_t {
  FLAG_ULTRASONIC_OK   = 1 << 0,
  FLAG_TDS_OK          = 1 << 1,
  FLAG_TEMP_OK         = 1 << 2,
  FLAG_LOW_BATTERY     = 1 << 3,
  FLAG_OUT_OF_RANGE    = 1 << 4,
};

#pragma pack(push, 1)
struct AqSensorPacket {
  uint16_t magic;            // AQC_MAGIC
  uint8_t  version;          // AQC_PROTOCOL_VERSION
  uint8_t  type;             // AqPacketType
  uint32_t seq;              // Monotonic sequence number (replay/drop detection)
  uint16_t distance_mm;      // A02YYUW raw filtered distance in mm
  uint16_t tds_ppm_x10;      // TDS in ppm * 10 (e.g. 2184 = 218.4 ppm)
  int16_t  temp_c_x10;       // Temperature in C * 10 (e.g. 272 = 27.2 C)
  uint16_t supply_mv;        // Supply/battery voltage in mV
  uint8_t  sensor_flags;     // AqSensorFlags bitmask
  uint32_t uptime_sec;       // Subnode uptime in seconds
  uint16_t crc16;            // CRC16-CCITT over all preceding bytes
};
#pragma pack(pop)

// CRC16-CCITT (poly 0x1021, init 0xFFFF)
inline uint16_t aq_crc16(const uint8_t* data, size_t len) {
  uint16_t crc = 0xFFFF;
  for (size_t i = 0; i < len; ++i) {
    crc ^= (static_cast<uint16_t>(data[i]) << 8);
    for (uint8_t b = 0; b < 8; ++b) {
      if (crc & 0x8000) {
        crc = static_cast<uint16_t>((crc << 1) ^ 0x1021);
      } else {
        crc <<= 1;
      }
    }
  }
  return crc;
}

inline bool aq_validate_packet(const AqSensorPacket& pkt) {
  if (pkt.magic != AQC_MAGIC || pkt.version != AQC_PROTOCOL_VERSION) return false;
  const size_t payload_len = sizeof(AqSensorPacket) - sizeof(pkt.crc16);
  const uint16_t expected = aq_crc16(reinterpret_cast<const uint8_t*>(&pkt), payload_len);
  return pkt.crc16 == expected;
}
