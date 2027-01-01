import 'dart:async';
import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:flutter/material.dart';
import 'package:flutter_blue_plus/flutter_blue_plus.dart';
import 'package:network_info_plus/network_info_plus.dart';
import '../core/services/ble_provisioning_service.dart';
import '../core/state/aqua_controller.dart';
import '../core/theme/aqua_theme.dart';

/// AquaControl Setup Wizard (exact requested sequence):
/// 0. Radio Check — Verify Bluetooth & Wi-Fi enabled. If both enabled (even if Wi-Fi is not connected yet),
///    proceed directly to Stage 1 (Bluetooth Scanning).
/// 1. Stage 1: Bluetooth Scanning — Scan nearby AQC-* controllers, select one & proceed.
/// 2. Wi-Fi Credentials — Auto-fetch connected Wi-Fi SSID, display name, allow "Change network",
///    require manual Wi-Fi password entry.
/// 3. Push & Server Watchdog Verification — Push credentials to Main Node via BLE and poll backend
///    watchdog (/api/devices/:id/status) to verify MQTT/cloud connectivity and ONLINE/OFFLINE status.
/// 4. Tank Geometry Calibration.
/// 5. Setup Complete (with live ONLINE / OFFLINE hardware status badge).
class OnboardingWizardScreen extends StatefulWidget {
  final AquaController controller;

  const OnboardingWizardScreen({super.key, required this.controller});

  @override
  State<OnboardingWizardScreen> createState() => _OnboardingWizardScreenState();
}

class _OnboardingWizardScreenState extends State<OnboardingWizardScreen> {
  final _ble = BleProvisioningService();
  final _networkInfo = NetworkInfo();

  int _step = 0;
  bool _busy = false;
  String? _errorMsg;

  // Step 0: Radio states
  bool _checkingRadios = false;
  bool _btEnabled = false;
  bool _wifiConnected = false;
  bool _wifiPluginAvailable = true;
  String? _detectedSsid;

  // Step 1: BLE scan & selection
  bool _scanning = false;
  List<ScanResult> _discovered = [];
  ScanResult? _selectedBle;
  String _scanMsg = '';

  // Step 2: Wi-Fi credentials
  bool _manualSsidEdit = false;
  bool _showPassword = false;
  final _ssidCtrl = TextEditingController();
  final _wifiPassCtrl = TextEditingController();
  final _popCtrl = TextEditingController();

  // Step 3: Push & Watchdog verification
  bool _credsPushed = false;
  bool _watchdogRunning = false;
  bool _watchdogTimedOut = false;
  bool _deviceOnline = false;
  int _watchdogAttempt = 0;
  int _lastSeenSec = 999999;
  String _watchdogMsg = '';
  String? _provisionedDeviceId;
  String? _propertyId;
  String _hardwareId = '';

  // Step 4: Tank calibration & exact installation location
  final _tankNameCtrl = TextEditingController(text: 'Overhead Tank');
  final _propertyNameCtrl = TextEditingController(text: 'Primary Home');
  final _locationCtrl = TextEditingController();
  String _tankShape = 'cylindrical';
  final _capacityCtrl = TextEditingController(text: '2000');
  final _heightCtrl = TextEditingController(text: '160');
  final _diameterCtrl = TextEditingController(text: '126');
  final _lengthCtrl = TextEditingController(text: '150');
  final _widthCtrl = TextEditingController(text: '120');
  final _offsetCtrl = TextEditingController(text: '5');
  final _emptyCtrl = TextEditingController(text: '165');
  final _fullCtrl = TextEditingController(text: '15');

  static const _stepTitles = [
    'Radio Check',
    'Scan Devices',
    'Wi-Fi Credentials',
    'Verify Connection',
    'Tank Setup',
    'Complete',
  ];

  @override
  void initState() {
    super.initState();
    _checkRadios();
  }

