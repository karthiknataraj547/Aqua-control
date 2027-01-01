import 'dart:math' as math;
import 'package:flutter/material.dart';
import '../core/models/models.dart';
import '../core/state/aqua_controller.dart';
import '../core/theme/aqua_theme.dart';
import '../widgets/pump_control_card.dart';
import 'onboarding_wizard_screen.dart';

class DashboardScreen extends StatelessWidget {
  final AquaController controller;

  const DashboardScreen({super.key, required this.controller});

  @override
  Widget build(BuildContext context) {
    final device = controller.activeDevice;

    if (device == null) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 32),
            decoration: AquaTheme.glassCard(radius: 20),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Container(
                  width: 72,
                  height: 72,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    color: AquaTheme.waterSoft,
                    border: Border.all(color: AquaTheme.border),
                  ),
                  child: const Icon(
                    Icons.water_damage_outlined,
                    color: AquaTheme.water,
                    size: 34,
                  ),
                ),
                const SizedBox(height: 18),
                const Text(
                  'No devices connected',
                  style: TextStyle(fontSize: 20, fontWeight: FontWeight.w700, color: AquaTheme.textPrimary),
                ),
                const SizedBox(height: 8),
                const Text(
                  'Register your water controller with its exact tank location to start monitoring.',
                  textAlign: TextAlign.center,
                  style: TextStyle(color: AquaTheme.textSecondary, height: 1.45, fontSize: 13.5),
                ),
                const SizedBox(height: 22),
                ElevatedButton.icon(
                  icon: const Icon(Icons.add_location_alt_outlined, size: 18),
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
        ),
      );
    }

    final sensorOk = device.subOnline && device.sensorValid;
    final running = device.pumpState == PumpState.running;
    final estop = device.estopLatched || device.pumpState == PumpState.estopLatched;
    final alertCount = (sensorOk ? 0 : 1) + (estop ? 1 : 0);

    final statusText = estop
        ? 'Emergency stop latched'
        : !sensorOk
            ? 'Sensor disconnected'
            : running
                ? 'Tank refilling normally'
                : 'No leaks detected';
    final statusColor = (estop || !sensorOk) ? AquaTheme.danger : AquaTheme.ok;
    final lastTime = device.lastHeartbeatAt != null
        ? '${device.lastHeartbeatAt!.hour.toString().padLeft(2, '0')}:${device.lastHeartbeatAt!.minute.toString().padLeft(2, '0')}'
        : '--:--';

    return RefreshIndicator(
      color: AquaTheme.water,
      onRefresh: controller.refreshDevices,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 24),
        children: [
          // Reference Image 2 Top Bar: Location selector dropdown + Notification Bell
          Row(
            children: [
              Expanded(
                child: InkWell(
                  borderRadius: BorderRadius.circular(10),
                  onTap: () => _openLocationSwitcher(context),
                  child: Padding(
                    padding: const EdgeInsets.symmetric(vertical: 6, horizontal: 2),
                    child: Row(
                      children: [
                        const Icon(Icons.keyboard_arrow_down_rounded, size: 22, color: AquaTheme.textPrimary),
                        const SizedBox(width: 4),
                        Expanded(
                          child: Text(
                            device.displayLocation,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(
                              fontSize: 17,
                              fontWeight: FontWeight.w700,
                              color: AquaTheme.textPrimary,
                              letterSpacing: -0.2,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
              Stack(
                clipBehavior: Clip.none,
                children: [
                  IconButton(
                    icon: const Icon(Icons.notifications_none_rounded, size: 24, color: AquaTheme.textPrimary),
                    onPressed: () {
                      ScaffoldMessenger.of(context).showSnackBar(
                        SnackBar(
                          content: Text(
                            alertCount == 0
                                ? 'All systems normal at ${device.displayLocation}.'
                                : '$alertCount active alert: $statusText.',
                          ),
                        ),
                      );
                    },
                  ),
                  if (alertCount > 0)
                    Positioned(
                      right: 8,
                      top: 8,
                      child: Container(
                        padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 1.5),
                        decoration: BoxDecoration(
                          color: AquaTheme.danger,
                          borderRadius: BorderRadius.circular(99),
                        ),
                        child: Text(
                          '$alertCount',
                          style: const TextStyle(color: Colors.white, fontSize: 9.5, fontWeight: FontWeight.w700),
                        ),
                      ),
                    ),
                ],
              ),
            ],
          ),
          const SizedBox(height: 8),

          // Quiet Status Strip (matching Reference Image 2)
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
            decoration: AquaTheme.glassCard(radius: 12),
            child: Row(
              children: [
                Icon(
                  (estop || !sensorOk) ? Icons.error_outline_rounded : Icons.verified_outlined,
                  size: 16,
                  color: statusColor,
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    statusText,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      fontSize: 12.5,
                      fontWeight: FontWeight.w600,
                      color: (estop || !sensorOk) ? AquaTheme.danger : AquaTheme.textPrimary,
                    ),
                  ),
                ),
                Icon(
                  device.mainOnline ? Icons.wifi_rounded : Icons.wifi_off_rounded,
                  size: 15,
                  color: device.mainOnline ? AquaTheme.ok : AquaTheme.textMuted,
                ),
                const SizedBox(width: 8),
                Text(
                  lastTime,
                  style: const TextStyle(
                    fontSize: 11.5,
                    fontFamily: 'monospace',
                    color: AquaTheme.textMuted,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 12),

          // 2x2 Reference-Matched Crisp Metric Grid
          Row(
            children: [
              // Top-Left: Circular Arc Tank Level Gauge
              Expanded(
                child: _MetricCard(
                  title: 'Tank Level',
                  height: 196,
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      SizedBox(
                        width: 110,
                        height: 110,
                        child: CustomPaint(
                          painter: _ArcGaugePainter(
                            fraction: sensorOk ? (device.waterLevelPct / 100).clamp(0, 1) : 0,
                            activeColor: device.waterLevelPct < 20 ? AquaTheme.danger : AquaTheme.water,
                            trackColor: AquaTheme.canvasMid,
                          ),
                          child: Center(
                            child: Column(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Text(
                                  sensorOk ? '${device.waterLevelPct.round()}%' : '--',
                                  style: const TextStyle(
                                    fontSize: 26,
                                    fontWeight: FontWeight.w800,
                                    color: AquaTheme.textPrimary,
                                    height: 1.0,
                                  ),
                                ),
                                const SizedBox(height: 2),
                                Text(
                                  '${device.waterVolumeL.round()} L',
                                  style: const TextStyle(fontSize: 11, color: AquaTheme.textSecondary),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ),
                      Text(
                        '${device.capacityLiters.round()} L capacity',
                        style: const TextStyle(fontSize: 11, color: AquaTheme.textSecondary),
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(width: 12),
              // Top-Right: Water Droplet Current Status
              Expanded(
                child: _MetricCard(
                  title: 'Current Status',
                  height: 196,
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      SizedBox(
                        width: 96,
                        height: 108,
                        child: CustomPaint(
                          painter: _DropletPainter(
                            fill: sensorOk ? (device.waterLevelPct / 100).clamp(0, 1) : 0,
                            color: !sensorOk
                                ? AquaTheme.textMuted
                                : running
                                    ? AquaTheme.water
                                    : const Color(0xFF64748B),
                          ),
                          child: Center(
                            child: Padding(
                              padding: const EdgeInsets.only(top: 16),
                              child: Column(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Text(
                                    running ? 'ON' : 'OFF',
                                    style: const TextStyle(
                                      fontSize: 22,
                                      fontWeight: FontWeight.w800,
                                      color: Colors.white,
                                      height: 1.0,
                                    ),
                                  ),
                                  const SizedBox(height: 2),
                                  Text(
                                    device.pumpMode == PumpMode.auto ? 'auto' : 'manual',
                                    style: const TextStyle(fontSize: 10.5, color: Colors.white70),
                                  ),
                                ],
                              ),
                            ),
                          ),
                        ),
                      ),
                      Column(
                        children: [
                          Text(
                            estop
                                ? 'E-Stop Latched'
                                : running
                                    ? 'Pump Running'
                                    : 'Not Running',
                            style: TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w700,
                              color: estop ? AquaTheme.danger : AquaTheme.textPrimary,
                            ),
                          ),
                          Text(
                            'As of $lastTime',
                            style: const TextStyle(fontSize: 10.5, color: AquaTheme.textMuted),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              // Bottom-Left: Daily Usage
              Expanded(
                child: _CompactTile(
                  badgeIcon: Icons.south_east_rounded,
                  badgeColor: AquaTheme.ok,
                  badgeBg: AquaTheme.okSoft,
                  label: 'Daily Usage',
                  headline: '${device.dailyConsumptionL.round()} L',
                  bigStat: '${device.runningDurationSec ~/ 60} min',
                  bigSub: 'total pump runtime',
                ),
              ),
              const SizedBox(width: 12),
              // Bottom-Right: Water Quality (TDS)
              Expanded(
                child: _CompactTile(
                  badgeIcon: sensorOk ? Icons.check_rounded : Icons.priority_high_rounded,
                  badgeColor: sensorOk ? AquaTheme.water : AquaTheme.danger,
                  badgeBg: sensorOk ? AquaTheme.waterSoft : AquaTheme.dangerSoft,
                  label: 'Water Quality',
                  headline: sensorOk ? 'TDS Reading' : 'Unavailable',
                  bigStat: sensorOk ? '${device.tdsPpm.round()}' : '--',
                  bigSub: 'ppm (mg/L)',
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),

          // Pump Control Deck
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
          const SizedBox(height: 12),

          // Clean Water Reserve Summary Card (solid water blue, zero fake savings numbers)
          Container(
            padding: const EdgeInsets.all(18),
            decoration: BoxDecoration(
              color: AquaTheme.water,
              borderRadius: BorderRadius.circular(18),
            ),
            child: Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        device.tankName,
                        style: const TextStyle(color: Colors.white70, fontSize: 12, fontWeight: FontWeight.w600),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        sensorOk ? '${device.waterVolumeL.round()} L Ready' : 'Waiting for sensor',
                        style: const TextStyle(
                          color: Colors.white,
                          fontSize: 22,
                          fontWeight: FontWeight.w800,
                          letterSpacing: -0.4,
                        ),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        device.displayLocation,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(color: Colors.white70, fontSize: 12),
                      ),
                    ],
                  ),
                ),
                Container(
                  width: 52,
                  height: 52,
                  decoration: BoxDecoration(
                    color: Colors.white.withValues(alpha: 0.18),
                    borderRadius: BorderRadius.circular(14),
                  ),
                  child: const Icon(Icons.water_drop_rounded, color: Colors.white, size: 28),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  void _openLocationSwitcher(BuildContext context) {
    showModalBottomSheet<void>(
      context: context,
      backgroundColor: AquaTheme.surface,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (ctx) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(18, 14, 18, 16),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'Select Tank Location',
                style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700, color: AquaTheme.textPrimary),
              ),
              const SizedBox(height: 12),
              ...List.generate(controller.devices.length, (i) {
                final d = controller.devices[i];
                final selected = i == controller.selectedIndex;
                return ListTile(
                  contentPadding: EdgeInsets.zero,
                  leading: Icon(
                    Icons.location_on_outlined,
                    color: selected ? AquaTheme.water : AquaTheme.textSecondary,
                  ),
                  title: Text(d.displayLocation, style: const TextStyle(fontWeight: FontWeight.w600)),
                  subtitle: Text('${d.tankName} · ${d.hardwareId}', style: const TextStyle(fontSize: 12)),
                  trailing: selected ? const Icon(Icons.check_circle_rounded, color: AquaTheme.water) : null,
                  onTap: () {
                    controller.selectTank(i);
                    Navigator.pop(ctx);
                  },
                );
              }),
              const Divider(height: 20),
              SizedBox(
                width: double.infinity,
                child: OutlinedButton.icon(
                  icon: const Icon(Icons.add_location_alt_outlined, size: 18),
                  label: const Text('Add Another Tank Controller'),
                  onPressed: () {
                    Navigator.pop(ctx);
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

class _MetricCard extends StatelessWidget {
  final String title;
  final double height;
  final Widget child;

  const _MetricCard({required this.title, required this.height, required this.child});

  @override
  Widget build(BuildContext context) {
    return Container(
      height: height,
      padding: const EdgeInsets.all(14),
      decoration: AquaTheme.glassCard(radius: 16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            title,
            style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: AquaTheme.textSecondary),
          ),
          const SizedBox(height: 8),
          Expanded(child: Center(child: child)),
        ],
      ),
    );
  }
}

class _CompactTile extends StatelessWidget {
  final IconData badgeIcon;
  final Color badgeColor;
  final Color badgeBg;
  final String label;
  final String headline;
  final String bigStat;
  final String bigSub;

  const _CompactTile({
    required this.badgeIcon,
    required this.badgeColor,
    required this.badgeBg,
    required this.label,
    required this.headline,
    required this.bigStat,
    required this.bigSub,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: AquaTheme.glassCard(radius: 16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 28,
            height: 28,
            decoration: BoxDecoration(color: badgeBg, borderRadius: BorderRadius.circular(8)),
            child: Icon(badgeIcon, size: 16, color: badgeColor),
          ),
          const SizedBox(height: 10),
          Text(label, style: const TextStyle(fontSize: 11.5, color: AquaTheme.textMuted)),
          Text(headline, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: AquaTheme.textPrimary)),
          const SizedBox(height: 8),
          Row(
            crossAxisAlignment: CrossAxisAlignment.baseline,
            textBaseline: TextBaseline.alphabetic,
            children: [
              Text(
                bigStat,
                style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w800, color: AquaTheme.textPrimary),
              ),
              const SizedBox(width: 5),
              Expanded(
                child: Text(
                  bigSub,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(fontSize: 10.5, color: AquaTheme.textMuted),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _ArcGaugePainter extends CustomPainter {
  final double fraction;
  final Color activeColor;
  final Color trackColor;

  _ArcGaugePainter({
    required this.fraction,
    required this.activeColor,
    required this.trackColor,
  });

  @override
  void paint(Canvas canvas, Size size) {
    const stroke = 10.0;
    final rect = Rect.fromLTWH(stroke / 2, stroke / 2, size.width - stroke, size.height - stroke);
    const start = math.pi * 0.78;
    const sweepFull = math.pi * 1.44;
    canvas.drawArc(
      rect,
      start,
      sweepFull,
      false,
      Paint()
        ..color = trackColor
        ..style = PaintingStyle.stroke
        ..strokeWidth = stroke
        ..strokeCap = StrokeCap.round,
    );
    if (fraction > 0) {
      canvas.drawArc(
        rect,
        start,
        sweepFull * fraction,
        false,
        Paint()
          ..color = activeColor
          ..style = PaintingStyle.stroke
          ..strokeWidth = stroke
          ..strokeCap = StrokeCap.round,
      );
    }
  }

  @override
  bool shouldRepaint(covariant _ArcGaugePainter old) =>
      old.fraction != fraction || old.activeColor != activeColor;
}

class _DropletPainter extends CustomPainter {
  final double fill;
  final Color color;

  _DropletPainter({required this.fill, required this.color});

  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width;
    final h = size.height;
    final path = Path()
      ..moveTo(w * 0.5, 4)
      ..cubicTo(w * 0.5, 4, w * 0.94, h * 0.44, w * 0.94, h * 0.64)
      ..arcToPoint(Offset(w * 0.06, h * 0.64), radius: Radius.circular(w * 0.44), clockwise: true)
      ..cubicTo(w * 0.06, h * 0.44, w * 0.5, 4, w * 0.5, 4)
      ..close();

    canvas.drawPath(path, Paint()..color = color);
    if (fill > 0.05) {
      canvas.save();
      canvas.clipPath(path);
      final topY = h * (1.0 - fill * 0.88);
      canvas.drawRect(
        Rect.fromLTWH(0, topY, w, h - topY),
        Paint()..color = AquaTheme.water.withValues(alpha: 0.45),
      );
      canvas.restore();
    }
  }

  @override
  bool shouldRepaint(covariant _DropletPainter old) =>
      old.fill != fill || old.color != color;
}
