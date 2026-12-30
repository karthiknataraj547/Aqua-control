#pragma once
#include <Arduino.h>
#include <stdint.h>

// =============================================================================
// A02YYUW Waterproof UART Ultrasonic Sensor Driver
// Frame format: [0xFF] [DATA_H] [DATA_L] [SUM] @ 9600 baud 8N1
// SUM = (0xFF + DATA_H + DATA_L) & 0xFF
// Applies median filtering across N frames for splash/ripple immunity.
// =============================================================================

class A02YYUWSensor {
 public:
  A02YYUWSensor(HardwareSerial& serial, int rxPin, int txPin, uint16_t minMm, uint16_t maxMm);
  void begin();
  bool readDistanceMm(uint16_t& outMm, bool& outOfRange);

 private:
  bool readSingleFrame(uint16_t& outMm);
  HardwareSerial& serial_;
  int rxPin_;
  int txPin_;
  uint16_t minMm_;
  uint16_t maxMm_;
};
