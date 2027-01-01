class AppConfig {
  /// Default backend URL (can be overridden at build time with --dart-define=API_BASE_URL=...
  /// or updated in-app from the Server settings dialog on the Login screen).
  static const String apiBaseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'https://aqua-control.karthiknataraj547.workers.dev',
  );
  static const String wsUrl = String.fromEnvironment(
    'WS_URL',
    defaultValue: 'wss://aqua-control.karthiknataraj547.workers.dev/ws',
  );
  static const String appVersion = '1.5.7';
  static const int appBuildNumber = 22;
  static const String googleServerClientId = String.fromEnvironment(
    'GOOGLE_SERVER_CLIENT_ID',
    defaultValue:
        '775321715462-2i1qjf3u3c1nms6nrfimioigfndtjtdp.apps.googleusercontent.com',
  );

  // Must match firmware `ble_provisioning.cpp`
  static const String bleServiceUuid = 'a10c0001-6f3b-4c32-9b1f-ac0000000001';
  static const String bleProvisionCharUuid = 'a10c0002-6f3b-4c32-9b1f-ac0000000001';
  static const String bleStatusCharUuid = 'a10c0003-6f3b-4c32-9b1f-ac0000000001';
}
