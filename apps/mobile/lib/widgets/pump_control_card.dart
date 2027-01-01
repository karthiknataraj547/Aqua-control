import 'package:flutter/material.dart';
import '../core/models/models.dart';
import '../core/theme/aqua_theme.dart';

class PumpControlCard extends StatelessWidget {
  final TankDeviceModel device;
  final VoidCallback onManualOn;
  final VoidCallback onManualOff;
  final VoidCallback onToggleMode;
  final VoidCallback onEmergencyStop;
  final VoidCallback onClearEStop;

  const PumpControlCard({
    super.key,
    required this.device,
    required this.onManualOn,
    required this.onManualOff,
    required this.onToggleMode,
    required this.onEmergencyStop,
    required this.onClearEStop,
  });

  @override
  Widget build(BuildContext context) {
    final running = device.pumpState == PumpState.running;
    final estop = device.estopLatched || device.pumpState == PumpState.estopLatched;

    return Container(
      padding: const EdgeInsets.all(18),
      decoration: AquaTheme.glassCard(
        radius: 24,
        highlighted: running && !estop,
        borderColor: estop
            ? AquaTheme.danger.withValues(alpha: 0.65)
            : running
                ? AquaTheme.borderWater
                : AquaTheme.border,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                width: 46,
                height: 46,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  gradient: running && !estop
                      ? const LinearGradient(
                          begin: Alignment.topLeft,
                          end: Alignment.bottomRight,
                          colors: [AquaTheme.water, AquaTheme.waterDeep],
                        )
                      : null,
                  color: running && !estop
                      ? null
                      : (estop ? AquaTheme.danger : AquaTheme.surfaceElevated)
                          .withValues(alpha: estop ? 0.2 : 0.85),
                  border: Border.all(
                    color: estop
                        ? AquaTheme.danger
                        : running
                            ? AquaTheme.aquaBright
                            : AquaTheme.borderStrong,
                  ),
                ),
                child: Icon(
                  Icons.power_settings_new_rounded,
                  color: estop
                      ? AquaTheme.danger
                      : running
                          ? AquaTheme.canvasDeep
                          : AquaTheme.textSecondary,
                ),
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      estop
                          ? 'EMERGENCY STOP LATCHED'
                          : running
                              ? 'Pump Running'
                              : 'Pump Stopped',
                      style: TextStyle(
                        fontSize: 15.5,
                        fontWeight: FontWeight.w700,
                        color: estop ? AquaTheme.danger : AquaTheme.textPrimary,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      '${device.pumpMode == PumpMode.auto ? 'Automatic' : 'Manual'} mode · ${device.runningDurationSec ~/ 60} min total',
                      style: const TextStyle(fontSize: 11.5, color: AquaTheme.textSecondary),
                    ),
                  ],
                ),
              ),
              Switch.adaptive(
                value: device.pumpMode == PumpMode.auto,
                activeThumbColor: AquaTheme.water,
                onChanged: (_) => onToggleMode(),
              ),
            ],
          ),
          const SizedBox(height: 16),
          Row(
            children: [
              Expanded(
                child: ElevatedButton(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AquaTheme.water,
                    foregroundColor: AquaTheme.canvasDeep,
                    shape: const StadiumBorder(),
                    padding: const EdgeInsets.symmetric(vertical: 13),
                  ),
                  onPressed: estop || !device.subOnline ? null : onManualOn,
                  child: const Text('Manual ON', style: TextStyle(fontWeight: FontWeight.w800)),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: OutlinedButton(
                  style: OutlinedButton.styleFrom(
                    foregroundColor: AquaTheme.textPrimary,
                    side: const BorderSide(color: AquaTheme.borderStrong),
                    shape: const StadiumBorder(),
                    padding: const EdgeInsets.symmetric(vertical: 13),
                  ),
                  onPressed: onManualOff,
                  child: const Text('Manual OFF', style: TextStyle(fontWeight: FontWeight.w700)),
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          SizedBox(
            width: double.infinity,
            child: estop
                ? OutlinedButton.icon(
                    style: OutlinedButton.styleFrom(
                      foregroundColor: AquaTheme.aquaBright,
                      side: const BorderSide(color: AquaTheme.water),
                      shape: const StadiumBorder(),
                      padding: const EdgeInsets.symmetric(vertical: 12),
                    ),
                    icon: const Icon(Icons.lock_open_rounded, size: 18),
                    label: const Text('Reset Emergency Stop', style: TextStyle(fontWeight: FontWeight.w700)),
                    onPressed: onClearEStop,
                  )
                : ElevatedButton.icon(
                    style: ElevatedButton.styleFrom(
                      backgroundColor: AquaTheme.danger.withValues(alpha: 0.16),
                      foregroundColor: AquaTheme.danger,
                      elevation: 0,
                      side: BorderSide(color: AquaTheme.danger.withValues(alpha: 0.55)),
                      shape: const StadiumBorder(),
                      padding: const EdgeInsets.symmetric(vertical: 12),
                    ),
                    icon: const Icon(Icons.dangerous_outlined, size: 18),
                    label: const Text(
                      'EMERGENCY STOP',
                      style: TextStyle(fontWeight: FontWeight.w800, letterSpacing: 1.0),
                    ),
                    onPressed: onEmergencyStop,
                  ),
          ),
        ],
      ),
    );
  }
}
