import { AdminModuleView } from "@/components/admin/AdminModuleView";

export default function AdminNetworkPage() {
  return (
    <AdminModuleView
      title="Network Settings"
      subtitle="Wi-Fi provisioning, ESP-NOW 2.4 GHz link parameters, MQTT over TLS broker settings, and future GSM/LoRaWAN gateways."
      metrics={[
        { label: "MQTT TLS Port", value: "8883", hint: "QoS 1 + LWT enabled" },
        { label: "Node Link", value: "ESP-NOW", hint: "2.4 GHz direct CRC16" },
        { label: "Provisioning", value: "BLE 5", hint: "NimBLE + PoP + 180s watchdog" },
        { label: "WebSocket Port", value: "4001", hint: "Authenticated /ws stream" },
      ]}
      tableTitle="Connectivity Profiles"
      items={[
        { name: "EMQX MQTT Broker (TLS)", detail: "Per-device authn & strict topic ACL webhooks", meta: "mqtts://emqx:8883 · QoS 1", status: "ok", badge: "CONFIGURED" },
        { name: "ESP-NOW Main ↔ Sub Link", detail: "3s telemetry + 5s heartbeat, 30s timeout fail-safe", meta: "CRC16-CCITT packed struct", status: "ok", badge: "ACTIVE" },
        { name: "BLE Provisioning Window", detail: "Encrypted characteristic with PoP verification", meta: "a10c0001-...-0001", status: "ok", badge: "SECURE" },
        { name: "GSM / LoRaWAN Backhaul", detail: "Reserved adapter slot for remote rural tanks", meta: "Optional gateway module", status: "muted", badge: "PLANNED" },
      ]}
    />
  );
}
