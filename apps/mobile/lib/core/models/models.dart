enum PumpState { running, stopped, fault, estopLatched }

enum PumpMode { auto, manual }

class TankDeviceModel {
  final String deviceId;
  final String hardwareId;
  final String deviceName;
  final String tankId;
  final String tankName;
  final String tankShape; // rectangular | cylindrical | custom
  final String propertyName;
  final String location;
  final double capacityLiters;
  final String macAddress;
  final String firmwareVersion;
  final bool mainOnline;
  final bool subOnline;
  final bool mqttConnected;
  final bool sensorValid;
  final int wifiRssiDbm;
  final int espnowRssiDbm;
  final double waterLevelPct;
  final double waterVolumeL;
  final double tdsPpm;
  final double dailyConsumptionL;
  final PumpState pumpState;
  final PumpMode pumpMode;
  final bool estopLatched;
  final int uptimeSec;
  final int runningDurationSec;
  final DateTime? lastHeartbeatAt;
  final DateTime? lastEspnowAt;
  final DateTime? lastPumpStartedAt;

  const TankDeviceModel({
    required this.deviceId,
    required this.hardwareId,
    required this.deviceName,
    required this.tankId,
    required this.tankName,
    required this.tankShape,
    this.propertyName = 'Primary Home',
    this.location = '',
    required this.capacityLiters,
    required this.macAddress,
    required this.firmwareVersion,
    required this.mainOnline,
    required this.subOnline,
    required this.mqttConnected,
    required this.sensorValid,
    required this.wifiRssiDbm,
    required this.espnowRssiDbm,
    required this.waterLevelPct,
    required this.waterVolumeL,
    required this.tdsPpm,
    required this.dailyConsumptionL,
    required this.pumpState,
    required this.pumpMode,
    required this.estopLatched,
    required this.uptimeSec,
    required this.runningDurationSec,
    this.lastHeartbeatAt,
    this.lastEspnowAt,
    this.lastPumpStartedAt,
  });

  String get displayLocation {
    if (location.trim().isNotEmpty) return location.trim();
    if (propertyName.trim().isNotEmpty) return propertyName.trim();
    return tankName;
  }

  factory TankDeviceModel.fromJson(Map<String, dynamic> j) {
    final ps = (j['pump_state'] ?? 'stopped').toString();
    final pumpState = switch (ps) {
      'running' => PumpState.running,
      'fault' => PumpState.fault,
      'estop_latched' => PumpState.estopLatched,
      _ => PumpState.stopped,
    };
    return TankDeviceModel(
      deviceId: j['id'].toString(),
      hardwareId: (j['hardware_id'] ?? '').toString(),
      deviceName: (j['name'] ?? 'Water Controller').toString(),
      tankId: (j['tank_id'] ?? '').toString(),
      tankName: (j['tank_name'] ?? 'Overhead Tank').toString(),
      tankShape: (j['shape'] ?? 'cylindrical').toString(),
      propertyName: (j['property_name'] ?? 'Primary Home').toString(),
      location: (j['location'] ?? '').toString(),
      capacityLiters: _toDouble(j['capacity_liters'], 2000),
      macAddress: (j['mac_address'] ?? '—').toString(),
      firmwareVersion: (j['main_firmware_version'] ?? '1.0.0').toString(),
      mainOnline: j['main_online'] == true,
      subOnline: j['sub_online'] == true,
      mqttConnected: j['mqtt_connected'] == true,
      sensorValid: j['sensor_health_ok'] != false,
      wifiRssiDbm: _toInt(j['wifi_rssi_dbm'], 0),
      espnowRssiDbm: _toInt(j['espnow_rssi_dbm'], 0),
      waterLevelPct: _toDouble(j['water_level_pct'], 0),
      waterVolumeL: _toDouble(j['water_volume_l'], 0),
      tdsPpm: _toDouble(j['tds_ppm'], 0),
      dailyConsumptionL: _toDouble(j['daily_consumption_l'], 0),
      pumpState: pumpState,
      pumpMode: j['pump_mode'] == 'manual' ? PumpMode.manual : PumpMode.auto,
      estopLatched: j['estop_latched'] == true,
      uptimeSec: _toInt(j['uptime_sec'], 0),
      runningDurationSec: _toInt(j['total_pump_runtime_sec'], 0),
      lastHeartbeatAt: _toDate(j['last_heartbeat_at']),
      lastEspnowAt: _toDate(j['last_espnow_at']),
      lastPumpStartedAt: _toDate(j['last_pump_started_at']),
    );
  }

