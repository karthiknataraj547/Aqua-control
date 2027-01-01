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
          padding: const EdgeInsets.all(28),
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 26, vertical: 34),
            decoration: AquaTheme.glassCard(radius: 28, highlighted: true),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Container(
                  width: 88,
                  height: 88,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    gradient: const LinearGradient(
                      begin: Alignment.topLeft,
                      end: Alignment.bottomRight,
                      colors: [Color(0xFF154569), Color(0xFF061B2E)],
                    ),
                    border: Border.all(color: AquaTheme.borderWater, width: 1.4),
                    boxShadow: [
                      BoxShadow(
                        color: AquaTheme.water.withValues(alpha: 0.28),
                        blurRadius: 28,
                        offset: const Offset(0, 8),
                      ),
                    ],
                  ),
                  child: const Icon(
                    Icons.water_drop_outlined,
                    color: AquaTheme.aquaBright,
                    size: 40,
                  ),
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
                  style: TextStyle(color: AquaTheme.textSecondary, height: 1.45, fontSize: 13.5),
                ),
                const SizedBox(height: 24),
                Container(
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(999),
                    gradient: const LinearGradient(
                      colors: [AquaTheme.water, AquaTheme.waterDeep],
                    ),
                    boxShadow: [
                      BoxShadow(
                        color: AquaTheme.water.withValues(alpha: 0.35),
                        blurRadius: 18,
                        offset: const Offset(0, 8),
                      ),
                    ],
                  ),
                  child: ElevatedButton.icon(
                    style: ElevatedButton.styleFrom(
                      backgroundColor: Colors.transparent,
                      shadowColor: Colors.transparent,
                      foregroundColor: AquaTheme.canvasDeep,
                      padding: const EdgeInsets.symmetric(horizontal: 26, vertical: 14),
                      shape: const StadiumBorder(),
                    ),
                    icon: const Icon(Icons.add_rounded),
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
                  const Text(
                    'AQUACONTROL',
                    style: TextStyle(
                      fontSize: 10.5,
                      letterSpacing: 2.4,
                      color: AquaTheme.aquaBright,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    device.tankName,
                    style: const TextStyle(
                      fontSize: 24,
                      fontWeight: FontWeight.w800,
                      letterSpacing: -0.4,
                    ),
                  ),
                ],
              ),
              Container(
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  gradient: const LinearGradient(
                    colors: [AquaTheme.water, AquaTheme.waterDeep],
                  ),
                  boxShadow: [
                    BoxShadow(
                      color: AquaTheme.water.withValues(alpha: 0.35),
                      blurRadius: 16,
                      offset: const Offset(0, 6),
                    ),
                  ],
                ),
                child: IconButton(
                  onPressed: () {
                    Navigator.push(
                      context,
                      MaterialPageRoute(
                        builder: (_) => OnboardingWizardScreen(controller: controller),
                      ),
                    );
                  },
                  icon: const Icon(Icons.add_rounded, color: AquaTheme.canvasDeep),
                ),
              ),
            ],
          ),
          const SizedBox(height: 18),

          // Spatial 3D Overhead Water Tank
          Tank3DView(
            levelPct: device.waterLevelPct,
            volumeLiters: device.waterVolumeL,
            capacityLiters: device.capacityLiters,
            pumpRunning: device.pumpState == PumpState.running,
            sensorConnected: device.subOnline && device.sensorValid,
            tankName: device.tankName,
          ),
          const SizedBox(height: 16),

          // Tactile 3D Pump Control Deck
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

          // 4 Water Telemetry Stat Tiles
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
                sublabel: 'Current tank level',
                accent: AquaTheme.water,
                icon: Icons.water_rounded,
              ),
              StatTile(
                value: device.subOnline ? '${device.tdsPpm.toStringAsFixed(0)} ppm' : '-- ppm',
                label: 'TDS value',
                sublabel: 'Water quality (mg/L)',
                accent: AquaTheme.tealGlow,
                icon: Icons.science_outlined,
              ),
              StatTile(
                value: '${device.dailyConsumptionL.toStringAsFixed(0)} L',
                label: 'Daily usage',
                sublabel: 'Average litres/day',
                accent: AquaTheme.aquaBright,
                icon: Icons.local_drink_outlined,
              ),
              StatTile(
                value: device.pumpState == PumpState.running ? 'ON' : 'OFF',
                label: 'Pump status',
                sublabel: '${device.runningDurationSec ~/ 60} min runtime',
                accent: device.pumpState == PumpState.running ? AquaTheme.ok : AquaTheme.textSecondary,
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
