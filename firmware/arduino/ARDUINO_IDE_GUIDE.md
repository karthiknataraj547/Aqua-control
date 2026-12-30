# Uploading AquaControl Firmware Using Arduino IDE

Both sketches are **100% self-contained** (all headers & `.cpp` files are bundled right inside each sketch folder) and support **both ESP32 Arduino Core 2.x and 3.x**.

- **Main Node Sketch:** [AquaControl_Main_Node.ino](AquaControl_Main_Node/AquaControl_Main_Node.ino)
- **Sub Node Sketch:** [AquaControl_Sub_Node.ino](AquaControl_Sub_Node/AquaControl_Sub_Node.ino)

---

## Step 1 — Install ESP32 Board Support in Arduino IDE

1. Open **Arduino IDE → File → Preferences**.
2. In **Additional Boards Manager URLs**, add:
   ```text
   https://raw.githubusercontent.com/espressif/arduino-esp32/gh-pages/package_esp32_index.json
   ```
3. Go to **Tools → Board → Boards Manager**, search **`esp32`** (by Espressif Systems), and click **Install** (`2.0.17` recommended, `3.x` also supported).

---

## Step 2 — Install Required Libraries (Main Node Only)

Go to **Tools → Manage Libraries…** and install:

| Library | Author | Version |
|---|---|---|
| **PubSubClient** | Nick O'Leary | `2.8.x` |
| **ArduinoJson** | Benoit Blanchon | `7.x` |
| **NimBLE-Arduino** | h2zero | `1.4.x` *(note: use 1.4.x, not 2.x)* |

*(Sub Node requires **zero** external libraries — built-in ESP32 libraries only!)*

---

## Step 3 — Recommended Board Settings (Tools Menu)

### For `AquaControl_Main_Node.ino`
- **Board:** `ESP32 Dev Module`
- **Partition Scheme:** **`Minimal SPIFFS (1.9MB APP with OTA/190KB SPIFFS)`** *(required so Wi-Fi + TLS + NimBLE + OTA fit cleanly)*
- **Upload Speed:** `921600` (drop to `115200` if upload fails)
- **Flash Size:** `4MB (32Mb)`
- **Port:** Select your ESP32 COM port

### For `AquaControl_Sub_Node.ino`
- **Board:** `ESP32 Dev Module`
- **Partition Scheme:** `Default 4MB with spiffs`
- **Upload Speed:** `921600`
- **Port:** Select your ESP32 COM port

---

## Step 4 — Pre-Flash Hardware Checklist

1. Flash **Main Node** first, open **Serial Monitor (`115200` baud)**, and copy its printed **`MAC=...`** address.
2. Paste that MAC into `MAIN_NODE_MAC` inside [AquaControl_Sub_Node/config.h](AquaControl_Sub_Node/config.h).
3. Flash **Sub Node**, open Serial Monitor (`115200`), and copy its `MAC=...` into `SUBNODE_PEER_MAC` inside [AquaControl_Main_Node/config.h](AquaControl_Main_Node/config.h) (optional for rx-only).
4. **Safety:** Never drive an AC mains pump directly from ESP32 GPIO — always use an opto-isolated relay driving a properly rated **AC motor contactor + thermal overload relay + physical mushroom E-STOP switch**.
5. Run through [../../docs/HARDWARE_BENCH_TEST.md](../../docs/HARDWARE_BENCH_TEST.md) before connecting mains power.

---

## Pre-Built `.bin` Files (Optional Direct Flash)

Already compiled firmware binaries from PlatformIO are also available locally under:
- `firmware/main_node/.pio/build/esp32dev/firmware.bin`
- `firmware/sub_node/.pio/build/esp32dev/firmware.bin`
