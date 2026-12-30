#pragma once
#include <Arduino.h>

// =============================================================================
// Analog TDS Sensor Driver (ESP32 ADC1)
// Multisampled + median filtered + temperature compensated (ppm == mg/L)
// =============================================================================

class TdsSensor {
 public:
  explicit TdsSensor(int adcPin, float vRef = 3.3f, float calibrationFactor = 1.0f);
  void begin();
  bool readPpm(float temperatureC, float& outPpm);

 private:
  int adcPin_;
  float vRef_;
  float calibrationFactor_;
};
