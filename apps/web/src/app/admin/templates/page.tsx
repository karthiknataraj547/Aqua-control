import { AdminModuleView } from "@/components/admin/AdminModuleView";

export default function AdminTemplatesPage() {
  return (
    <AdminModuleView
      title="Device Templates"
      subtitle="Define hardware capabilities, telemetry schemas, commands, and safety properties per controller model."
      metrics={[
        { label: "Templates", value: "3", hint: "Main, Sub, and Dual-Tank models" },
        { label: "Telemetry Fields", value: "14", hint: "Level, volume, TDS, RSSI, health" },
        { label: "Signed Commands", value: "9", hint: "HMAC-SHA256 + TTL + replay guard" },
        { label: "Schema Version", value: "v1.0", hint: "ESP-NOW binary CRC16 protocol" },
      ]}
      tableTitle="Hardware Blueprints"
      items={[
        { name: "AquaControl Pro v2 (Main Node)", detail: "ESP32 + Contactor Relay + BLE PoP + MQTT TLS + E-STOP Latch", meta: "pump_on, pump_off, estop, ota_update", status: "ok", badge: "ACTIVE" },
        { name: "AquaSense Waterproof (Sub Node)", detail: "ESP32 + A02YYUW UART Ultrasonic + Analog TDS (ADC1)", meta: "distance_mm, tds_ppm_x10, flags", status: "ok", badge: "ACTIVE" },
        { name: "AquaControl Dual-Sump Beta", detail: "Main Node + dry-run pressure + secondary sump level", meta: "sump_level_pct, inflow_rate", status: "warn", badge: "BETA" },
      ]}
    />
  );
}
