# AquaControl Hardware Bench-Test & Safety Commissioning Guide

Follow every step below using a **low-voltage dummy load (e.g., 12V LED/buzzer)** *before* connecting any AC mains pump motor or contactor.

> [!CAUTION]
> **Mains Voltage Safety:** Never wire a domestic/submersible AC pump directly to an ESP32 GPIO or hobby 5V relay. Always use an opto-isolated relay driving an appropriately rated **AC Motor Contactor + Thermal Overload Relay**, with a physical **mushroom E-STOP NC switch wired in series with the contactor coil**.

---

## 1. Wiring & Isolation Verification (Power Off)

| Check | Requirement | Pass |
|---|---|---|
| Contactor Coil Driver | ESP32 `GPIO 26` → opto-isolated relay → contactor coil (with RC snubber / flyback diode matching coil type) | [ ] |
| Physical E-STOP Switch | NC mushroom push-button breaks contactor coil power directly AND pulls `GPIO 27` LOW when pressed | [ ] |
| Dry-Run Switch | Float / flow switch on `GPIO 14` (`INPUT_PULLUP`; LOW = source water present) | [ ] |
| A02YYUW UART Logic | Verify sensor TX voltage; use a resistor divider if sensor runs at 5V so ESP32 `GPIO 16` sees ≤ 3.3V | [ ] |
| Analog TDS Probe | Connected to `GPIO 34` (`ADC1_CH6`—never ADC2, which conflicts with Wi-Fi / ESP-NOW) | [ ] |
| Grounding | Common GND within each node; complete galvanic isolation between ESP32 low-voltage board and AC mains contactor | [ ] |

---

## 2. Sub Node Sensor Calibration

1. **A02YYUW Waterproof Ultrasonic Sensor:**
   - Flash `firmware/sub_node` and open `pio device monitor` at `115200` baud.
   - Aim perpendicular to a flat target at **30 cm, 60 cm, 120 cm, and 160 cm**.
   - Confirm median-filtered readings are within ±1.5 cm and `FLAG_ULTRASONIC_OK` is set.
   - Block target closer than **3 cm** (blind zone) → confirm `FLAG_OUT_OF_RANGE` triggers cleanly.
2. **Analog TDS Sensor:**
   - Rinse probe in distilled water → confirm ~0–10 ppm.
   - Dip in known calibration solution (e.g., **342 ppm NaCl** or **500 ppm** standard) at recorded water temperature.
   - Adjust `calibrationFactor` in `TdsSensor` constructor if deviation exceeds ±5%.
   - Unplug probe / pull ADC to 3.3V rail → confirm `FLAG_TDS_OK` clears (sensor fault detection).

---

## 3. Main Node Local-First Safety Interlock Matrix (No Wi-Fi / MQTT Required)

Run these tests **with the Wi-Fi router turned OFF** to verify local safety autonomy:

| Test Case | Procedure | Expected Result | Pass |
|---|---|---|---|
| **Boot-Safe State** | Power-cycle Main Node while tank is low | Contactor stays **OFF** until valid Sub Node packet arrives and safety checks pass | [ ] |
| **Sub Node Disconnect** | While pump dummy load is ON, unplug Sub Node power for > `30 s` | Main Node marks `subnode_disconnected`, forces relay **OFF**, blocks auto restart | [ ] |
| **Sensor Recovery** | Restore Sub Node power with valid distance | Fault clears safely; pump waits for normal `start_below_pct` & rest timer | [ ] |
| **Physical E-STOP Latch** | Press E-STOP while pump is ON, release, then reboot Main Node | Pump stops instantly; **E-STOP stays latched across reboot** (`NVS`) until authorized reset | [ ] |
| **Max Runtime Cutoff** | Temporarily set `max_runtime_ms` to 30 s and trigger start | Pump cuts OFF at 30 s and enters `FAULT` (`max_runtime_exceeded`) | [ ] |
| **Overflow Protection** | Move ultrasonic target to `<= full_distance_cm` while in **MANUAL** mode | Pump forces **OFF** immediately regardless of manual mode | [ ] |
| **Dry-Run Protection** | Open dry-run switch (`GPIO 14` HIGH) while pump is ON | Pump stops immediately and raises `dry_run_detected` fault | [ ] |

---

## 4. BLE Provisioning & Cloud Security Tests

1. Hold `GPIO 12` for 5 seconds → verify Main Node advertises as `AQC-MAIN-xxxx` with service UUID `a10c0001-6f3b-4c32-9b1f-ac0000000001`.
2. Attempt BLE write with **wrong PoP code** → verify response is `ERR_UNAUTHORIZED_POP`.
3. Provision valid Wi-Fi + MQTT credentials from the Flutter 7-step wizard → verify Main Node connects on TLS port `8883` and publishes `devices/{id}/heartbeat`.
4. Leave BLE idle past `180 s` → verify radio shuts off automatically (provisioning watchdog).
5. Send an **expired** or **tampered signature** command on `devices/{id}/commands` → verify Main Node rejects it and publishes `ok: false` on `devices/{id}/ack`.
6. Send a **duplicate `command_id`** → verify second copy is ignored (replay protection).
7. Remove device from Flutter app (`POST /api/devices/{id}/decommission`):
   - **Online:** verify pump enters safe state, ACK flushes, NVS creds wipe, and device reboots into provisioning mode.
   - **Offline:** verify EMQX immediately denies reconnection and `pending_factory_reset = true` is stored.

---

## 5. Final Tank Commissioning Sign-Off

- [ ] Real tank dimensions measured (`height`, `diameter` or `length × width`, `sensor_mount_offset`)
- [ ] `empty_distance_cm` and `full_distance_cm` calibrated in the Flutter app and verified against manual dip-stick reading
- [ ] Production Root CA PEM pinned in `firmware/main_node/src/ca_cert.h` (no `setInsecure()` in production)
- [ ] AC mains contactor & thermal overload relay current rating matched to pump nameplate
- [ ] First full automatic cycle (`start_below` → `stop_at`) supervised in person
