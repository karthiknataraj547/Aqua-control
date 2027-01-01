import 'dart:math' as math;
import 'package:flutter/material.dart';
import '../core/theme/aqua_theme.dart';

/// Clean 3D-perspective overhead water tank visualization.
/// Flat solid home-automation housing (no unnecessary gradients or glow blobs),
/// crisp live water level animation, rising fill bubbles, and drag-to-tilt parallax.
class Tank3DView extends StatefulWidget {
  final double levelPct;
  final double volumeLiters;
  final double capacityLiters;
  final bool pumpRunning;
  final bool sensorConnected;
  final bool draining;
  final String tankName;

  const Tank3DView({
    super.key,
    required this.levelPct,
    required this.volumeLiters,
    required this.capacityLiters,
    required this.pumpRunning,
    required this.sensorConnected,
    this.draining = false,
    required this.tankName,
  });

  @override
  State<Tank3DView> createState() => _Tank3DViewState();
}

class _Tank3DViewState extends State<Tank3DView> with SingleTickerProviderStateMixin {
  late final AnimationController _waveCtrl;
  double _yaw = 0.0;

  @override
  void initState() {
    super.initState();
    _waveCtrl = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 2600),
    )..repeat();
  }

  @override
  void dispose() {
    _waveCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onHorizontalDragUpdate: (d) {
        setState(() {
          _yaw = (_yaw + d.delta.dx * 0.008).clamp(-0.38, 0.38);
        });
      },
      child: Container(
        height: 308,
        decoration: BoxDecoration(
          color: AquaTheme.surfaceSolid,
          borderRadius: BorderRadius.circular(24),
          border: Border.all(
            color: widget.sensorConnected
                ? AquaTheme.borderStrong
                : AquaTheme.danger.withValues(alpha: 0.6),
            width: 1.0,
          ),
        ),
        child: ClipRRect(
          borderRadius: BorderRadius.circular(24),
          child: Stack(
            children: [
              // Clean 3D Tank Canvas
              AnimatedBuilder(
                animation: _waveCtrl,
                builder: (_, __) => CustomPaint(
                  size: Size.infinite,
                  painter: _Tank3DPainter(
                    levelPct: widget.levelPct.clamp(0, 100),
                    phase: _waveCtrl.value * 2 * math.pi,
                    pumpRunning: widget.pumpRunning,
                    sensorConnected: widget.sensorConnected,
                    draining: widget.draining,
                    yaw: _yaw,
                  ),
                ),
              ),

              // Header overlay
              Positioned(
                top: 16,
                left: 18,
                right: 18,
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          widget.tankName,
                          style: const TextStyle(
                            fontSize: 15,
                            fontWeight: FontWeight.w700,
                            color: AquaTheme.textPrimary,
                          ),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          '${widget.volumeLiters.toStringAsFixed(0)} L / ${widget.capacityLiters.toStringAsFixed(0)} L',
                          style: const TextStyle(
                            fontSize: 11.5,
                            fontFamily: 'monospace',
                            color: AquaTheme.textSecondary,
                          ),
                        ),
                      ],
                    ),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                      decoration: BoxDecoration(
                        color: widget.pumpRunning
                            ? AquaTheme.water.withValues(alpha: 0.16)
                            : AquaTheme.surfaceElevated,
                        borderRadius: BorderRadius.circular(999),
                        border: Border.all(
                          color: widget.pumpRunning
                              ? AquaTheme.water
                              : AquaTheme.borderStrong,
                        ),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Icon(
                            widget.pumpRunning
                                ? Icons.sync_rounded
                                : widget.draining
                                    ? Icons.south_east_rounded
                                    : Icons.pause_circle_outline_rounded,
                            size: 13,
                            color: widget.pumpRunning
                                ? AquaTheme.water
                                : widget.draining
                                    ? AquaTheme.warn
                                    : AquaTheme.textMuted,
                          ),
                          const SizedBox(width: 5),
                          Text(
                            widget.pumpRunning
                                ? 'FILLING'
                                : widget.draining
                                    ? 'DRAINING'
                                    : 'STANDBY',
                            style: TextStyle(
                              fontSize: 9.5,
                              fontWeight: FontWeight.w800,
                              letterSpacing: 1.1,
                              color: widget.pumpRunning
                                  ? AquaTheme.water
                                  : AquaTheme.textSecondary,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),

              // Central crisp water-level percentage
              Center(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const SizedBox(height: 26),
                    Text(
                      widget.sensorConnected ? '${widget.levelPct.round()}%' : '--%',
                      style: const TextStyle(
                        fontSize: 50,
                        fontWeight: FontWeight.w800,
                        letterSpacing: -1.4,
                        color: AquaTheme.textPrimary,
                      ),
                    ),
                    Text(
                      widget.sensorConnected ? 'WATER LEVEL' : 'SENSOR OFFLINE',
                      style: TextStyle(
                        fontSize: 9.5,
                        fontWeight: FontWeight.w800,
                        letterSpacing: 2.0,
                        color: widget.sensorConnected
                            ? AquaTheme.aquaBright
                            : AquaTheme.danger,
                      ),
                    ),
                  ],
                ),
              ),

              if (widget.sensorConnected)
                const Positioned(
                  bottom: 14,
                  right: 18,
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(Icons.threesixty_rounded, size: 13, color: AquaTheme.textMuted),
                      SizedBox(width: 4),
                      Text(
                        'Tilt',
                        style: TextStyle(fontSize: 10.5, color: AquaTheme.textMuted),
                      ),
                    ],
                  ),
                ),

              if (!widget.sensorConnected)
                Positioned(
                  bottom: 14,
                  left: 18,
                  right: 18,
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                    decoration: BoxDecoration(
                      color: AquaTheme.danger.withValues(alpha: 0.14),
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: AquaTheme.danger.withValues(alpha: 0.5)),
                    ),
                    child: const Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Icon(Icons.sensors_off_rounded, color: AquaTheme.danger, size: 16),
                        SizedBox(width: 8),
                        Text(
                          'Sensor disconnected — auto start blocked',
                          style: TextStyle(
                            fontSize: 11,
                            color: AquaTheme.danger,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}

class _Tank3DPainter extends CustomPainter {
  final double levelPct;
  final double phase;
  final bool pumpRunning;
  final bool sensorConnected;
  final bool draining;
  final double yaw;

  _Tank3DPainter({
    required this.levelPct,
    required this.phase,
    required this.pumpRunning,
    required this.sensorConnected,
    required this.draining,
    required this.yaw,
  });

  @override
  void paint(Canvas canvas, Size size) {
    final cx = size.width * 0.5 + yaw * 40;
    const tankW = 158.0;
    const tankH = 156.0;
    const topY = 82.0;
    const bottomY = topY + tankH;
    const rx = tankW / 2;
    const ry = 20.0;

    // Flat base shadow oval
    canvas.drawOval(
      Rect.fromCenter(center: Offset(cx, bottomY + 10), width: tankW * 1.12, height: 22),
      Paint()..color = const Color(0xFF070D12),
    );

    // Inlet pipe from pump on left side
    final pipePaint = Paint()
      ..color = pumpRunning ? AquaTheme.water : const Color(0xFF223647)
      ..strokeWidth = 6
      ..strokeCap = StrokeCap.round
      ..style = PaintingStyle.stroke;
    final inletPath = Path()
      ..moveTo(26, bottomY - 10)
      ..lineTo(26, topY + 14)
      ..lineTo(cx - rx + 6, topY + 14);
    canvas.drawPath(inletPath, pipePaint);

    // Animated water pulses flowing upward into tank
    if (pumpRunning) {
      final dotPaint = Paint()..color = const Color(0xFFE0F2FE);
      for (int i = 0; i < 4; i++) {
        final t = ((phase / (2 * math.pi)) + i * 0.25) % 1.0;
        final dy = (bottomY - 10) - t * (tankH - 24);
        canvas.drawCircle(Offset(26, dy), 2.5, dotPaint);
      }
    }

    // Outlet pipe on right side
    final outPaint = Paint()
      ..color = draining ? AquaTheme.warn : const Color(0xFF223647)
      ..strokeWidth = 5
      ..strokeCap = StrokeCap.round
      ..style = PaintingStyle.stroke;
    canvas.drawLine(Offset(cx + rx - 2, bottomY - 18), Offset(size.width - 26, bottomY - 18), outPaint);

    // Solid translucent tank cylinder body
    final bodyPath = Path()
      ..moveTo(cx - rx, topY)
      ..lineTo(cx - rx, bottomY)
      ..arcTo(Rect.fromCenter(center: Offset(cx, bottomY), width: tankW, height: ry * 2), math.pi, -math.pi, false)
      ..lineTo(cx + rx, topY)
      ..close();
    canvas.drawPath(bodyPath, Paint()..color = const Color(0xFF0C151D));

    // Clean solid translucent water column
    if (sensorConnected && levelPct > 0.5) {
      final waterH = (levelPct / 100.0) * (tankH - 10);
      final surfaceY = bottomY - waterH;
      final isLow = levelPct < 20;
      final waterCol = isLow ? const Color(0xCCDC2626) : const Color(0xCC0284C7);
      final topCol = isLow ? const Color(0xFFF87171) : const Color(0xFF38BDF8);

      final waterPath = Path()..moveTo(cx - rx + 2, surfaceY);
      for (double x = -rx + 2; x <= rx - 2; x += 4) {
        final wave = math.sin((x / 24.0) + phase) * (pumpRunning ? 3.8 : 1.8);
        waterPath.lineTo(cx + x, surfaceY + wave);
      }
      waterPath
        ..lineTo(cx + rx - 2, bottomY)
        ..arcTo(Rect.fromCenter(center: Offset(cx, bottomY), width: tankW - 4, height: ry * 1.9), 0, math.pi, false)
        ..close();

      canvas.drawPath(waterPath, Paint()..color = waterCol);

      // Subtle rising bubbles while filling
      if (pumpRunning) {
        final bubblePaint = Paint()..color = Colors.white.withValues(alpha: 0.35);
        for (int i = 0; i < 8; i++) {
          final progress = ((phase / (2 * math.pi)) + i * 0.19) % 1.0;
          final bx = cx + math.sin(i * 2.1 + phase * 0.35) * (rx * 0.6);
          final by = bottomY - 8 - progress * (waterH - 12);
          if (by > surfaceY + 4 && by < bottomY - 2) {
            canvas.drawCircle(Offset(bx, by), 1.8 + (i % 2) * 0.7, bubblePaint);
          }
        }
      }

      // Clean top meniscus ellipse
      final menRect = Rect.fromCenter(center: Offset(cx, surfaceY), width: tankW - 4, height: ry * 1.45);
      canvas.drawOval(menRect, Paint()..color = topCol.withValues(alpha: 0.55));
      canvas.drawOval(
        menRect,
        Paint()
          ..color = Colors.white.withValues(alpha: 0.35)
          ..style = PaintingStyle.stroke
          ..strokeWidth = 1.0,
      );
    }

    // Crisp rim outline
    final rimPaint = Paint()
      ..color = const Color(0xFF3A566D)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.4;
    canvas.drawOval(Rect.fromCenter(center: Offset(cx, topY), width: tankW, height: ry * 2), rimPaint);
    canvas.drawOval(Rect.fromCenter(center: Offset(cx, bottomY), width: tankW, height: ry * 2), rimPaint);
    canvas.drawLine(Offset(cx - rx, topY), Offset(cx - rx, bottomY), rimPaint);
    canvas.drawLine(Offset(cx + rx, topY), Offset(cx + rx, bottomY), rimPaint);

    // Measurement ticks (25%, 50%, 75%)
    final tickPaint = Paint()
      ..color = const Color(0xFF3E596E)
      ..strokeWidth = 1.1;
    for (final f in [0.25, 0.5, 0.75]) {
      final y = bottomY - (tankH - 10) * f;
      canvas.drawLine(Offset(cx + rx - 12, y), Offset(cx + rx - 2, y), tickPaint);
    }

    // Top sensor cap
    final capCenter = Offset(cx, topY - 4);
    canvas.drawOval(
      Rect.fromCenter(center: capCenter, width: 32, height: 10),
      Paint()..color = const Color(0xFFDCE7F0),
    );
    canvas.drawCircle(
      capCenter.translate(0, -1),
      3.2,
      Paint()..color = sensorConnected ? AquaTheme.water : AquaTheme.danger,
    );

    // Solid pump node badge
    canvas.drawCircle(
      const Offset(26, bottomY - 10),
      10,
      Paint()..color = pumpRunning ? AquaTheme.water : AquaTheme.surfaceElevated,
    );
    canvas.drawCircle(
      const Offset(26, bottomY - 10),
      10,
      Paint()
        ..color = pumpRunning ? AquaTheme.aquaBright : AquaTheme.borderStrong
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.4,
    );
  }

  @override
  bool shouldRepaint(covariant _Tank3DPainter oldDelegate) =>
      oldDelegate.levelPct != levelPct ||
      oldDelegate.phase != phase ||
      oldDelegate.pumpRunning != pumpRunning ||
      oldDelegate.sensorConnected != sensorConnected ||
      oldDelegate.draining != draining ||
      oldDelegate.yaw != yaw;
}
