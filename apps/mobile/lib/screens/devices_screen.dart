import 'package:flutter/material.dart';
import '../core/models/models.dart';
import '../core/state/aqua_controller.dart';
import '../core/theme/aqua_theme.dart';
import '../widgets/node_link_animation.dart';
import 'onboarding_wizard_screen.dart';

class DevicesScreen extends StatefulWidget {
  final AquaController controller;

  const DevicesScreen({super.key, required this.controller});

  @override
  State<DevicesScreen> createState() => _DevicesScreenState();
}

class _DevicesScreenState extends State<DevicesScreen> {
  String? _expandedId;

  @override
  Widget build(BuildContext context) {
    final devices = widget.controller.devices;

    return ListView(
      padding: const EdgeInsets.all(18),
      children: [
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            const Text('Devices', style: TextStyle(fontSize: 22, fontWeight: FontWeight.w800)),
            ElevatedButton.icon(
              style: ElevatedButton.styleFrom(
                backgroundColor: AquaTheme.water,
                foregroundColor: AquaTheme.canvasDeep,
                shape: const StadiumBorder(),
              ),
              icon: const Icon(Icons.add_circle_outline_rounded, size: 18),
              label: const Text('Add'),
              onPressed: () => Navigator.push(
                context,
                MaterialPageRoute(
                  builder: (_) => OnboardingWizardScreen(controller: widget.controller),
                ),
              ),
            ),
          ],
        ),
        const SizedBox(height: 16),
        if (devices.isEmpty)
          const Padding(
            padding: EdgeInsets.only(top: 60),
            child: Center(
              child: Text(
                'No registered devices yet.',
                style: TextStyle(color: AquaTheme.textSecondary),
              ),
            ),
          ),
        ...devices.map((d) => _buildDeviceCard(d)),
      ],
    );
  }

  Widget _buildDeviceCard(TankDeviceModel d) {
    final expanded = _expandedId == d.deviceId;
    return Container(
      margin: const EdgeInsets.only(bottom: 14),
      decoration: BoxDecoration(
        color: AquaTheme.surface,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: expanded ? AquaTheme.borderAmber : AquaTheme.border),
      ),
      child: InkWell(
        borderRadius: BorderRadius.circular(20),
        onTap: () => setState(() => _expandedId = expanded ? null : d.deviceId),
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  CircleAvatar(
                    backgroundColor: (d.mainOnline ? AquaTheme.ok : AquaTheme.danger).withValues(alpha: 0.14),
                    child: Icon(
                      d.mainOnline ? Icons.sensors_rounded : Icons.sensors_off_rounded,
                      color: d.mainOnline ? AquaTheme.ok : AquaTheme.danger,
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(d.deviceName, style: const TextStyle(fontWeight: FontWeight.w700)),
                        Text(
                          '${d.hardwareId} · ${d.tankName}',
                          style: const TextStyle(fontSize: 11, fontFamily: 'monospace', color: AquaTheme.textSecondary),
                        ),
                      ],
                    ),
                  ),
                  Chip(
                    label: Text(
                      d.mainOnline ? 'ONLINE' : 'OFFLINE',
                      style: TextStyle(
                        fontSize: 10,
                        fontWeight: FontWeight.w700,
                        color: d.mainOnline ? AquaTheme.ok : AquaTheme.danger,
                      ),
                    ),
                    backgroundColor: (d.mainOnline ? AquaTheme.ok : AquaTheme.danger).withValues(alpha: 0.12),
                    side: BorderSide.none,
                  ),
                ],
              ),
              if (expanded) ...[
                const SizedBox(height: 16),
                NodeLinkAnimation(
                  mainOnline: d.mainOnline,
                  subOnline: d.subOnline,
                  rssiDbm: d.espnowRssiDbm,
                  lastCommLabel: d.lastEspnowAt?.toIso8601String().substring(11, 19) ?? 'Never',
                ),
                const SizedBox(height: 14),
                _detailRow('Device ID', d.hardwareId),
                _detailRow('MAC Address', d.macAddress),
                _detailRow('Firmware', 'v${d.firmwareVersion}'),
                _detailRow('Main Node', d.mainOnline ? 'Online' : 'Offline'),
                _detailRow('Sub Node', d.subOnline ? 'Online' : 'Offline'),
                _detailRow('Wi-Fi Signal', '${d.wifiRssiDbm} dBm'),
                _detailRow('MQTT', d.mqttConnected ? 'Connected' : 'Disconnected'),
                _detailRow('Uptime', '${d.uptimeSec ~/ 3600} hrs'),
                const SizedBox(height: 14),
                SizedBox(
                  width: double.infinity,
                  child: OutlinedButton.icon(
                    style: OutlinedButton.styleFrom(
                      foregroundColor: AquaTheme.danger,
                      side: BorderSide(color: AquaTheme.danger.withValues(alpha: 0.5)),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                    ),
                    icon: const Icon(Icons.delete_outline_rounded, size: 18),
                    label: const Text('Remove Device'),
                    onPressed: () => _confirmRemove(d),
                  ),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }

  Widget _detailRow(String k, String v) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(k, style: const TextStyle(fontSize: 12, color: AquaTheme.textSecondary)),
          Text(v, style: const TextStyle(fontSize: 12, fontFamily: 'monospace', fontWeight: FontWeight.w600)),
        ],
      ),
    );
  }

  Future<void> _confirmRemove(TankDeviceModel d) async {
    bool factoryReset = true;
    final ctrl = TextEditingController();
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) => AlertDialog(
          backgroundColor: AquaTheme.surface,
          title: const Text('Remove & Revoke Device'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'Cloud & MQTT credentials will be revoked immediately. If the device is offline, factory reset is queued for its next connection.',
                style: TextStyle(fontSize: 12, color: AquaTheme.textSecondary),
              ),
              const SizedBox(height: 12),
              CheckboxListTile(
                contentPadding: EdgeInsets.zero,
                value: factoryReset,
                activeColor: AquaTheme.amber,
                title: const Text('Queue hardware factory reset', style: TextStyle(fontSize: 13)),
                onChanged: (v) => setModalState(() => factoryReset = v ?? true),
              ),
              TextField(
                controller: ctrl,
                decoration: InputDecoration(
                  labelText: 'Type ${d.hardwareId} to confirm',
                ),
              ),
            ],
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
            ElevatedButton(
              style: ElevatedButton.styleFrom(backgroundColor: AquaTheme.danger, foregroundColor: Colors.white),
              onPressed: () => Navigator.pop(ctx, ctrl.text.trim() == d.hardwareId),
              child: const Text('Confirm Removal'),
            ),
          ],
        ),
      ),
    );

    if (confirmed == true) {
      await widget.controller.api.decommissionDevice(
        deviceId: d.deviceId,
        confirmHardwareId: d.hardwareId,
        factoryReset: factoryReset,
      );
      await widget.controller.refreshDevices();
    }
  }
}
