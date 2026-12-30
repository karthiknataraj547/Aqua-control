import 'package:flutter/material.dart';
import '../core/models/models.dart';
import '../core/state/aqua_controller.dart';
import '../core/theme/aqua_theme.dart';
import '../widgets/tank_3d_view.dart';
import '../widgets/pump_control_card.dart';
import '../widgets/stat_tile.dart';
import 'onboarding_wizard_screen.dart';

class DashboardScreen extends StatelessWidget {
  final AquaController controller;

  const DashboardScreen({super.key, required this.controller});

  @override
  Widget build(BuildContext context) {
    final device = controller.activeDevice;

    // Required empty state before any device is connected
    if (device == null) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(28),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                width: 84,
                height: 84,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: AquaTheme.amber.withValues(alpha: 0.12),
                  border: Border.all(color: AquaTheme.borderAmber),
                ),
                child: const Icon(Icons.water_damage_outlined, color: AquaTheme.amber, size: 38),
              ),
              const SizedBox(height: 20),
              const Text(
                'No devices connected',
                style: TextStyle(fontSize: 22, fontWeight: FontWeight.w800),
              ),
              const SizedBox(height: 8),
              const Text(
                'Connect your smart water tank controller to start monitoring your water level.',
                textAlign: TextAlign.center,
                style: TextStyle(color: AquaTheme.textSecondary, height: 1.4),
              ),
              const SizedBox(height: 24),
              ElevatedButton.icon(
                style: ElevatedButton.styleFrom(
                  backgroundColor: AquaTheme.amber,
                  foregroundColor: AquaTheme.canvasDeep,
                  padding: const EdgeInsets.symmetric(horizontal: 26, vertical: 14),
                  shape: const StadiumBorder(),
                ),
                icon: const Icon(Icons.add_rounded),
                label: const Text('Add Device', style: TextStyle(fontWeight: FontWeight.w700)),
                onPressed: () {
                  Navigator.push(
                    context,
                    MaterialPageRoute(
                      builder: (_) => OnboardingWizardScreen(controller: controller),
                    ),
                  );
                },
              ),
            ],
          ),
        ),
      );
    }

    return RefreshIndicator(
      color: AquaTheme.amber,
      onRefresh: controller.refreshDevices,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(18, 14, 18, 24),
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'AQUACONTROL',
                    style: TextStyle(
                      fontSize: 10,
                      letterSpacing: 2.2,
                      color: AquaTheme.amber,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    device.tankName,
                    style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w800),
                  ),
                ],
              ),
              IconButton.filled(
                style: IconButton.styleFrom(
                  backgroundColor: AquaTheme.amber,
                  foregroundColor: AquaTheme.canvasDeep,
                ),
                onPressed: () {
                  Navigator.push(
                    context,
                    MaterialPageRoute(
                      builder: (_) => OnboardingWizardScreen(controller: controller),
                    ),
                  );
                },
                icon: const Icon(Icons.add_rounded),
              ),
            ],
          ),
          const SizedBox(height: 18),

          // Interactive 3D Overhead Water Tank Visualization (live MQTT/WS data)
          Tank3DView(
            levelPct: device.waterLevelPct,
            volumeLiters: device.waterVolumeL,
            capacityLiters: device.capacityLiters,
            pumpRunning: device.pumpState == PumpState.running,
            sensorConnected: device.subOnline && device.sensorValid,
            tankName: device.tankName,
          ),
          const SizedBox(height: 16),

          // Dedicated Pump Control Card with latched Emergency STOP
          PumpControlCard(
            device: device,
            onManualOn: () => _run(context, () => controller.sendCommand('pump_on')),
            onManualOff: () => _run(context, () => controller.sendCommand('pump_off')),
            onToggleMode: () => _run(
              context,
              () => controller.sendCommand(
                'set_mode',
                payload: {'mode': device.pumpMode == PumpMode.auto ? 'manual' : 'auto'},
              ),
            ),
            onEmergencyStop: () => _run(context, () => controller.sendCommand('estop')),
            onClearEStop: () => _run(context, () => controller.sendCommand('clear_estop')),
          ),
          const SizedBox(height: 16),

          // 4 Water Statistics Tiles (%, ppm, L, pump duration)
          GridView.count(
            crossAxisCount: 2,
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            mainAxisSpacing: 12,
            crossAxisSpacing: 12,
            childAspectRatio: 1.32,
            children: [
              StatTile(
                value: device.subOnline ? '${device.waterLevelPct.toStringAsFixed(0)} %' : '-- %',
                label: 'Water level',
                sublabel: 'Current tank level',
                accent: AquaTheme.water,
                icon: Icons.water_rounded,
              ),
              StatTile(
                value: device.subOnline ? '${device.tdsPpm.toStringAsFixed(0)} ppm' : '-- ppm',
                label: 'TDS value',
                sublabel: 'Water quality (mg/L)',
                accent: AquaTheme.ok,
                icon: Icons.science_outlined,
              ),
              StatTile(
                value: '${device.dailyConsumptionL.toStringAsFixed(0)} L',
                label: 'Daily consumption',
                sublabel: 'Average litres per day',
                accent: AquaTheme.amber,
                icon: Icons.local_drink_outlined,
              ),
              StatTile(
                value: device.pumpState == PumpState.running ? 'ON' : 'OFF',
                label: 'Pump status',
                sublabel: '${device.runningDurationSec ~/ 60} min total runtime',
                accent: device.pumpState == PumpState.running ? AquaTheme.amberBright : AquaTheme.textSecondary,
                icon: Icons.timer_outlined,
              ),
            ],
          ),
        ],
      ),
    );
  }

  Future<void> _run(BuildContext context, Future<void> Function() action) async {
    try {
      await action();
    } catch (e) {
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(backgroundColor: AquaTheme.danger, content: Text(e.toString())),
        );
      }
    }
  }
}
