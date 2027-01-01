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
        radius: 22,
        borderColor: estop
            ? AquaTheme.danger.withValues(alpha: 0.65)
            : running
                ? AquaTheme.water
                : AquaTheme.border,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                width: 44,
                height: 44,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: estop
                      ? AquaTheme.danger.withValues(alpha: 0.16)
                      : running
                          ? AquaTheme.water
                          : AquaTheme.surfaceElevated,
                  border: Border.all(
                    color: estop
                        ? AquaTheme.danger
                        : running
                            ? AquaTheme.water
                            : AquaTheme.borderStrong,
                  ),
                ),
                child: Icon(
                  estop
                      ? Icons.gpp_maybe_outlined
                      : running
                          ? Icons.water_rounded
                          : Icons.power_settings_new_rounded,
                  color: estop
                      ? AquaTheme.danger
                      : running
                          ? Colors.white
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
                    Row(
                      children: [
                        Icon(
                          device.pumpMode == PumpMode.auto
                              ? Icons.autorenew_rounded
                              : Icons.touch_app_outlined,
                          size: 13,
                          color: AquaTheme.textSecondary,
                        ),
                        const SizedBox(width: 4),
                        Text(
                          '${device.pumpMode == PumpMode.auto ? 'Auto' : 'Manual'} · ${device.runningDurationSec ~/ 60} min runtime',
                          style: const TextStyle(fontSize: 11.5, color: AquaTheme.textSecondary),
                        ),
                      ],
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
                child: ElevatedButton.icon(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AquaTheme.water,
                    foregroundColor: Colors.white,
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                    padding: const EdgeInsets.symmetric(vertical: 12),
                  ),
                  icon: const Icon(Icons.play_arrow_rounded, size: 19),
                  label: const Text('ON', style: TextStyle(fontWeight: FontWeight.w800)),
                  onPressed: estop || !device.subOnline ? null : onManualOn,
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: OutlinedButton.icon(
                  style: OutlinedButton.styleFrom(
                    foregroundColor: AquaTheme.textPrimary,
                    side: const BorderSide(color: AquaTheme.borderStrong),
                    shape: const StadiumBorder(),
                    padding: const EdgeInsets.symmetric(vertical: 12),
                  ),
                  icon: const Icon(Icons.stop_rounded, size: 19),
                  label: const Text('OFF', style: TextStyle(fontWeight: FontWeight.w700)),
                  onPressed: onManualOff,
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
                      foregroundColor: AquaTheme.water,
                      side: const BorderSide(color: AquaTheme.water),
                      shape: const StadiumBorder(),
                      padding: const EdgeInsets.symmetric(vertical: 12),
                    ),
                    icon: const Icon(Icons.restart_alt_rounded, size: 18),
                    label: const Text('Reset Emergency Stop', style: TextStyle(fontWeight: FontWeight.w700)),
                    onPressed: onClearEStop,
                  )
                : ElevatedButton.icon(
                    style: ElevatedButton.styleFrom(
                      backgroundColor: AquaTheme.danger.withValues(alpha: 0.14),
                      foregroundColor: AquaTheme.danger,
                      elevation: 0,
                      side: BorderSide(color: AquaTheme.danger.withValues(alpha: 0.5)),
                      shape: const StadiumBorder(),
                      padding: const EdgeInsets.symmetric(vertical: 12),
                    ),
                    icon: const Icon(Icons.gpp_maybe_outlined, size: 18),
                    label: const Text(
                      'EMERGENCY STOP',
                      style: TextStyle(fontWeight: FontWeight.w800, letterSpacing: 0.9),
                    ),
                    onPressed: onEmergencyStop,
                  ),
          ),
        ],
      ),
    );
  }
}
