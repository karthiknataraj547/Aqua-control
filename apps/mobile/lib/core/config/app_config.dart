class AppConfig {
  static const String apiBaseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'https://api.aquacontrol.local',
  );
  static const String wsUrl = String.fromEnvironment(
    'WS_URL',
    defaultValue: 'wss://api.aquacontrol.local/ws',
  );
  static const String appVersion = '1.4.0';

  // Must match firmware `ble_provisioning.cpp`
  static const String bleServiceUuid = 'a10c0001-6f3b-4c32-9b1f-ac0000000001';
  static const String bleProvisionCharUuid = 'a10c0002-6f3b-4c32-9b1f-ac0000000001';
  static const String bleStatusCharUuid = 'a10c0003-6f3b-4c32-9b1f-ac0000000001';
}