  TankDeviceModel copyWith({
    double? waterLevelPct,
    double? waterVolumeL,
    double? tdsPpm,
    bool? mainOnline,
    bool? subOnline,
    bool? sensorValid,
    bool? estopLatched,
    int? wifiRssiDbm,
    int? espnowRssiDbm,
    PumpState? pumpState,
    PumpMode? pumpMode,
  }) {
    return TankDeviceModel(
      deviceId: deviceId,
      hardwareId: hardwareId,
      deviceName: deviceName,
      tankId: tankId,
      tankName: tankName,
      tankShape: tankShape,
      propertyName: propertyName,
      location: location,
      capacityLiters: capacityLiters,
      macAddress: macAddress,
      firmwareVersion: firmwareVersion,
      mainOnline: mainOnline ?? this.mainOnline,
      subOnline: subOnline ?? this.subOnline,
      mqttConnected: mqttConnected,
      sensorValid: sensorValid ?? this.sensorValid,
      wifiRssiDbm: wifiRssiDbm ?? this.wifiRssiDbm,
      espnowRssiDbm: espnowRssiDbm ?? this.espnowRssiDbm,
      waterLevelPct: waterLevelPct ?? this.waterLevelPct,
      waterVolumeL: waterVolumeL ?? this.waterVolumeL,
      tdsPpm: tdsPpm ?? this.tdsPpm,
      dailyConsumptionL: dailyConsumptionL,
      pumpState: pumpState ?? this.pumpState,
      pumpMode: pumpMode ?? this.pumpMode,
      estopLatched: estopLatched ?? this.estopLatched,
      uptimeSec: uptimeSec,
      runningDurationSec: runningDurationSec,
      lastHeartbeatAt: DateTime.now(),
      lastEspnowAt: (subOnline ?? this.subOnline) ? DateTime.now() : lastEspnowAt,
      lastPumpStartedAt: lastPumpStartedAt,
    );
  }

  static double _toDouble(dynamic v, double fallback) {
    if (v is num) return v.toDouble();
    return double.tryParse(v?.toString() ?? '') ?? fallback;
  }

  static int _toInt(dynamic v, int fallback) {
    if (v is int) return v;
    if (v is num) return v.toInt();
    return int.tryParse(v?.toString() ?? '') ?? fallback;
  }

  static DateTime? _toDate(dynamic v) {
    if (v == null) return null;
    return DateTime.tryParse(v.toString());
  }
}

class TelemetryPoint {
  final DateTime ts;
  final double levelPct;
  final double volumeL;
  final double tdsPpm;
  final double consumptionL;
  final int fillingSec;

  const TelemetryPoint({
    required this.ts,
    required this.levelPct,
    required this.volumeL,
    required this.tdsPpm,
    required this.consumptionL,
    required this.fillingSec,
  });

  factory TelemetryPoint.fromJson(Map<String, dynamic> j) {
    return TelemetryPoint(
      ts: DateTime.tryParse(j['ts'].toString()) ?? DateTime.now(),
      levelPct: TankDeviceModel._toDouble(j['level_pct'], 0),
      volumeL: TankDeviceModel._toDouble(j['volume_l'], 0),
      tdsPpm: TankDeviceModel._toDouble(j['tds_ppm'], 0),
      consumptionL: TankDeviceModel._toDouble(j['consumption_l'], 0),
      fillingSec: TankDeviceModel._toInt(j['filling_sec'], 0),
    );
  }
}

class AppVersionInfo {
  final String currentVersion;
  final String latestVersion;
  final int buildNumber;
  final String minSupportedVersion;
  final bool updateAvailable;
  final bool mandatoryUpdate;
  final String changelog;
  final String storeUrl;
  final String? sha256Checksum;
  final int sizeBytes;

  const AppVersionInfo({
    required this.currentVersion,
    required this.latestVersion,
    this.buildNumber = 15,
    required this.minSupportedVersion,
    required this.updateAvailable,
    required this.mandatoryUpdate,
    required this.changelog,
    required this.storeUrl,
    this.sha256Checksum,
    this.sizeBytes = 0,
  });

  factory AppVersionInfo.fromJson(Map<String, dynamic> j) {
    return AppVersionInfo(
      currentVersion: (j['currentVersion'] ?? '1.5.0').toString(),
      latestVersion: (j['latestVersion'] ?? '1.5.0').toString(),
      buildNumber: TankDeviceModel._toInt(j['buildNumber'], 15),
      minSupportedVersion: (j['minSupportedVersion'] ?? '1.5.0').toString(),
      updateAvailable: j['updateAvailable'] == true,
      mandatoryUpdate: j['mandatoryUpdate'] == true,
      changelog: (j['changelog'] ?? '').toString(),
      storeUrl: (j['storeUrl'] ?? '').toString(),
      sha256Checksum: j['sha256Checksum']?.toString(),
      sizeBytes: TankDeviceModel._toInt(j['sizeBytes'], 0),
    );
  }
}
