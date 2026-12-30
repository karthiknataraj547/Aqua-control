# AquaControl — IoT Smart Water Tank Monitoring & Automatic Pump Control Platform

Production-ready, local-first multi-tenant IoT platform built with **ESP32 (Main + Sub Node over ESP-NOW)**, **MQTT over TLS (EMQX)**, **Next.js (API + AquaControl Admin)**, **PostgreSQL + TimescaleDB**, **Redis**, **WebSocket Gateway**, **MinIO Object Storage**, and **Flutter (Android & iOS)**.

> **Design System:** Dark Warm Obsidian (`#141210` / `#211D19`) + Luminous Warm Amber (`#F5B461`) derived from the reference control interface—applying *status before control*, exact arc-stepper gauges, crisp monospace hardware identifiers, and semantic safety accents (`#34D399` online, `#38BDF8` live water, `#EF4444` emergency stop / fault).

---

## Locked Technical Decisions

| Decision | Selected Architecture |
|---|---|
| **Ultrasonic Sensor** | `A02YYUW` Waterproof UART ultrasonic sensor (9600 baud, frame validation, median filter, ~3 cm blind zone) |
| **TDS Sensor** | Analog TDS sensor module (ADC1 multisampling + median filter + temperature compensation, reported in `ppm`) |
| **Authentication** | Google OAuth 2.0 + Mobile OTP verification (server-side sessions, RBAC, PostgreSQL RLS) |
| **Deployment** | Cloud VPS / AWS / DigitalOcean via Docker Compose (TimescaleDB, EMQX, Redis, MinIO, Next.js, Workers, Caddy TLS) |
| **Tank Management** | Multi-property & multi-tank per user (`properties` → `tanks` → `devices`) |

---

## Repository Structure

```text
.
├── .env.example                 # Environment variable template (never commit .env)
├── infra/
│   ├── docker-compose.yml       # Full stack deployment
│   ├── caddy/Caddyfile          # Automatic HTTPS / WSS reverse proxy
│   ├── emqx/                    # EMQX TLS broker config + deny-all baseline ACL
│   └── postgres/init/           # Schema, TimescaleDB 365+ day policy, RLS, dev seed
├── firmware/
│   ├── shared/                  # Packed ESP-NOW protocol structs, CRC16, tank geometry math
│   ├── main_node/               # ESP32 Main Node: Wi-Fi, MQTT TLS, ESP-NOW rx, safety FSM, BLE provisioning
│   └── sub_node/                # ESP32 Sub Node: A02YYUW UART, Analog TDS ADC, ESP-NOW tx + heartbeat
├── apps/
│   ├── web/                     # Next.js 15 App Router: Backend REST API + AquaControl Admin Panel
│   ├── workers/                 # MQTT Ingestor, Authenticated WebSocket Gateway, Alert/Anomaly Engine
│   └── mobile/                  # Flutter Android/iOS app: 3D tank, Pump Control, Devices, Telemetry, Settings, BLE Wizard
```

---

## Core Safety & Reliability Guarantees

1. **Local-First Pump Safety:** The ESP32 Main Node enforces `E-STOP` latching, subnode heartbeat timeout blocking, max pump runtime cutoff, minimum rest cycle, overflow cutoff, dry-run lockout, and sensor plausibility checks **independently of Wi-Fi or MQTT**.
2. **Relay/Contactor Isolation:** Always drive mains-powered pump motors via a properly rated **motor contactor + thermal overload relay** controlled by an opto-isolated low-voltage relay module—never directly from an ESP32 GPIO.
3. **Subnode Disconnection Fail-Safe:** Missed ESP-NOW heartbeats immediately mark the subnode offline, block automatic pump start, safely stop the pump when water-level data is unreliable, publish an MQTT fault event, persist to TimescaleDB, and notify the mobile app.
4. **Defense-in-Depth Multi-Tenancy:**
   - Per-device MQTT credentials + EMQX HTTP auth/ACL webhooks enforcing strict `devices/{deviceId}/#` isolation.
   - Server-side session cookies/tokens + role checks (`user`, `support`, `admin`).
   - PostgreSQL Row-Level Security (`app.current_user_id` & `app.current_role`) scoped per transaction via `withTenant()`.
   - HMAC-SHA256 signed commands with `command_id`, `expires_at`, and replay/duplicate protection.
