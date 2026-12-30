#include "tds_sensor.h"
#include <algorithm>

TdsSensor::TdsSensor(int adcPin, float vRef, float calibrationFactor)
    : adcPin_(adcPin), vRef_(vRef), calibrationFactor_(calibrationFactor) {}

void TdsSensor::begin() {
  analogReadResolution(12);
  analogSetPinAttenuation(adcPin_, ADC_11db);
}

bool TdsSensor::readPpm(float temperatureC, float& outPpm) {
  constexpr int SAMPLES = 21;
  uint16_t raw[SAMPLES];

  for (int i = 0; i < SAMPLES; ++i) {
    raw[i] = static_cast<uint16_t>(analogRead(adcPin_));
    delay(4);
  }

  std::sort(raw, raw + SAMPLES);
  const float medianAdc = static_cast<float>(raw[SAMPLES / 2]);

  // Open-circuit / rail fault check
  if (medianAdc > 4085.0f) {
    return false;
  }

  const float voltage = medianAdc * (vRef_ / 4095.0f);
  const float compCoeff = 1.0f + 0.02f * (temperatureC - 25.0f);
  if (compCoeff <= 0.2f) {
    return false;
  }

  const float compVoltage = voltage / compCoeff;
  float tds = (133.42f * compVoltage * compVoltage * compVoltage
             - 255.86f * compVoltage * compVoltage
             + 857.39f * compVoltage) * 0.5f * calibrationFactor_;

  if (tds < 0.0f) tds = 0.0f;
  if (tds > 5000.0f) return false; // Sensor plausibility ceiling

  outPpm = tds;
  return true;
}
