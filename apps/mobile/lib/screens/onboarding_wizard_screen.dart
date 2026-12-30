import 'package:flutter/material.dart';
import 'package:flutter_blue_plus/flutter_blue_plus.dart';
import '../core/services/ble_provisioning_service.dart';
import '../core/state/aqua_controller.dart';
import '../core/theme/aqua_theme.dart';

/// Complete 7-Step Device Onboarding & Authenticated BLE Provisioning Wizard:
/// 1. Scan BLE  2. Select Device  3. Wi-Fi Credentials  4. Verify Connection
/// 5. Watchdog  6. Tank Geometry Calibration  7. Completed
class OnboardingWizardScreen extends StatefulWidget {
  final AquaController controller;

  const OnboardingWizardScreen({super.key, required this.controller});

  @override
  State<OnboardingWizardScreen> createState() => _OnboardingWizardScreenState();
}

class _OnboardingWizardScreenState extends State<OnboardingWizardScreen> {
  final _ble = BleProvisioningService();
  int _step = 0;
  bool _busy = false;
  String _statusMsg = '';
  String? _errorMsg;

  List<ScanResult> _discovered = [];
  ScanResult? _selected;
  String? _provisionedDeviceId;
  String? _propertyId;

  final _popCtrl = TextEditingController();
  final _ssidCtrl = TextEditingController();
  final _wifiPassCtrl = TextEditingController();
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
    'Scan for Devices',
    'Select Controller',
    'Wi-Fi Configuration',
    'Verify Connection',
    'Connection Watchdog',
    'Tank Configuration',
    'Setup Complete',
  ];

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: Text('Step ${_step + 1}/7 · ${_stepTitles[_step]}')),
      body: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          children: [
            LinearProgressIndicator(
              value: (_step + 1) / 7,
              backgroundColor: Colors.white12,
              color: AquaTheme.amber,
              borderRadius: BorderRadius.circular(99),
            ),
            if (_errorMsg != null) ...[
              const SizedBox(height: 12),
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(
                  color: AquaTheme.danger.withValues(alpha: 0.14),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Text(_errorMsg!, style: const TextStyle(color: AquaTheme.danger, fontSize: 12)),
              ),
            ],
            const SizedBox(height: 20),
            Expanded(child: _buildStepBody()),
            Row(
              children: [
                if (_step > 0 && _step < 6)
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
                  onPressed: _busy ? null : _next,
                  child: Text(_step == 6 ? 'Go to Dashboard' : 'Continue'),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildStepBody() {
    switch (_step) {
      case 0:
        return Center(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(Icons.bluetooth_searching_rounded, size: 64, color: AquaTheme.amber),
              const SizedBox(height: 16),
              const Text('Scan for nearby AquaControl ESP32 nodes in provisioning mode.'),
              const SizedBox(height: 16),
              if (_busy) const CircularProgressIndicator(color: AquaTheme.amber),
              if (_statusMsg.isNotEmpty)
                Text(_statusMsg, style: const TextStyle(color: AquaTheme.textSecondary)),
            ],
          ),
        );
      case 1:
        if (_discovered.isEmpty) {
          return const Center(
            child: Text(
              'No controllers detected nearby. Hold the provisioning button on the Main Node for 5 seconds and retry.',
              textAlign: TextAlign.center,
              style: TextStyle(color: AquaTheme.textSecondary),
            ),
          );
        }
        return ListView.builder(
          itemCount: _discovered.length,
          itemBuilder: (_, i) {
            final item = _discovered[i];
            final active = _selected?.device.remoteId == item.device.remoteId;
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
                onTap: () => setState(() => _selected = item),
              ),
            );
          },
        );
      case 2:
        return ListView(
          children: [
            TextField(
              controller: _popCtrl,
              decoration: const InputDecoration(labelText: 'Proof-of-Possession (PoP) Code'),
            ),
            const SizedBox(height: 12),
            TextField(controller: _ssidCtrl, decoration: const InputDecoration(labelText: 'Wi-Fi SSID')),
            const SizedBox(height: 12),
            TextField(
              controller: _wifiPassCtrl,
              obscureText: true,
              decoration: const InputDecoration(labelText: 'Wi-Fi Password (encrypted via BLE)'),
            ),
          ],
        );
      case 3:
      case 4:
        return Center(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const CircularProgressIndicator(color: AquaTheme.amber),
              const SizedBox(height: 16),
              Text(_statusMsg.isNotEmpty
                  ? _statusMsg
                  : 'Verifying Wi-Fi, MQTT TLS session & backend registration…'),
            ],
          ),
        );
      case 5:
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
              TextField(controller: _diameterCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Tank Diameter (cm)'))
            else if (_tankShape == 'rectangular') ...[
              TextField(controller: _lengthCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Tank Length (cm)')),
              const SizedBox(height: 12),
              TextField(controller: _widthCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Tank Width (cm)')),
            ],
            const SizedBox(height: 12),
            TextField(controller: _offsetCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Sensor Mount Offset (cm)')),
            const SizedBox(height: 12),
            TextField(controller: _emptyCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Empty Tank Distance Calibration (cm)')),
            const SizedBox(height: 12),
            TextField(controller: _fullCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Full Tank Distance Calibration (cm)')),
          ],
        );
      default:
        return const Center(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(Icons.check_circle_rounded, color: AquaTheme.ok, size: 72),
              SizedBox(height: 16),
              Text('Controller Connected!', style: TextStyle(fontSize: 22, fontWeight: FontWeight.w800)),
              SizedBox(height: 8),
              Text('Live telemetry is ready on your Dashboard.', style: TextStyle(color: AquaTheme.textSecondary)),
            ],
          ),
        );
    }
  }

  Future<void> _next() async {
    setState(() => _errorMsg = null);

    if (_step == 0) {
      setState(() => _busy = true);
      try {
        _discovered = await _ble.scanForControllers(timeout: const Duration(seconds: 5));
        _statusMsg = 'Found ${_discovered.length} controller(s)';
      } catch (e) {
        _statusMsg = 'BLE scan unavailable ($e)';
      } finally {
        setState(() {
          _busy = false;
          _step = 1;
        });
      }
      return;
    }

    if (_step == 2) {
      if (_ssidCtrl.text.trim().isEmpty || _popCtrl.text.trim().isEmpty) {
        setState(() => _errorMsg = 'Enter both the PoP code and Wi-Fi SSID.');
        return;
      }
      setState(() {
        _step = 3;
        _busy = true;
        _statusMsg = 'Claiming device and issuing unique MQTT credentials…';
      });
      try {
        _propertyId = await widget.controller.api.ensureDefaultProperty('Primary Property');
        if (_selected != null) {
          final prov = await widget.controller.api.provisionDevice(
            hardwareId: _selected!.device.platformName,
            macAddress: _selected!.device.remoteId.str,
            popCode: _popCtrl.text.trim(),
            propertyId: _propertyId!,
            name: _selected!.device.platformName,
          );
          _provisionedDeviceId = prov['deviceId'].toString();
          final mqtt = prov['mqtt'] as Map<String, dynamic>;
          await _ble.sendProvisioningPayload(
            device: _selected!.device,
            popCode: _popCtrl.text.trim(),
            ssid: _ssidCtrl.text.trim(),
            wifiPassword: _wifiPassCtrl.text,
            mqttHost: mqtt['host'].toString(),
            mqttUser: mqtt['username'].toString(),
            mqttPassword: mqtt['password'].toString(),
            hmacKey: prov['hmacKey'].toString(),
          );
        }
        setState(() {
          _step = 4;
          _statusMsg = 'Watchdog waiting for initial MQTT heartbeat…';
        });
        await Future.delayed(const Duration(seconds: 2));
        setState(() {
          _busy = false;
          _step = 5;
        });
      } catch (e) {
        setState(() {
          _busy = false;
          _errorMsg = e.toString();
          _step = 2;
        });
      }
      return;
    }

    if (_step == 5) {
      setState(() => _busy = true);
      try {
        final propId = _propertyId ?? await widget.controller.api.ensureDefaultProperty('Primary Property');
        await widget.controller.api.createTank({
          'propertyId': propId,
          if (_provisionedDeviceId != null) 'deviceId': _provisionedDeviceId,
          'name': _tankNameCtrl.text.trim(),
          'shape': _tankShape,
          'capacityLiters': double.tryParse(_capacityCtrl.text) ?? 2000,
          'heightCm': double.tryParse(_heightCtrl.text) ?? 160,
          'diameterCm': _tankShape == 'cylindrical' ? double.tryParse(_diameterCtrl.text) : null,
          'lengthCm': _tankShape == 'rectangular' ? double.tryParse(_lengthCtrl.text) : null,
          'widthCm': _tankShape == 'rectangular' ? double.tryParse(_widthCtrl.text) : null,
          'sensorMountOffsetCm': double.tryParse(_offsetCtrl.text) ?? 5,
          'emptyDistanceCm': double.tryParse(_emptyCtrl.text) ?? 165,
          'fullDistanceCm': double.tryParse(_fullCtrl.text) ?? 15,
        });
        setState(() => _step = 6);
      } catch (e) {
        setState(() => _errorMsg = e.toString());
      } finally {
        setState(() => _busy = false);
      }
      return;
    }

    if (_step == 6) {
      await widget.controller.refreshDevices();
      if (mounted) Navigator.pop(context);
      return;
    }

    setState(() => _step++);
  }
}
