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

    // Empty state before any controller is connected
    if (device == null) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 26, vertical: 32),
            decoration: AquaTheme.glassCard(radius: 22),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Container(
                  width: 80,
                  height: 80,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    color: AquaTheme.surfaceElevated,
                    border: Border.all(color: AquaTheme.borderWater, width: 1.2),
                  ),
                  child: const Icon(
                    Icons.water_damage_outlined,
                    color: AquaTheme.water,
                    size: 38,
                  ),
                ),
                const SizedBox(height: 18),
                const Text(
                  'No devices connected',
                  style: TextStyle(fontSize: 21, fontWeight: FontWeight.w800),
                ),
                const SizedBox(height: 8),
                const Text(
                  'Add your smart water controller to automate and monitor your home tank.',
                  textAlign: TextAlign.center,
                  style: TextStyle(color: AquaTheme.textSecondary, height: 1.45, fontSize: 13.5),
                ),
                const SizedBox(height: 22),
                ElevatedButton.icon(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AquaTheme.water,
                    foregroundColor: AquaTheme.canvasDeep,
                    padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 13),
                    shape: const StadiumBorder(),
                  ),
                  icon: const Icon(Icons.add_home_work_outlined, size: 19),
                  label: const Text('Add Device', style: TextStyle(fontWeight: FontWeight.w800)),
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
        ),
      );
    }

    return RefreshIndicator(
      color: AquaTheme.water,
      backgroundColor: AquaTheme.surfaceSolid,
      onRefresh: controller.refreshDevices,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(18, 16, 18, 28),
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Row(
                    children: [
                      Icon(Icons.home_work_outlined, size: 13, color: AquaTheme.water),
                      SizedBox(width: 5),
                      Text(
                        'WATER AUTOMATION',
                        style: TextStyle(
                          fontSize: 10.5,
                          letterSpacing: 2.0,
                          color: AquaTheme.water,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 3),
                  Text(
                    device.tankName,
                    style: const TextStyle(
                      fontSize: 23,
                      fontWeight: FontWeight.w800,
                      letterSpacing: -0.4,
                    ),
                  ),
                ],
              ),
              IconButton.filled(
                style: IconButton.styleFrom(
                  backgroundColor: AquaTheme.surfaceElevated,
                  foregroundColor: AquaTheme.water,
                  side: const BorderSide(color: AquaTheme.borderStrong),
                ),
                tooltip: 'Add device',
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
          const SizedBox(height: 16),

          // Clean 3D Overhead Water Tank Gauge
          Tank3DView(
            levelPct: device.waterLevelPct,
            volumeLiters: device.waterVolumeL,
            capacityLiters: device.capacityLiters,
            pumpRunning: device.pumpState == PumpState.running,
            sensorConnected: device.subOnline && device.sensorValid,
            tankName: device.tankName,
          ),
          const SizedBox(height: 14),

          // Flat Home-Automation Pump Actuator Card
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
          const SizedBox(height: 14),

          // 4 Clean Home-Automation Water Tiles
          GridView.count(
            crossAxisCount: 2,
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            mainAxisSpacing: 12,
            crossAxisSpacing: 12,
            childAspectRatio: 1.24,
            children: [
              StatTile(
                value: device.subOnline ? '${device.waterLevelPct.toStringAsFixed(0)} %' : '-- %',
                label: 'Water level',
                sublabel: 'Overhead reserve',
                accent: AquaTheme.water,
                icon: Icons.waves_rounded,
              ),
              StatTile(
                value: device.subOnline ? '${device.tdsPpm.toStringAsFixed(0)} ppm' : '-- ppm',
                label: 'Water quality',
                sublabel: 'TDS (mg/L)',
                accent: AquaTheme.tealGlow,
                icon: Icons.water_drop_outlined,
              ),
              StatTile(
                value: '${device.dailyConsumptionL.toStringAsFixed(0)} L',
                label: 'Daily usage',
                sublabel: 'Average litres/day',
                accent: AquaTheme.aquaBright,
                icon: Icons.speed_rounded,
              ),
              StatTile(
                value: device.pumpState == PumpState.running ? 'ON' : 'OFF',
                label: 'Pump actuator',
                sublabel: '${device.runningDurationSec ~/ 60} min runtime',
                accent: device.pumpState == PumpState.running ? AquaTheme.ok : AquaTheme.textSecondary,
                icon: Icons.power_settings_new_rounded,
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
