export const config = {
  databaseUrl:
    process.env.DATABASE_URL ?? "postgresql://aquacontrol:aquacontrol@localhost:5432/aquacontrol",
  redisUrl: process.env.REDIS_URL ?? "redis://localhost:6379",
  mqttUrl: process.env.MQTT_INTERNAL_URL ?? process.env.MQTT_BROKER_URL ?? "mqtt://localhost:1883",
  mqttUsername: process.env.MQTT_BACKEND_USERNAME ?? "aquacontrol-backend",
  mqttPassword: process.env.MQTT_BACKEND_PASSWORD ?? "",
  wsPort: Number(process.env.WS_GATEWAY_PORT ?? 4001),
  subnodeTimeoutSec: Number(process.env.SUBNODE_TIMEOUT_SEC ?? 30),
  deviceOfflineSec: Number(process.env.DEVICE_OFFLINE_SEC ?? 90),
};
