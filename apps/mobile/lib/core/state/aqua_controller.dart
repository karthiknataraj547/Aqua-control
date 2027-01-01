import 'dart:async';
import 'package:flutter/foundation.dart';
import 'package:google_sign_in/google_sign_in.dart';
import '../models/models.dart';
import '../services/api_service.dart';
import '../services/ws_service.dart';

/// Live state store wired strictly to REST API + authenticated WebSocket stream.
/// Shows the onboarding empty state whenever the user has zero registered devices.
class AquaController extends ChangeNotifier {
  final ApiService api = ApiService();
  final WsService ws = WsService();

  List<TankDeviceModel> devices = [];
  Map<String, dynamic>? currentUser;
  int selectedIndex = 0;
  bool loading = false;
  String? lastError;
  StreamSubscription<Map<String, dynamic>>? _wsSub;

  TankDeviceModel? get activeDevice =>
      devices.isEmpty ? null : devices[selectedIndex.clamp(0, devices.length - 1)];

  Future<void> initialize() async {
    loading = true;
    notifyListeners();
    await api.loadToken();

    if (api.token != null) {
      await Future.wait([
        refreshDevices(),
        refreshProfile(),
      ]);
      _bindWebSocket(api.token!);
    } else {
      currentUser = null;
      devices = [];
    }

    loading = false;
    notifyListeners();
  }

  Future<void> refreshProfile() async {
    try {
      currentUser = await api.fetchProfile();
    } catch (_) {}
    notifyListeners();
  }

  Future<void> clearSession() async {
    _wsSub?.cancel();
    try {
      await GoogleSignIn().signOut();
    } catch (_) {}
    devices = [];
    currentUser = null;
    selectedIndex = 0;
    notifyListeners();
  }

  void _bindWebSocket(String token) {
    ws.connect(token);
    _wsSub?.cancel();
    _wsSub = ws.stream.listen((event) {
      if (event['type'] != 'telemetry') return;
      final id = event['deviceId']?.toString();
      final idx = devices.indexWhere((d) => d.deviceId == id);
      if (idx == -1) return;

      final psStr = (event['pumpState'] ?? 'stopped').toString();
      final pumpState = switch (psStr) {
        'running' => PumpState.running,
        'fault' => PumpState.fault,
        'estop_latched' => PumpState.estopLatched,
        _ => PumpState.stopped,
      };

      devices[idx] = devices[idx].copyWith(
        waterLevelPct: (event['levelPct'] as num?)?.toDouble(),
        waterVolumeL: (event['volumeL'] as num?)?.toDouble(),
        tdsPpm: (event['tdsPpm'] as num?)?.toDouble(),
        mainOnline: true,
        subOnline: event['subOnline'] == true,
        sensorValid: event['sensorOk'] != false,
        estopLatched: event['estopLatched'] == true,
        wifiRssiDbm: (event['wifiRssi'] as num?)?.toInt(),
        espnowRssiDbm: (event['espnowRssi'] as num?)?.toInt(),
        pumpState: pumpState,
        pumpMode: event['pumpMode'] == 'manual' ? PumpMode.manual : PumpMode.auto,
      );
      notifyListeners();
    });
  }

  Future<void> refreshDevices() async {
    try {
      devices = await api.fetchDevices();
      lastError = null;
    } catch (e) {
      lastError = e.toString();
    }
    notifyListeners();
  }

  Future<void> sendCommand(String commandType, {Map<String, dynamic>? payload}) async {
    final d = activeDevice;
    if (d == null) return;
    await api.sendPumpCommand(
      deviceId: d.deviceId,
      commandType: commandType,
      payload: payload,
    );
  }

  void selectTank(int index) {
    selectedIndex = index;
    notifyListeners();
  }

  @override
  void dispose() {
    _wsSub?.cancel();
    ws.dispose();
    super.dispose();
  }
}