  @override
  void dispose() {
    _ssidCtrl.dispose();
    _wifiPassCtrl.dispose();
    _popCtrl.dispose();
    _tankNameCtrl.dispose();
    _propertyNameCtrl.dispose();
    _locationCtrl.dispose();
    _capacityCtrl.dispose();
    _heightCtrl.dispose();
    _diameterCtrl.dispose();
    _lengthCtrl.dispose();
    _widthCtrl.dispose();
    _offsetCtrl.dispose();
    _emptyCtrl.dispose();
    _fullCtrl.dispose();
    super.dispose();
  }

  Future<void> _checkRadios() async {
    setState(() {
      _checkingRadios = true;
      _errorMsg = null;
    });

    bool btOn = false;
    bool wifiConn = false;
    String? ssid;

    try {
      final state = await FlutterBluePlus.adapterState.first
          .timeout(const Duration(seconds: 3));
      btOn = state == BluetoothAdapterState.on;
    } catch (_) {
      btOn = false;
    }

    try {
      final results = await Connectivity().checkConnectivity();
      wifiConn = results.contains(ConnectivityResult.wifi);
      if (wifiConn) {
        ssid = await _networkInfo.getWifiName();
        if (ssid != null) {
          ssid = ssid.replaceAll('"', '').trim();
          if (ssid.isEmpty || ssid == '<unknown ssid>') ssid = null;
        }
      }
      _wifiPluginAvailable = true;
    } catch (_) {
      _wifiPluginAvailable = false;
      wifiConn = false;
    }

    if (mounted) {
      setState(() {
        _btEnabled = btOn;
        _wifiConnected = wifiConn;
        _detectedSsid = ssid;
        if (ssid != null && !_manualSsidEdit) {
          _ssidCtrl.text = ssid;
        }
        _checkingRadios = false;
      });
    }
  }

  Future<void> _tryTurnOnBluetooth() async {
    try {
      await FlutterBluePlus.turnOn();
    } catch (_) {}
    await Future.delayed(const Duration(seconds: 1));
    await _checkRadios();
  }

  Future<void> _scanBle() async {
    setState(() {
      _scanning = true;
      _errorMsg = null;
      _scanMsg = 'Scanning for nearby AquaControl ESP32 devices…';
    });
    try {
      final found = await _ble.scanForControllers(timeout: const Duration(seconds: 6));
      if (mounted) {
        setState(() {
          _discovered = found;
          _scanMsg = found.isEmpty
              ? 'No controllers found. Ensure Main Node is in BLE provisioning mode and tap Rescan.'
              : 'Found ${found.length} controller(s). Select one to proceed.';
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _scanMsg = 'Bluetooth scan error: $e';
        });
      }
    } finally {
      if (mounted) setState(() => _scanning = false);
    }
  }

