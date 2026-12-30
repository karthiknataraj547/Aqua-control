import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:flutter/material.dart';
import 'package:flutter_blue_plus/flutter_blue_plus.dart';
import 'package:network_info_plus/network_info_plus.dart';
import '../core/services/ble_provisioning_service.dart';
import '../core/state/aqua_controller.dart';
import '../core/theme/aqua_theme.dart';

/// Proper AquaControl Device Setup Wizard:
/// 1. Verify Wi-Fi Connection (MANDATORY — only proceeds when Wi-Fi is verified; ONLY asks for password!)
/// 2. Optional Bluetooth (BLE) Pairing — can be skipped to pair manually / later
/// 3. Controller Identity & PoP Code
/// 4. Device Provisioning & Connection Check
/// 5. Tank Geometry Calibration (Cylindrical / Rectangular / Custom)
/// 6. Setup Complete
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
  bool _wifiVerified = false;
  bool _checkingWifi = false;
  String? _detectedSsid;
  bool _skipBluetooth = false;
  String _statusMsg = '';
  String? _errorMsg;

  List<ScanResult> _discovered = [];
  ScanResult? _selectedBle;
  String? _provisionedDeviceId;
  String? _propertyId;

  final _wifiPassCtrl = TextEditingController();
  final _hardwareIdCtrl = TextEditingController(text: 'AQC-MAIN-0001');
  final _popCtrl = TextEditingController();
  final _tankNameCtrl = TextEditingController(text: 'Overhead Tank');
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
    'Connect Wi-Fi',
    'Pair Controller',
    'Controller Details',
    'Verify Setup',
    'Tank Calibration',
    'Ready',
  ];

  @override
  void initState() {
    super.initState();
    _verifyWifiConnection();
  }

  @override
  void dispose() {
    _wifiPassCtrl.dispose();
    _hardwareIdCtrl.dispose();
    _popCtrl.dispose();
    _tankNameCtrl.dispose();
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

  Future<void> _verifyWifiConnection() async {
    setState(() {
      _checkingWifi = true;
      _errorMsg = null;
    });
    try {
      final results = await Connectivity().checkConnectivity();
      final onWifi = results.contains(ConnectivityResult.wifi);
      String? ssid;
      if (onWifi) {
        ssid = await _networkInfo.getWifiName();
        if (ssid != null) {
          ssid = ssid.replaceAll('"', '').trim();
          if (ssid.isEmpty || ssid == '<unknown ssid>') ssid = null;
        }
      }
      if (mounted) {
        setState(() {
          _wifiVerified = onWifi;
          _detectedSsid = ssid;
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _wifiVerified = false;
          _detectedSsid = null;
          _errorMsg = 'Could not verify Wi-Fi status: $e';
        });
      }
    } finally {
      if (mounted) setState(() => _checkingWifi = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final canContinue = switch (_step) {
      0 => _wifiVerified && _wifiPassCtrl.text.isNotEmpty && !_checkingWifi,
      1 => _skipBluetooth || _selectedBle != null,
      2 => _hardwareIdCtrl.text.trim().isNotEmpty,
      _ => !_busy,
    };

    return Scaffold(
      appBar: AppBar(title: Text('Setup ${_step + 1}/6 · ${_stepTitles[_step]}')),
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(20),
          child: Column(
            children: [
              // Step indicator dots
              Row(
                children: List.generate(6, (i) {
                  final done = i <= _step;
                  return Expanded(
                    child: Container(
                      height: 4,
                      margin: const EdgeInsets.symmetric(horizontal: 2),
                      decoration: BoxDecoration(
                        color: done ? AquaTheme.amber : Colors.white12,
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
                  ElevatedButton(
                    style: ElevatedButton.styleFrom(
                      backgroundColor: AquaTheme.amber,
                      foregroundColor: AquaTheme.canvasDeep,
                      padding: const EdgeInsets.symmetric(horizontal: 28, vertical: 13),
                      shape: const StadiumBorder(),
                    ),
                    onPressed: (_busy || !canContinue) ? null : _onContinue,
                    child: Text(
                      _step == 5 ? 'Go to Dashboard' : 'Continue',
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
      // STEP 1: Mandatory Wi-Fi verification — ONLY asks for Wi-Fi password
      case 0:
        return ListView(
          children: [
            Container(
              padding: const EdgeInsets.all(18),
              decoration: BoxDecoration(
                color: AquaTheme.surface,
                borderRadius: BorderRadius.circular(20),
                border: Border.all(
                  color: _wifiVerified
                      ? AquaTheme.ok.withValues(alpha: 0.5)
                      : AquaTheme.danger.withValues(alpha: 0.5),
                ),
              ),
              child: Row(
                children: [
                  CircleAvatar(
                    backgroundColor: (_wifiVerified ? AquaTheme.ok : AquaTheme.danger)
                        .withValues(alpha: 0.14),
                    child: Icon(
                      _wifiVerified ? Icons.wifi_rounded : Icons.wifi_off_rounded,
                      color: _wifiVerified ? AquaTheme.ok : AquaTheme.danger,
                    ),
                  ),
                  const SizedBox(width: 14),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          _checkingWifi
                              ? 'Checking Wi-Fi connection…'
                              : _wifiVerified
                                  ? 'Wi-Fi Verified'
                                  : 'Connect to Wi-Fi Required',
                          style: TextStyle(
                            fontSize: 15,
                            fontWeight: FontWeight.w700,
                            color: _wifiVerified ? AquaTheme.ok : AquaTheme.danger,
                          ),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          _wifiVerified
                              ? (_detectedSsid != null
                                  ? 'Connected to: $_detectedSsid'
                                  : 'Active Wi-Fi connection detected')
                              : 'Turn on Wi-Fi and connect to your home 2.4 GHz network, then tap Re-check.',
                          style: const TextStyle(fontSize: 12, color: AquaTheme.textSecondary),
                        ),
                      ],
                    ),
                  ),
                  IconButton(
                    tooltip: 'Re-check Wi-Fi',
                    onPressed: _checkingWifi ? null : _verifyWifiConnection,
                    icon: _checkingWifi
                        ? const SizedBox(
                            width: 18,
                            height: 18,
                            child: CircularProgressIndicator(strokeWidth: 2, color: AquaTheme.amber),
                          )
                        : const Icon(Icons.refresh_rounded, color: AquaTheme.amber),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 20),
            const Text(
              'Enter Wi-Fi Password',
              style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700),
            ),
            const SizedBox(height: 6),
            const Text(
              'Only your Wi-Fi password is required. We automatically use your verified connected Wi-Fi network.',
              style: TextStyle(fontSize: 12, color: AquaTheme.textSecondary),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: _wifiPassCtrl,
              enabled: _wifiVerified,
              obscureText: true,
              onChanged: (_) => setState(() {}),
              decoration: const InputDecoration(
                labelText: 'Wi-Fi Password',
                prefixIcon: Icon(Icons.lock_outline_rounded),
              ),
            ),
          ],
        );

      // STEP 2: Optional Bluetooth Pairing
      case 1:
        return ListView(
          children: [
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: AquaTheme.surface,
                borderRadius: BorderRadius.circular(18),
                border: Border.all(color: AquaTheme.border),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'Bluetooth Pairing (Optional)',
                    style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700),
                  ),
                  const SizedBox(height: 6),
                  const Text(
                    'Bluetooth is not mandatory. You can scan for a nearby ESP32 controller now, or skip Bluetooth and finish setup with your device ID.',
                    style: TextStyle(fontSize: 12, color: AquaTheme.textSecondary),
                  ),
                  const SizedBox(height: 14),
                  Row(
                    children: [
                      Expanded(
                        child: ElevatedButton.icon(
                          style: ElevatedButton.styleFrom(
                            backgroundColor: AquaTheme.amber,
                            foregroundColor: AquaTheme.canvasDeep,
                          ),
                          icon: const Icon(Icons.bluetooth_searching_rounded, size: 18),
                          label: const Text('Scan Bluetooth'),
                          onPressed: _busy ? null : _scanBle,
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: OutlinedButton(
                          style: OutlinedButton.styleFrom(
                            side: BorderSide(
                              color: _skipBluetooth ? AquaTheme.amber : AquaTheme.border,
                            ),
                            foregroundColor:
                                _skipBluetooth ? AquaTheme.amberBright : AquaTheme.textPrimary,
                          ),
                          onPressed: () {
                            setState(() {
                              _skipBluetooth = true;
                              _selectedBle = null;
                            });
                          },
                          child: Text(_skipBluetooth ? 'Bluetooth Skipped ✓' : 'Skip Bluetooth'),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
            const SizedBox(height: 14),
            if (_busy)
              const Center(
                child: Padding(
                  padding: EdgeInsets.all(20),
                  child: CircularProgressIndicator(color: AquaTheme.amber),
                ),
              ),
            if (_statusMsg.isNotEmpty)
              Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: Text(_statusMsg, style: const TextStyle(fontSize: 12, color: AquaTheme.textSecondary)),
              ),
            ..._discovered.map((item) {
              final active = _selectedBle?.device.remoteId == item.device.remoteId;
              return Card(
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(16),
                  side: BorderSide(color: active ? AquaTheme.amber : AquaTheme.border),
                ),
                child: ListTile(
                  leading: const Icon(Icons.memory_rounded, color: AquaTheme.amber),
                  title: Text(item.device.platformName),
                  subtitle: Text('RSSI ${item.rssi} dBm · ${item.device.remoteId.str}'),
                  trailing: active ? const Icon(Icons.check_circle, color: AquaTheme.ok) : null,
                  onTap: () {
                    setState(() {
                      _selectedBle = item;
                      _skipBluetooth = false;
                      _hardwareIdCtrl.text = item.device.platformName;
                    });
                  },
                ),
              );
            }),
          ],
        );

      // STEP 3: Controller ID & PoP
      case 2:
        return ListView(
          children: [
            const Text(
              'Controller Identity',
              style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700),
            ),
            const SizedBox(height: 6),
            Text(
              _skipBluetooth
                  ? 'Enter the Hardware ID printed on your AquaControl box (PoP is optional when Bluetooth is skipped).'
                  : 'Confirm the device ID and enter the Proof-of-Possession (PoP) code.',
              style: const TextStyle(fontSize: 12, color: AquaTheme.textSecondary),
            ),
            const SizedBox(height: 16),
            TextField(
              controller: _hardwareIdCtrl,
              onChanged: (_) => setState(() {}),
              decoration: const InputDecoration(labelText: 'Hardware ID (e.g. AQC-MAIN-0001)'),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: _popCtrl,
              decoration: InputDecoration(
                labelText: _skipBluetooth
                    ? 'PoP Code (optional)'
                    : 'Proof-of-Possession (PoP) Code',
              ),
            ),
          ],
        );

      // STEP 4: Provisioning / Watchdog
      case 3:
        return Center(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const CircularProgressIndicator(color: AquaTheme.amber),
              const SizedBox(height: 16),
              Text(
                _statusMsg.isNotEmpty ? _statusMsg : 'Configuring controller & cloud link…',
                textAlign: TextAlign.center,
                style: const TextStyle(color: AquaTheme.textSecondary),
              ),
            ],
          ),
        );

      // STEP 5: Tank Geometry Calibration
      case 4:
        return ListView(
          children: [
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

      // STEP 6: Complete
      default:
        return Center(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(Icons.check_circle_rounded, color: AquaTheme.ok, size: 74),
              const SizedBox(height: 16),
              const Text('Tank Setup Complete!', style: TextStyle(fontSize: 22, fontWeight: FontWeight.w800)),
              const SizedBox(height: 8),
              Text(
                _skipBluetooth
                    ? 'Saved ${_tankNameCtrl.text} (${_hardwareIdCtrl.text}). You can pair Bluetooth later when near the controller.'
                    : 'Controller provisioned and linked to ${_tankNameCtrl.text}.',
                textAlign: TextAlign.center,
                style: const TextStyle(color: AquaTheme.textSecondary),
              ),
            ],
          ),
        );
    }
  }

  Future<void> _scanBle() async {
    setState(() {
      _busy = true;
      _errorMsg = null;
      _statusMsg = 'Scanning for nearby AquaControl BLE controllers…';
    });
    try {
      final list = await _ble.scanForControllers(timeout: const Duration(seconds: 5));
      setState(() {
        _discovered = list;
        _statusMsg = list.isEmpty
            ? 'No controllers found nearby. You can tap "Skip Bluetooth" to continue.'
            : 'Found ${list.length} controller(s). Select one to continue.';
      });
    } catch (e) {
      setState(() {
        _statusMsg = 'Bluetooth unavailable — you can tap "Skip Bluetooth" to proceed.';
      });
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _onContinue() async {
    setState(() => _errorMsg = null);

    if (_step == 0) {
      if (!_wifiVerified) {
        setState(() => _errorMsg = 'Please connect to Wi-Fi and verify before proceeding.');
        return;
      }
      if (_wifiPassCtrl.text.isEmpty) {
        setState(() => _errorMsg = 'Please enter your Wi-Fi password.');
        return;
      }
      setState(() => _step = 1);
      return;
    }

    if (_step == 2) {
      setState(() {
        _step = 3;
        _busy = true;
        _statusMsg = _skipBluetooth
            ? 'Saving controller identity without Bluetooth…'
            : 'Transferring encrypted Wi-Fi credentials via Bluetooth…';
      });
      try {
        _propertyId = await widget.controller.api.ensureDefaultProperty('Primary Property');
        if (!_skipBluetooth && _selectedBle != null) {
          final prov = await widget.controller.api.provisionDevice(
            hardwareId: _hardwareIdCtrl.text.trim(),
            macAddress: _selectedBle!.device.remoteId.str,
            popCode: _popCtrl.text.trim(),
            propertyId: _propertyId!,
            name: _hardwareIdCtrl.text.trim(),
          );
          _provisionedDeviceId = prov['deviceId'].toString();
          final mqtt = prov['mqtt'] as Map<String, dynamic>;
          await _ble.sendProvisioningPayload(
            device: _selectedBle!.device,
            popCode: _popCtrl.text.trim(),
            ssid: _detectedSsid ?? 'Verified-WiFi',
            wifiPassword: _wifiPassCtrl.text,
            mqttHost: mqtt['host'].toString(),
            mqttUser: mqtt['username'].toString(),
            mqttPassword: mqtt['password'].toString(),
            hmacKey: prov['hmacKey'].toString(),
          );
        } else {
          await Future.delayed(const Duration(milliseconds: 600));
        }
        setState(() {
          _busy = false;
          _step = 4;
        });
      } catch (e) {
        setState(() {
          _busy = false;
          _errorMsg = e.toString().replaceFirst('Exception: ', '');
          _step = 2;
        });
      }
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
          'hardwareId': _hardwareIdCtrl.text.trim(),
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
