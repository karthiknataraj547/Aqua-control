import 'dart:convert';
import 'package:flutter_blue_plus/flutter_blue_plus.dart';
import '../config/app_config.dart';

/// Authenticated BLE provisioning client for ESP32 Main Node.
/// Sends Wi-Fi + per-device MQTT credentials with Proof-of-Possession (PoP).
class BleProvisioningService {
  Future<List<ScanResult>> scanForControllers({
    Duration timeout = const Duration(seconds: 8),
  }) async {
    final results = <ScanResult>[];
    final sub = FlutterBluePlus.scanResults.listen((list) {
      results
        ..clear()
        ..addAll(list.where((r) => r.device.platformName.startsWith('AQC-')));
    });

    await FlutterBluePlus.startScan(
      withServices: [Guid(AppConfig.bleServiceUuid)],
      timeout: timeout,
    );
    await Future.delayed(timeout);
    await FlutterBluePlus.stopScan();
    await sub.cancel();
    return results;
  }

  Future<String> sendProvisioningPayload({
    required BluetoothDevice device,
    required String popCode,
    required String ssid,
    required String wifiPassword,
    required String mqttHost,
    required String mqttUser,
    required String mqttPassword,
    required String hmacKey,
  }) async {
    await device.connect(timeout: const Duration(seconds: 12));
    try {
      final services = await device.discoverServices();
      final svc = services.firstWhere(
        (s) => s.uuid.toString().toLowerCase() == AppConfig.bleServiceUuid,
      );
      final writeChar = svc.characteristics.firstWhere(
        (c) => c.uuid.toString().toLowerCase() == AppConfig.bleProvisionCharUuid,
      );
      final statusChar = svc.characteristics.firstWhere(
        (c) => c.uuid.toString().toLowerCase() == AppConfig.bleStatusCharUuid,
      );

      final payload = jsonEncode({
        'pop': popCode,
        'ssid': ssid,
        'password': wifiPassword,
        'mqtt_host': mqttHost,
        'mqtt_user': mqttUser,
        'mqtt_pass': mqttPassword,
        'hmac_key': hmacKey,
      });

      await writeChar.write(utf8.encode(payload), withoutResponse: false);
      final raw = await statusChar.read();
      return utf8.decode(raw);
    } finally {
      await device.disconnect();
    }
  }
}
