#include "ble_provisioning.h"
#include <NimBLEDevice.h>
#include <ArduinoJson.h>
#include <Preferences.h>

static constexpr const char* SVC_UUID       = "a10c0001-6f3b-4c32-9b1f-ac0000000001";
static constexpr const char* CHAR_PROV_UUID = "a10c0002-6f3b-4c32-9b1f-ac0000000001";
static constexpr const char* CHAR_STAT_UUID = "a10c0003-6f3b-4c32-9b1f-ac0000000001";

static String g_expectedPop;
static bool g_credsReady = false;
static ProvisionedCreds g_pendingCreds{};
static NimBLECharacteristic* g_statusChar = nullptr;

class ProvWriteCb : public NimBLECharacteristicCallbacks {
  void onWrite(NimBLECharacteristic* ch) override {
    std::string raw = ch->getValue();
    JsonDocument doc;
    if (deserializeJson(doc, raw) != DeserializationError::Ok) {
      if (g_statusChar) { g_statusChar->setValue("ERR_INVALID_JSON"); g_statusChar->notify(); }
      return;
    }

    // Proof-of-Possession check stops unauthorized nearby device claiming
    const char* pop = doc["pop"] | "";
    if (g_expectedPop.length() > 0 && String(pop) != g_expectedPop) {
      if (g_statusChar) { g_statusChar->setValue("ERR_UNAUTHORIZED_POP"); g_statusChar->notify(); }
      return;
    }

    const char* ssid = doc["ssid"] | "";
    if (strlen(ssid) == 0) {
      if (g_statusChar) { g_statusChar->setValue("ERR_EMPTY_SSID"); g_statusChar->notify(); }
      return;
    }

    g_pendingCreds = ProvisionedCreds{};
    strlcpy(g_pendingCreds.ssid, ssid, sizeof(g_pendingCreds.ssid));
    strlcpy(g_pendingCreds.wifi_pass, doc["password"] | "", sizeof(g_pendingCreds.wifi_pass));
    strlcpy(g_pendingCreds.mqtt_host, doc["mqtt_host"] | "", sizeof(g_pendingCreds.mqtt_host));
    strlcpy(g_pendingCreds.mqtt_user, doc["mqtt_user"] | "", sizeof(g_pendingCreds.mqtt_user));
    strlcpy(g_pendingCreds.mqtt_pass, doc["mqtt_pass"] | "", sizeof(g_pendingCreds.mqtt_pass));
    strlcpy(g_pendingCreds.hmac_key, doc["hmac_key"] | "", sizeof(g_pendingCreds.hmac_key));
    g_pendingCreds.valid = true;
    g_credsReady = true;

    if (g_statusChar) { g_statusChar->setValue("OK_CREDS_RECEIVED"); g_statusChar->notify(); }
  }
};

void BleProvisioner::begin(const char* deviceId, const char* popCode, uint32_t timeoutMs) {
  g_expectedPop = popCode ? popCode : "";
  g_credsReady = false;
  startedMs_ = millis();
  timeoutMs_ = timeoutMs;
  active_ = true;

  NimBLEDevice::init(deviceId);
  NimBLEDevice::setSecurityAuth(true, true, true); // Bonding + MITM + Secure Connections

  NimBLEServer* server = NimBLEDevice::createServer();
  NimBLEService* svc = server->createService(SVC_UUID);

  NimBLECharacteristic* provChar = svc->createCharacteristic(
      CHAR_PROV_UUID, NIMBLE_PROPERTY::WRITE | NIMBLE_PROPERTY::WRITE_ENC);
  provChar->setCallbacks(new ProvWriteCb());

  g_statusChar = svc->createCharacteristic(
      CHAR_STAT_UUID, NIMBLE_PROPERTY::READ | NIMBLE_PROPERTY::NOTIFY);
  g_statusChar->setValue("READY_FOR_PROVISIONING");

  svc->start();
  NimBLEAdvertising* adv = NimBLEDevice::getAdvertising();
  adv->addServiceUUID(SVC_UUID);
  adv->setScanResponse(true);
  adv->start();
  Serial.printf("[BLE] Provisioning active as %s (timeout %lus)\n", deviceId, timeoutMs / 1000UL);
}

void BleProvisioner::stop() {
  if (!active_) return;
  NimBLEDevice::deinit(true);
  active_ = false;
}

bool BleProvisioner::isTimedOut(uint32_t nowMs) const {
  return active_ && (nowMs - startedMs_ >= timeoutMs_);
}

bool BleProvisioner::consumeCredentials(ProvisionedCreds& out) {
  if (!g_credsReady) return false;
  g_credsReady = false;
  out = g_pendingCreds;
  return true;
}

bool BleProvisioner::loadStoredCreds(ProvisionedCreds& out) {
  Preferences p;
  p.begin("aq_net", true);
  String ssid = p.getString("ssid", "");
  if (ssid.isEmpty()) {
    p.end();
    return false;
  }
  strlcpy(out.ssid, ssid.c_str(), sizeof(out.ssid));
  strlcpy(out.wifi_pass, p.getString("wpass", "").c_str(), sizeof(out.wifi_pass));
  strlcpy(out.mqtt_host, p.getString("mhost", "").c_str(), sizeof(out.mqtt_host));
  strlcpy(out.mqtt_user, p.getString("muser", "").c_str(), sizeof(out.mqtt_user));
  strlcpy(out.mqtt_pass, p.getString("mpass", "").c_str(), sizeof(out.mqtt_pass));
  strlcpy(out.hmac_key, p.getString("hmac", "").c_str(), sizeof(out.hmac_key));
  out.valid = true;
  p.end();
  return true;
}

void BleProvisioner::saveStoredCreds(const ProvisionedCreds& creds) {
  Preferences p;
  p.begin("aq_net", false);
  p.putString("ssid", creds.ssid);
  p.putString("wpass", creds.wifi_pass);
  p.putString("mhost", creds.mqtt_host);
  p.putString("muser", creds.mqtt_user);
  p.putString("mpass", creds.mqtt_pass);
  p.putString("hmac", creds.hmac_key);
  p.end();
}

void BleProvisioner::clearStoredCreds() {
  Preferences p;
  p.begin("aq_net", false);
  p.clear();
  p.end();
}
