#include "a02yyuw_sensor.h"
#include <algorithm>

A02YYUWSensor::A02YYUWSensor(HardwareSerial& serial, int rxPin, int txPin, uint16_t minMm, uint16_t maxMm)
    : serial_(serial), rxPin_(rxPin), txPin_(txPin), minMm_(minMm), maxMm_(maxMm) {}

void A02YYUWSensor::begin() {
  serial_.begin(9600, SERIAL_8N1, rxPin_, txPin_);
  // Keep RX line idle-high so A02YYUW outputs processed (filtered) values
  pinMode(txPin_, OUTPUT);
  digitalWrite(txPin_, HIGH);
}

bool A02YYUWSensor::readSingleFrame(uint16_t& outMm) {
  const uint32_t start = millis();
  uint8_t buf[4];

  while (millis() - start < 220) {
    if (serial_.available() < 4) {
      delay(5);
      continue;
    }
    if (serial_.read() != 0xFF) {
      continue;
    }
    buf[0] = 0xFF;
    buf[1] = serial_.read();
    buf[2] = serial_.read();
    buf[3] = serial_.read();

    const uint8_t sum = static_cast<uint8_t>((buf[0] + buf[1] + buf[2]) & 0xFF);
    if (sum != buf[3]) {
      continue;
    }
    outMm = static_cast<uint16_t>((static_cast<uint16_t>(buf[1]) << 8) | buf[2]);
    return true;
  }
  return false;
}

bool A02YYUWSensor::readDistanceMm(uint16_t& outMm, bool& outOfRange) {
  constexpr int SAMPLES = 5;
  uint16_t readings[SAMPLES];
  int validCount = 0;

  // Flush stale UART buffer bytes before sampling
  while (serial_.available() > 0) {
    serial_.read();
  }

  for (int i = 0; i < SAMPLES; ++i) {
    uint16_t mm = 0;
    if (readSingleFrame(mm)) {
      readings[validCount++] = mm;
    }
  }

  if (validCount < 3) {
    outOfRange = false;
    return false;
  }

  std::sort(readings, readings + validCount);
  const uint16_t median = readings[validCount / 2];

  if (median < minMm_ || median > maxMm_) {
    outMm = median;
    outOfRange = true;
    return false;
  }

  outMm = median;
  outOfRange = false;
  return true;
}
