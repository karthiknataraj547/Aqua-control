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
      decoration: BoxDecoration(
        color: AquaTheme.surface,
        borderRadius: BorderRadius.circular(22),
        border: Border.all(
          color: estop
              ? AquaTheme.danger.withValues(alpha: 0.6)
              : running
                  ? AquaTheme.borderAmber
                  : AquaTheme.border,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                width: 42,
                height: 42,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: (estop ? AquaTheme.danger : running ? AquaTheme.amber : AquaTheme.surfaceElevated)
                      .withValues(alpha: 0.2),
                  border: Border.all(
                    color: estop ? AquaTheme.danger : running ? AquaTheme.amber : AquaTheme.border,
                  ),
                ),
                child: Icon(
                  Icons.power_settings_new_rounded,
                  color: estop ? AquaTheme.danger : running ? AquaTheme.amberBright : AquaTheme.textSecondary,
                ),
              ),
              const SizedBox(width: 12),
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
                        fontSize: 15,
                        fontWeight: FontWeight.w700,
                        color: estop ? AquaTheme.danger : AquaTheme.textPrimary,
                      ),
                    ),
                    Text(
                      'Mode: ${device.pumpMode == PumpMode.auto ? 'Automatic' : 'Manual'} · ${device.runningDurationSec ~/ 60} min total',
                      style: const TextStyle(fontSize: 11, color: AquaTheme.textSecondary),
                    ),
                  ],
                ),
              ),
              Switch.adaptive(
                value: device.pumpMode == PumpMode.auto,
                activeThumbColor: AquaTheme.amber,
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
                    backgroundColor: AquaTheme.amber,
                    foregroundColor: AquaTheme.canvasDeep,
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                    padding: const EdgeInsets.symmetric(vertical: 12),
                  ),
                  onPressed: estop || !device.subOnline ? null : onManualOn,
                  child: const Text('Manual ON', style: TextStyle(fontWeight: FontWeight.w700)),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: OutlinedButton(
                  style: OutlinedButton.styleFrom(
                    foregroundColor: AquaTheme.textPrimary,
                    side: const BorderSide(color: AquaTheme.border),
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                    padding: const EdgeInsets.symmetric(vertical: 12),
                  ),
                  onPressed: onManualOff,
                  child: const Text('Manual OFF'),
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
                      foregroundColor: AquaTheme.amberBright,
                      side: const BorderSide(color: AquaTheme.amber),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                      padding: const EdgeInsets.symmetric(vertical: 12),
                    ),
                    icon: const Icon(Icons.lock_open_rounded, size: 18),
                    label: const Text('Authorized Reset E-STOP'),
                    onPressed: onClearEStop,
                  )
                : ElevatedButton.icon(
                    style: ElevatedButton.styleFrom(
                      backgroundColor: AquaTheme.danger.withValues(alpha: 0.18),
                      foregroundColor: AquaTheme.danger,
                      elevation: 0,
                      side: BorderSide(color: AquaTheme.danger.withValues(alpha: 0.5)),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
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
