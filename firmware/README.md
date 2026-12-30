# AquaControl ESP32 Two-Node Firmware

Two-node architecture communicating over **ESP-NOW** with CRC16 packet validation, heartbeat monitoring, and local-first pump safety.

## Hardware Architecture

| Node | Role | Peripherals |
|---|---|---|
| **Main Node** (`firmware/main_node`) | Wi-Fi, MQTT over TLS, ESP-NOW receiver, Pump relay/contactor control, Local safety FSM, BLE provisioning, Hardware WDT | Opto-isolated Relay → **Motor Contactor + Thermal Overload Relay**, Physical E-STOP button (active-low interrupt), Status LED |
| **Sub Node** (`firmware/sub_node`) | Waterproof level & quality measurement, ESP-NOW telemetry + heartbeat | **A02YYUW** Waterproof UART Ultrasonic Sensor (9600 baud), **Analog TDS Sensor** (ADC1, temp-compensated), Optional DS18B20 / NTC temp probe |

> **CRITICAL ELECTRICAL SAFETY:** Never drive a mains-powered pump directly from an ESP32 GPIO or hobby 5V relay alone. Drive an appropriately rated **AC motor contactor with thermal overload protection**, and wire a physical **mushroom E-STOP switch** in series with the contactor coil (hardware fail-safe independent of firmware and cloud).

## Recommended Pinout

### Sub Node (ESP32 DevKit / ESP32-WROOM-32)
- `GPIO 16` (RX2) → A02YYUW TX (white/blue line, verify 3.3V logic / resistor divider if 5V)
- `GPIO 17` (TX2) → A02YYUW RX (mode control; hold HIGH for processed output)
- `GPIO 34` (ADC1_CH6) → Analog TDS Sensor output (ADC1 works safely alongside Wi-Fi/ESP-NOW)
- `GPIO 32` → Optional temperature sensor input (defaults to 25°C if absent)
- `GPIO 2` → Status LED

### Main Node (ESP32 DevKit / ESP32-WROOM-32)
- `GPIO 26` → Contactor Driver Relay (active-high, internal pull-down, boot forced OFF)
- `GPIO 27` → Physical Emergency Stop Button (INPUT_PULLUP, active-low)
- `GPIO 14` → Dry-Run Float / Pressure Switch (INPUT_PULLUP, LOW = water available)
- `GPIO 12` → Provisioning Mode / Factory Reset Button (hold 5s at boot)
- `GPIO 2` → Status LED

## Build & Flash (Arduino IDE)

Self-contained Arduino IDE sketches (supporting ESP32 Arduino Core 2.x and 3.x) are ready under:
- [`firmware/arduino/AquaControl_Main_Node/AquaControl_Main_Node.ino`](arduino/AquaControl_Main_Node/AquaControl_Main_Node.ino)
- [`firmware/arduino/AquaControl_Sub_Node/AquaControl_Sub_Node.ino`](arduino/AquaControl_Sub_Node/AquaControl_Sub_Node.ino)

See [`firmware/arduino/ARDUINO_IDE_GUIDE.md`](arduino/ARDUINO_IDE_GUIDE.md) for Boards Manager URL, required Library Manager versions, and Partition Scheme (`Minimal SPIFFS` for Main Node).

## Build & Flash (PlatformIO)

```bash
# Sub Node
cd firmware/sub_node
pio run -t upload
pio device monitor

# Main Node
cd firmware/main_node
pio run -t upload
pio device monitor
```

## Pairing Note
Before flashing for production, set `SUBNODE_PEER_MAC` / `MAIN_NODE_MAC` in each node's `config.h` (or provision dynamically via BLE/NVS during factory setup).