  Future<void> _pushAndVerifyWatchdog() async {
    setState(() {
      _busy = true;
      _errorMsg = null;
      _credsPushed = false;
      _watchdogRunning = false;
      _watchdogTimedOut = false;
      _deviceOnline = false;
      _watchdogAttempt = 0;
      _watchdogMsg = 'Claiming device identity on backend…';
    });

    try {
      _propertyId = await widget.controller.api.ensureDefaultProperty('Primary Property');
      final hwId = _selectedBle!.device.platformName;
      _hardwareId = hwId;

      final prov = await widget.controller.api.provisionDevice(
        hardwareId: hwId,
        macAddress: _selectedBle!.device.remoteId.str,
        popCode: _popCtrl.text.trim(),
        propertyId: _propertyId!,
        name: hwId,
      );
      _provisionedDeviceId = prov['deviceId'].toString();
      final mqtt = prov['mqtt'] as Map<String, dynamic>;

      setState(() {
        _watchdogMsg = 'Pushing encrypted Wi-Fi & MQTT credentials to Main Node via BLE…';
      });

      final bleStatus = await _ble.sendProvisioningPayload(
        device: _selectedBle!.device,
        popCode: _popCtrl.text.trim(),
        ssid: _ssidCtrl.text.trim(),
        wifiPassword: _wifiPassCtrl.text,
        mqttHost: mqtt['host'].toString(),
        mqttUser: mqtt['username'].toString(),
        mqttPassword: mqtt['password'].toString(),
        hmacKey: prov['hmacKey'].toString(),
      );

      if (bleStatus.startsWith('ERR_')) {
        throw Exception('Main Node rejected credentials: $bleStatus');
      }

      setState(() {
        _credsPushed = true;
        _watchdogRunning = true;
        _watchdogMsg = 'Waiting for Main Node MQTT heartbeat (Server Watchdog active)…';
      });

      // Poll Server Watchdog every 2s (up to 44s)
      const maxAttempts = 22;
      for (int i = 1; i <= maxAttempts; i++) {
        if (!mounted) return;
        setState(() => _watchdogAttempt = i);
        try {
          final status = await widget.controller.api.checkDeviceStatus(_provisionedDeviceId ?? hwId);
          final online = status['online'] == true;
          final secAgo = (status['seconds_since_seen'] as num?)?.toInt() ?? 999999;
          if (online) {
            setState(() {
              _deviceOnline = true;
              _lastSeenSec = secAgo;
              _watchdogRunning = false;
              _watchdogMsg = 'Backend Watchdog confirmed hardware ONLINE (${secAgo}s ago)!';
            });
            return;
          }
          setState(() {
            _lastSeenSec = secAgo;
            _watchdogMsg =
                'Device OFFLINE — waiting for MQTT connection (attempt $i/$maxAttempts)…';
          });
        } catch (_) {}
        await Future.delayed(const Duration(seconds: 2));
      }

      if (mounted) {
        setState(() {
          _watchdogRunning = false;
          _watchdogTimedOut = true;
          _deviceOnline = false;
          _watchdogMsg =
              'Device did not report ONLINE within watchdog timeout. Check Wi-Fi password and retry.';
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _watchdogRunning = false;
          _watchdogTimedOut = true;
          _errorMsg = e.toString().replaceFirst('Exception: ', '');
        });
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final canContinue = switch (_step) {
      // Stage 0 -> 1 proceeds once Bluetooth is enabled (even if Wi-Fi is not yet connected!)
      0 => _btEnabled && !_checkingRadios,
      // Stage 1 -> 2 requires selecting a BLE device
      1 => _selectedBle != null && !_scanning,
      // Stage 2 -> 3 requires non-empty SSID AND manually entered password
      2 => _ssidCtrl.text.trim().isNotEmpty && _wifiPassCtrl.text.isNotEmpty,
      // Stage 3 -> 4 proceeds once credentials pushed (encourages ONLINE; allows retry or continuing)
      3 => !_busy && !_watchdogRunning && _credsPushed && _deviceOnline,
      _ => !_busy,
    };

    return Scaffold(
      appBar: AppBar(title: Text('Setup ${_step + 1}/6 · ${_stepTitles[_step]}')),
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(20),
          child: Column(
            children: [
              Row(
                children: List.generate(6, (i) {
                  return Expanded(
                    child: Container(
                      height: 4,
                      margin: const EdgeInsets.symmetric(horizontal: 2),
                      decoration: BoxDecoration(
                        color: i <= _step ? AquaTheme.amber : Colors.white12,
                        borderRadius: BorderRadius.circular(99),
                      ),
                    ),
                  );
                }),
              ),
              if (_errorMsg != null) ...[
                const SizedBox(height: 12),
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: AquaTheme.danger.withValues(alpha: 0.14),
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: AquaTheme.danger.withValues(alpha: 0.4)),
                  ),
                  child: Text(_errorMsg!, style: const TextStyle(color: AquaTheme.danger, fontSize: 12)),
                ),
              ],
              const SizedBox(height: 18),
              Expanded(child: _buildBody()),
              const SizedBox(height: 12),
              Row(
                children: [
                  if (_step > 0 && _step < 5)
                    TextButton(
                      onPressed: _busy ? null : () => setState(() => _step--),
                      child: const Text('Back'),
                    ),
                  const Spacer(),
                  if (_step == 3 && _watchdogTimedOut) ...[
                    TextButton(
                      onPressed: _pushAndVerifyWatchdog,
                      child: const Text('Retry Watchdog', style: TextStyle(color: AquaTheme.amberBright)),
                    ),
                    const SizedBox(width: 8),
                  ],
                  ElevatedButton(
                    style: ElevatedButton.styleFrom(
                      backgroundColor: AquaTheme.amber,
                      foregroundColor: AquaTheme.canvasDeep,
                      padding: const EdgeInsets.symmetric(horizontal: 26, vertical: 13),
                      shape: const StadiumBorder(),
                    ),
                    onPressed: (_busy || !canContinue) ? null : _onContinue,
                    child: Text(
                      _step == 5
                          ? 'Go to Dashboard'
                          : _step == 2
                              ? 'Push Credentials'
                              : _step == 0
                                  ? 'Start BLE Scan'
                                  : 'Continue',
                      style: const TextStyle(fontWeight: FontWeight.w700),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildBody() {
    switch (_step) {
      case 0:
        return ListView(
          children: [
            const Text(
              'Check Bluetooth & Wi-Fi',
              style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800),
            ),
            const SizedBox(height: 6),
            const Text(
              'Verify Bluetooth and Wi-Fi are enabled. If Wi-Fi is not connected yet, you can still proceed to Stage 1 Bluetooth scanning and enter your Wi-Fi network next.',
              style: TextStyle(fontSize: 12, color: AquaTheme.textSecondary, height: 1.4),
            ),
            const SizedBox(height: 18),
            _radioCard(
              icon: _btEnabled ? Icons.bluetooth_connected_rounded : Icons.bluetooth_disabled_rounded,
              title: 'Bluetooth',
              ok: _btEnabled,
              subtitle: _btEnabled ? 'Enabled & ready to scan' : 'Disabled — turn on Bluetooth to scan controllers',
              actionLabel: _btEnabled ? 'Re-check' : 'Enable',
              onAction: _btEnabled ? _checkRadios : _tryTurnOnBluetooth,
            ),
            const SizedBox(height: 12),
            _radioCard(
              icon: _wifiConnected ? Icons.wifi_rounded : Icons.wifi_off_rounded,
              title: 'Wi-Fi',
              ok: _wifiConnected,
              warningOnly: _wifiPluginAvailable,
              subtitle: _wifiConnected
                  ? (_detectedSsid != null ? 'Connected to $_detectedSsid' : 'Connected to Wi-Fi network')
                  : 'Enabled but not connected — you can scan BLE first & select Wi-Fi in Step 3',
              actionLabel: 'Re-check',
              onAction: _checkRadios,
            ),
            if (_checkingRadios)
              const Padding(
                padding: EdgeInsets.all(20),
                child: Center(child: CircularProgressIndicator(color: AquaTheme.amber)),
              ),
          ],
        );

      case 1:
        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                const Text('Stage 1 · Nearby Controllers',
                    style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
                TextButton.icon(
                  onPressed: _scanning ? null : _scanBle,
                  icon: const Icon(Icons.refresh_rounded, size: 18),
                  label: Text(_scanning ? 'Scanning…' : 'Rescan'),
                ),
              ],
            ),
            Text(_scanMsg, style: const TextStyle(fontSize: 12, color: AquaTheme.textSecondary)),
            const SizedBox(height: 12),
            if (_scanning)
              const Padding(
                padding: EdgeInsets.symmetric(vertical: 18),
                child: Center(child: CircularProgressIndicator(color: AquaTheme.amber)),
              ),
            Expanded(
              child: ListView.builder(
                itemCount: _discovered.length,
                itemBuilder: (_, i) {
                  final item = _discovered[i];
                  final selected = _selectedBle?.device.remoteId == item.device.remoteId;
                  return Card(
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(16),
                      side: BorderSide(color: selected ? AquaTheme.amber : AquaTheme.border),
                    ),
                    child: ListTile(
                      leading: Icon(
                        Icons.memory_rounded,
                        color: selected ? AquaTheme.amberBright : AquaTheme.textSecondary,
                      ),
                      title: Text(item.device.platformName, style: const TextStyle(fontWeight: FontWeight.w700)),
                      subtitle: Text(
                        '${item.device.remoteId.str} · RSSI ${item.rssi} dBm',
                        style: const TextStyle(fontFamily: 'monospace', fontSize: 11),
                      ),
                      trailing: selected ? const Icon(Icons.check_circle, color: AquaTheme.ok) : null,
                      onTap: () => setState(() => _selectedBle = item),
                    ),
                  );
                },
              ),
            ),
          ],
        );

      case 2:
        return ListView(
          children: [
            const Text('Wi-Fi Credentials', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
            const SizedBox(height: 6),
            const Text(
              'Auto-fetched from your phone’s connected Wi-Fi. Tap "Change network" if you want to connect the Main Node to a different 2.4 GHz network, then enter the password manually.',
              style: TextStyle(fontSize: 12, color: AquaTheme.textSecondary),
            ),
            const SizedBox(height: 16),
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: AquaTheme.surface,
                borderRadius: BorderRadius.circular(18),
                border: Border.all(color: AquaTheme.borderAmber),
              ),
              child: Row(
                children: [
                  const Icon(Icons.wifi_rounded, color: AquaTheme.amber),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text('TARGET WI-FI NETWORK',
                            style: TextStyle(fontSize: 10, letterSpacing: 1.5, color: AquaTheme.textMuted)),
                        const SizedBox(height: 2),
                        Text(
                          _ssidCtrl.text.trim().isNotEmpty
                              ? _ssidCtrl.text.trim()
                              : 'Not detected — tap Change network',
                          style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700),
                        ),
                      ],
                    ),
                  ),
                  TextButton(
                    onPressed: () => setState(() => _manualSsidEdit = !_manualSsidEdit),
                    child: Text(_manualSsidEdit ? 'Done' : 'Change network'),
                  ),
                ],
              ),
            ),
            if (_manualSsidEdit || _ssidCtrl.text.trim().isEmpty) ...[
              const SizedBox(height: 12),
              TextField(
                controller: _ssidCtrl,
                onChanged: (_) => setState(() {}),
                decoration: const InputDecoration(
                  labelText: 'Wi-Fi Network Name (SSID)',
                  prefixIcon: Icon(Icons.router_outlined),
                ),
              ),
            ],
            const SizedBox(height: 14),
            TextField(
              controller: _wifiPassCtrl,
              obscureText: !_showPassword,
              onChanged: (_) => setState(() {}),
              decoration: InputDecoration(
                labelText: 'Wi-Fi Password (enter manually)',
                prefixIcon: const Icon(Icons.lock_outline_rounded),
                suffixIcon: IconButton(
                  icon: Icon(_showPassword ? Icons.visibility_off : Icons.visibility),
                  onPressed: () => setState(() => _showPassword = !_showPassword),
                ),
              ),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: _popCtrl,
              decoration: const InputDecoration(
                labelText: 'Device PoP Code (printed on controller, optional)',
                prefixIcon: Icon(Icons.verified_user_outlined),
              ),
            ),
          ],
        );

      case 3:
        return Center(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                width: 84,
                height: 84,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: (_deviceOnline
                          ? AquaTheme.ok
                          : _watchdogTimedOut
                              ? AquaTheme.danger
                              : AquaTheme.amber)
                      .withValues(alpha: 0.14),
                  border: Border.all(
                    color: _deviceOnline
                        ? AquaTheme.ok
                        : _watchdogTimedOut
                            ? AquaTheme.danger
                            : AquaTheme.amber,
                  ),
                ),
                child: _watchdogRunning || (_busy && !_watchdogTimedOut)
                    ? const Padding(
                        padding: EdgeInsets.all(24),
                        child: CircularProgressIndicator(color: AquaTheme.amber),
                      )
                    : Icon(
                        _deviceOnline ? Icons.cloud_done_rounded : Icons.cloud_off_rounded,
                        color: _deviceOnline ? AquaTheme.ok : AquaTheme.danger,
                        size: 38,
                      ),
              ),
              const SizedBox(height: 18),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(99),
                  color: (_deviceOnline ? AquaTheme.ok : AquaTheme.danger).withValues(alpha: 0.16),
                  border: Border.all(color: _deviceOnline ? AquaTheme.ok : AquaTheme.danger),
                ),
                child: Text(
                  _deviceOnline ? '● HARDWARE ONLINE' : '● HARDWARE OFFLINE',
                  style: TextStyle(
                    fontFamily: 'monospace',
                    fontWeight: FontWeight.w800,
                    fontSize: 12,
                    color: _deviceOnline ? AquaTheme.ok : AquaTheme.danger,
                  ),
                ),
              ),
              const SizedBox(height: 14),
              Text(
                _watchdogMsg,
                textAlign: TextAlign.center,
                style: const TextStyle(color: AquaTheme.textSecondary, fontSize: 13),
              ),
              const SizedBox(height: 18),
              _checkRow('BLE credentials pushed to Main Node', _credsPushed),
              _checkRow(
                'Server Watchdog heartbeat received (${_lastSeenSec < 999999 ? '${_lastSeenSec}s ago' : 'waiting'})',
                _deviceOnline,
              ),
              if (_watchdogRunning)
                Padding(
                  padding: const EdgeInsets.only(top: 10),
                  child: Text(
                    'Watchdog check $_watchdogAttempt / 22',
                    style: const TextStyle(fontFamily: 'monospace', fontSize: 11, color: AquaTheme.textMuted),
                  ),
                ),
            ],
          ),
        );

      case 4:
        return ListView(
          children: [
            const Text(
              'Where is this controller placed?',
              style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
            ),
            const SizedBox(height: 6),
            const Text(
              'Enter the property address and exact tank placement so it appears in your dashboard header.',
              style: TextStyle(fontSize: 12.5, color: AquaTheme.textSecondary),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: _propertyNameCtrl,
              decoration: const InputDecoration(
                labelText: 'Property / Home Name',
                hintText: 'e.g. 314 MG Road, Unit 2',
                prefixIcon: Icon(Icons.home_outlined),
              ),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: _locationCtrl,
              decoration: const InputDecoration(
                labelText: 'Exact Placement Location',
                hintText: 'e.g. North Terrace Overhead Tank, Floor 3',
                prefixIcon: Icon(Icons.location_on_outlined),
              ),
            ),
            const SizedBox(height: 12),
            TextField(controller: _tankNameCtrl, decoration: const InputDecoration(labelText: 'Tank Name')),
            const SizedBox(height: 12),
            DropdownButtonFormField<String>(
              initialValue: _tankShape,
              dropdownColor: AquaTheme.surfaceElevated,
              items: const [
                DropdownMenuItem(value: 'cylindrical', child: Text('Cylindrical')),
                DropdownMenuItem(value: 'rectangular', child: Text('Rectangular')),
                DropdownMenuItem(value: 'custom', child: Text('Other / Custom')),
              ],
              onChanged: (v) => setState(() => _tankShape = v ?? 'cylindrical'),
            ),
            const SizedBox(height: 12),
            TextField(controller: _capacityCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Total Capacity (Litres)')),
            const SizedBox(height: 12),
            TextField(controller: _heightCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Tank Height (cm)')),
            const SizedBox(height: 12),
            if (_tankShape == 'cylindrical')
              TextField(controller: _diameterCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Diameter (cm)'))
            else if (_tankShape == 'rectangular') ...[
              TextField(controller: _lengthCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Length (cm)')),
              const SizedBox(height: 12),
              TextField(controller: _widthCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Width (cm)')),
            ],
            const SizedBox(height: 12),
            TextField(controller: _offsetCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Sensor Mount Offset (cm)')),
            const SizedBox(height: 12),
            TextField(controller: _emptyCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Empty Distance Calibration (cm)')),
            const SizedBox(height: 12),
            TextField(controller: _fullCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Full Distance Calibration (cm)')),
          ],
        );

      default:
        return Center(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(Icons.check_circle_rounded, color: AquaTheme.ok, size: 74),
              const SizedBox(height: 16),
              const Text('Setup Verified & Complete!', style: TextStyle(fontSize: 22, fontWeight: FontWeight.w800)),
              const SizedBox(height: 8),
              Text(
                '$_hardwareId is ${_deviceOnline ? "ONLINE" : "OFFLINE"} and linked to ${_tankNameCtrl.text}.',
                textAlign: TextAlign.center,
                style: const TextStyle(color: AquaTheme.textSecondary),
              ),
            ],
          ),
        );
    }
  }

  Widget _radioCard({
    required IconData icon,
    required String title,
    required bool ok,
    bool warningOnly = false,
    required String subtitle,
    required String actionLabel,
    required VoidCallback onAction,
  }) {
    final c = ok ? AquaTheme.ok : (warningOnly ? AquaTheme.amber : AquaTheme.danger);
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AquaTheme.surface,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: c.withValues(alpha: 0.45)),
      ),
      child: Row(
        children: [
          CircleAvatar(backgroundColor: c.withValues(alpha: 0.14), child: Icon(icon, color: c)),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('$title · ${ok ? 'ENABLED' : warningOnly ? 'NOT CONNECTED' : 'DISABLED'}',
                    style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: c)),
                const SizedBox(height: 2),
                Text(subtitle, style: const TextStyle(fontSize: 11, color: AquaTheme.textSecondary)),
              ],
            ),
          ),
          TextButton(onPressed: onAction, child: Text(actionLabel)),
        ],
      ),
    );
  }

  Widget _checkRow(String label, bool done) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(
            done ? Icons.check_circle_rounded : Icons.radio_button_unchecked_rounded,
            size: 16,
            color: done ? AquaTheme.ok : AquaTheme.textMuted,
          ),
          const SizedBox(width: 8),
          Text(label, style: const TextStyle(fontSize: 12)),
        ],
      ),
    );
  }

  Future<void> _onContinue() async {
    setState(() => _errorMsg = null);

    if (_step == 0) {
      setState(() => _step = 1);
      _scanBle();
      return;
    }

    if (_step == 1) {
      // Auto-refresh phone's connected Wi-Fi SSID when entering Wi-Fi Credentials step
      await _checkRadios();
      setState(() => _step = 2);
      return;
    }

    if (_step == 2) {
      setState(() => _step = 3);
      _pushAndVerifyWatchdog();
      return;
    }

    if (_step == 4) {
      final emptyCm = double.tryParse(_emptyCtrl.text) ?? 165;
      final fullCm = double.tryParse(_fullCtrl.text) ?? 15;
      if (emptyCm <= fullCm) {
        setState(() => _errorMsg = 'Empty distance must be greater than full distance.');
        return;
      }
      setState(() => _busy = true);
      try {
        final propId = _propertyId ?? await widget.controller.api.ensureDefaultProperty('Primary Property');
        await widget.controller.api.createTank({
          'propertyId': propId,
          'propertyName': _propertyNameCtrl.text.trim().isEmpty
              ? 'Primary Home'
              : _propertyNameCtrl.text.trim(),
          'location': _locationCtrl.text.trim(),
          'hardwareId': _hardwareId,
          if (_provisionedDeviceId != null) 'deviceId': _provisionedDeviceId,
          'name': _tankNameCtrl.text.trim(),
          'shape': _tankShape,
          'capacityLiters': double.tryParse(_capacityCtrl.text) ?? 2000,
          'heightCm': double.tryParse(_heightCtrl.text) ?? 160,
          'diameterCm': _tankShape == 'cylindrical' ? double.tryParse(_diameterCtrl.text) : null,
          'lengthCm': _tankShape == 'rectangular' ? double.tryParse(_lengthCtrl.text) : null,
          'widthCm': _tankShape == 'rectangular' ? double.tryParse(_widthCtrl.text) : null,
          'sensorMountOffsetCm': double.tryParse(_offsetCtrl.text) ?? 5,
          'emptyDistanceCm': emptyCm,
          'fullDistanceCm': fullCm,
        });
        setState(() => _step = 5);
      } catch (e) {
        setState(() => _errorMsg = e.toString().replaceFirst('Exception: ', ''));
      } finally {
        if (mounted) setState(() => _busy = false);
      }
      return;
    }

    if (_step == 5) {
      await widget.controller.refreshDevices();
      if (mounted) Navigator.pop(context);
      return;
    }

    setState(() => _step++);
  }
}