5. **365+ Day Telemetry Retention:** TimescaleDB hypertable partitioned by time, compressed after 7 days, continuous aggregates for hourly/daily rollups, and retention set to **400 days** so records are never deleted before the 365-day commitment.

---

## Quick Start (Docker Compose)

1. **Configure Environment:**
   ```bash
   cp .env.example .env
   # Generate strong random secrets for SESSION_SECRET, COMMAND_SIGNING_SECRET, ENCRYPTION_KEY_BASE64, POSTGRES_PASSWORD, EMQX_WEBHOOK_SECRET
   ```
2. **Start Infrastructure & App Stack:**
   ```bash
   docker compose -f infra/docker-compose.yml up -d --build
   ```
3. **Verify Services:**
   - Admin Panel: `https://localhost/admin` (or `http://localhost:3000/admin` in direct dev mode)
   - API Health: `GET http://localhost:3000/api/health`
   - WebSocket Gateway: `ws://localhost:4001/ws`
   - EMQX Dashboard: `http://localhost:18083` (change default password immediately)
   - MinIO Console: `http://localhost:9001`

---

## Local Development Without Docker (Per Component)

- **Web & API (`apps/web`):**
  ```bash
  cd apps/web
  npm install
  npm run dev
  ```
- **Background Workers (`apps/workers`):**
  ```bash
  cd apps/workers
  npm install
  npm run dev:ingestor
  npm run dev:ws
  npm run dev:alerts
  ```
- **Flutter Mobile (`apps/mobile`):**
  ```bash
  cd apps/mobile
  flutter pub get
  flutter run --dart-define=API_BASE_URL=http://10.0.2.2:3000 --dart-define=WS_URL=ws://10.0.2.2:4001/ws
  ```
- **ESP32 Firmware (`firmware/main_node` & `firmware/sub_node`):**
  See [firmware/README.md](firmware/README.md) for wiring, pinout, PlatformIO commands, and safety checklist.

---

## Development Phases Checklist

- [x] **Phase 1 — Hardware & Firmware:** Main Node, Sub Node, A02YYUW UART driver, Analog TDS driver, ESP-NOW protocol w/ CRC16, BLE authenticated provisioning, local safety FSM, WDT, OTA hook
- [x] **Phase 2 — Backend Infrastructure:** TimescaleDB schema, 365+ day retention/compression, PostgreSQL RLS, Next.js API, Google OAuth + Mobile OTP, EMQX auth/ACL webhooks, signed commands, decommission workflow
- [x] **Phase 3 — Flutter App:** Dark obsidian + warm amber theme, 4-tab nav, interactive 3D overhead tank with animated water & pipe flow, pump control card w/ E-STOP, expandable device cards + node link animation, telemetry charts (1h–1y + custom), settings/automation/tickets/app-update engine, 7-step BLE onboarding wizard
- [x] **Phase 4 — AquaControl Admin Panel:** Full 12-section sidebar, KPI dashboard, users, devices, live device diagnostics, tanks, telemetry explorer, alerts & tickets, automation, monitoring, firmware OTA rollouts, analytics, audit logs, system settings
- [ ] **Phase 5 — Security & Field Testing:** Penetration testing, EMQX mTLS certs, hardware relay/contactor bench tests, E-STOP verification, load testing
- [ ] **Phase 6 — Production Deployment:** Domain DNS, TLS certs, off-site TimescaleDB backups, Play Store / App Store releases
