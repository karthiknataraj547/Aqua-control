import mqtt, { type MqttClient } from "mqtt";

declare global {
  // eslint-disable-next-line no-var
  var __aquaMqtt: MqttClient | undefined;
}

function getMqttClient(): MqttClient | null {
  const url = process.env.MQTT_INTERNAL_URL ?? process.env.MQTT_BROKER_URL;
  if (!url) return null;
  if (!global.__aquaMqtt) {
    global.__aquaMqtt = mqtt.connect(url, {
      clientId: `aquacontrol-web-${Math.random().toString(16).slice(2, 8)}`,
      username: process.env.MQTT_BACKEND_USERNAME ?? "aquacontrol-backend",
      password: process.env.MQTT_BACKEND_PASSWORD,
      clean: true,
      reconnectPeriod: 5000,
    });
    global.__aquaMqtt.on("error", (err) => console.error("[MQTT]", err.message));
  }
  return global.__aquaMqtt;
}

export async function publishDeviceMessage(
  hardwareId: string,
  subtopic: "commands" | "config" | "firmware",
  payload: Record<string, unknown>
): Promise<boolean> {
  const client = getMqttClient();
  if (!client || !client.connected) {
    return false;
  }
  const topic = `devices/${hardwareId}/${subtopic}`;
  return new Promise((resolve) => {
    client.publish(topic, JSON.stringify(payload), { qos: 1 }, (err) => {
      resolve(!err);
    });
  });
}
