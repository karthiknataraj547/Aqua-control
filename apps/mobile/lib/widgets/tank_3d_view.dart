import 'dart:math' as math;
import 'package:flutter/material.dart';
import '../core/theme/aqua_theme.dart';

/// Spatial 3D-perspective overhead water tank visualization.
/// - Real-time animated water column, meniscus wave & rising fill bubbles
/// - Multi-layer glass refraction & specular highlights
/// - Interactive horizontal drag-to-tilt parallax
/// - Disconnected sensor warning when subnode readings stop arriving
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
    final activeGlow = widget.sensorConnected
        ? (widget.levelPct < 20 ? AquaTheme.danger : AquaTheme.water)
        : AquaTheme.danger;

    return GestureDetector(
      onHorizontalDragUpdate: (d) {
        setState(() {
          _yaw = (_yaw + d.delta.dx * 0.008).clamp(-0.38, 0.38);
        });
      },
      child: Container(
        height: 316,
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(28),
          gradient: const LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [
              Color(0xFF0E314E),
              Color(0xFF071B2D),
              Color(0xFF030D17),
            ],
          ),
          border: Border.all(
            color: widget.sensorConnected
                ? AquaTheme.borderStrong
                : AquaTheme.danger.withValues(alpha: 0.55),
            width: 1.2,
          ),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withValues(alpha: 0.44),
              blurRadius: 30,
              offset: const Offset(0, 16),
            ),
            BoxShadow(
              color: activeGlow.withValues(alpha: widget.pumpRunning ? 0.22 : 0.12),
              blurRadius: 36,
              spreadRadius: -8,
              offset: const Offset(0, 8),
            ),
          ],
        ),
        child: ClipRRect(
          borderRadius: BorderRadius.circular(28),
          child: Stack(
            children: [
              // Atmospheric caustic light bloom
              Positioned(
                top: -55,
                right: -45,
                child: Container(
                  width: 220,
                  height: 220,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    gradient: RadialGradient(
                      colors: [
                        activeGlow.withValues(alpha: widget.pumpRunning ? 0.26 : 0.12),
                        Colors.transparent,
                      ],
                    ),
                  ),
                ),
              ),
              Positioned(
                bottom: -60,
                left: -30,
                child: Container(
                  width: 200,
                  height: 200,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    gradient: RadialGradient(
                      colors: [
                        AquaTheme.tealGlow.withValues(alpha: 0.12),
                        Colors.transparent,
                      ],
                    ),
                  ),
                ),
              ),

              // 3D Glass Tank Canvas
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
                top: 18,
                left: 20,
                right: 20,
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          widget.tankName,
                          style: const TextStyle(
                            fontSize: 15.5,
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
                            color: AquaTheme.aquaBright,
                          ),
                        ),
                      ],
                    ),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 5),
                      decoration: BoxDecoration(
                        color: (widget.pumpRunning ? AquaTheme.water : const Color(0xFF0A2439))
                            .withValues(alpha: widget.pumpRunning ? 0.24 : 0.78),
                        borderRadius: BorderRadius.circular(999),
                        border: Border.all(
                          color: widget.pumpRunning ? AquaTheme.water : AquaTheme.borderStrong,
                        ),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Container(
                            width: 6,
                            height: 6,
                            decoration: BoxDecoration(
                              shape: BoxShape.circle,
                              color: widget.pumpRunning
                                  ? AquaTheme.aquaBright
                                  : widget.draining
                                      ? AquaTheme.warn
                                      : AquaTheme.textMuted,
                            ),
                          ),
                          const SizedBox(width: 6),
                          Text(
                            widget.pumpRunning
                                ? 'FILLING'
                                : widget.draining
                                    ? 'DRAINING'
                                    : 'STANDBY',
                            style: TextStyle(
                              fontSize: 9.5,
                              fontWeight: FontWeight.w800,
                              letterSpacing: 1.2,
                              color: widget.pumpRunning
                                  ? AquaTheme.aquaBright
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
                        fontSize: 52,
                        fontWeight: FontWeight.w800,
                        letterSpacing: -1.5,
                        color: AquaTheme.textPrimary,
                        shadows: [
                          Shadow(color: Color(0xCC020C16), blurRadius: 20),
                        ],
                      ),
                    ),
                    Text(
                      widget.sensorConnected ? 'LIVE WATER LEVEL' : 'SENSOR OFFLINE',
                      style: TextStyle(
                        fontSize: 9.5,
                        fontWeight: FontWeight.w800,
                        letterSpacing: 2.2,
                        color: widget.sensorConnected ? AquaTheme.aquaBright : AquaTheme.danger,
                      ),
                    ),
                  ],
                ),
              ),

              // Subtle interactive drag hint
              if (widget.sensorConnected)
                const Positioned(
                  bottom: 14,
                  right: 18,
                  child: Text(
                    'Drag to tilt 3D',
                    style: TextStyle(fontSize: 10, color: AquaTheme.textMuted),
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
                      color: AquaTheme.danger.withValues(alpha: 0.16),
                      borderRadius: BorderRadius.circular(14),
                      border: Border.all(color: AquaTheme.danger.withValues(alpha: 0.5)),
                    ),
                    child: const Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Icon(Icons.warning_amber_rounded, color: AquaTheme.danger, size: 16),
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
    final cx = size.width * 0.5 + yaw * 42;
    const tankW = 162.0;
    const tankH = 160.0;
    const topY = 82.0;
    const bottomY = topY + tankH;
    const rx = tankW / 2;
    const ry = 22.0;

    // Under-tank caustic shadow disc for real 3D floating depth
    final baseGlowRect = Rect.fromCenter(center: Offset(cx, bottomY + 12), width: tankW * 1.28, height: 34);
    canvas.drawOval(
      baseGlowRect,
      Paint()
        ..shader = RadialGradient(
          colors: [
            (sensorConnected ? AquaTheme.water : AquaTheme.danger).withValues(alpha: 0.28),
            Colors.transparent,
          ],
        ).createShader(baseGlowRect),
    );

    // Inlet pipe from pump on left side
    final pipePaint = Paint()
      ..color = pumpRunning ? AquaTheme.water : const Color(0xFF1F405B)
      ..strokeWidth = 6.5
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
      for (int i = 0; i < 5; i++) {
        final t = ((phase / (2 * math.pi)) + i * 0.2) % 1.0;
        final dy = (bottomY - 10) - t * (tankH - 24);
        canvas.drawCircle(Offset(26, dy), 2.6, dotPaint);
      }
    }

    // Outlet pipe on right side
    final outPaint = Paint()
      ..color = draining ? AquaTheme.warn : const Color(0xFF1F405B)
      ..strokeWidth = 5.5
      ..strokeCap = StrokeCap.round
      ..style = PaintingStyle.stroke;
    canvas.drawLine(Offset(cx + rx - 2, bottomY - 18), Offset(size.width - 26, bottomY - 18), outPaint);

    // Back translucent glass cylinder body
    final shellRect = Rect.fromLTWH(cx - rx, topY, tankW, tankH);
    final bodyPath = Path()
      ..moveTo(cx - rx, topY)
      ..lineTo(cx - rx, bottomY)
      ..arcTo(Rect.fromCenter(center: Offset(cx, bottomY), width: tankW, height: ry * 2), math.pi, -math.pi, false)
      ..lineTo(cx + rx, topY)
      ..close();
    canvas.drawPath(
      bodyPath,
      Paint()
        ..shader = LinearGradient(
          colors: [
            Colors.white.withValues(alpha: 0.14),
            AquaTheme.aquaBright.withValues(alpha: 0.04),
            Colors.white.withValues(alpha: 0.16),
          ],
        ).createShader(shellRect),
    );

    // Dynamic animated water column
    if (sensorConnected && levelPct > 0.5) {
      final waterH = (levelPct / 100.0) * (tankH - 10);
      final surfaceY = bottomY - waterH;
      final isLow = levelPct < 20;
      final topCol = isLow ? AquaTheme.danger : const Color(0xFF38BDF8);
      final midCol = isLow ? const Color(0xFFDC2626) : const Color(0xFF0284C7);
      final botCol = isLow ? const Color(0xFF7F1D1D) : const Color(0xFF063759);

      final waterPath = Path()..moveTo(cx - rx + 2, surfaceY);
      for (double x = -rx + 2; x <= rx - 2; x += 3) {
        final wave = math.sin((x / 23.0) + phase) * (pumpRunning ? 4.4 : 2.1) +
            math.cos((x / 17.0) - phase * 0.7) * 1.1;
        waterPath.lineTo(cx + x, surfaceY + wave);
      }
      waterPath
        ..lineTo(cx + rx - 2, bottomY)
        ..arcTo(Rect.fromCenter(center: Offset(cx, bottomY), width: tankW - 4, height: ry * 1.9), 0, math.pi, false)
        ..close();

      canvas.drawPath(
        waterPath,
        Paint()
          ..shader = LinearGradient(
            begin: Alignment.topCenter,
            end: Alignment.bottomCenter,
            colors: [
              topCol.withValues(alpha: 0.78),
              midCol.withValues(alpha: 0.88),
              botCol.withValues(alpha: 0.96),
            ],
          ).createShader(shellRect),
      );

      // Animated rising micro-bubbles inside the water when refilling
      final bubblePaint = Paint()..color = Colors.white.withValues(alpha: pumpRunning ? 0.45 : 0.16);
      for (int i = 0; i < (pumpRunning ? 10 : 4); i++) {
        final progress = ((phase / (2 * math.pi)) + i * 0.17) % 1.0;
        final bx = cx + math.sin(i * 2.1 + phase * 0.4) * (rx * 0.62);
        final by = bottomY - 8 - progress * (waterH - 12);
        if (by > surfaceY + 4 && by < bottomY - 2) {
          canvas.drawCircle(Offset(bx, by), 1.6 + (i % 3) * 0.7, bubblePaint);
        }
      }

      // Luminous elliptical meniscus surface
      final menRect = Rect.fromCenter(center: Offset(cx, surfaceY), width: tankW - 4, height: ry * 1.55);
      canvas.drawOval(
        menRect,
        Paint()
          ..shader = RadialGradient(
            colors: [
              Colors.white.withValues(alpha: 0.55),
              topCol.withValues(alpha: 0.38),
            ],
          ).createShader(menRect),
      );
      canvas.drawOval(
        menRect,
        Paint()
          ..color = Colors.white.withValues(alpha: 0.42)
          ..style = PaintingStyle.stroke
          ..strokeWidth = 1.0,
      );
    }

    // Vertical specular glass reflection streaks
    final specPaint = Paint()
      ..shader = LinearGradient(
        begin: Alignment.topCenter,
        end: Alignment.bottomCenter,
        colors: [
          Colors.white.withValues(alpha: 0.28),
          Colors.white.withValues(alpha: 0.03),
        ],
      ).createShader(shellRect)
      ..strokeWidth = 6
      ..strokeCap = StrokeCap.round;
    canvas.drawLine(Offset(cx - rx + 16, topY + 18), Offset(cx - rx + 16, bottomY - 12), specPaint);

    // Metallic rim ellipses
    final rimPaint = Paint()
      ..color = AquaTheme.aquaBright.withValues(alpha: 0.36)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.4;
    canvas.drawOval(Rect.fromCenter(center: Offset(cx, topY), width: tankW, height: ry * 2), rimPaint);
    canvas.drawOval(Rect.fromCenter(center: Offset(cx, bottomY), width: tankW, height: ry * 2), rimPaint);
    canvas.drawLine(Offset(cx - rx, topY), Offset(cx - rx, bottomY), rimPaint);
    canvas.drawLine(Offset(cx + rx, topY), Offset(cx + rx, bottomY), rimPaint);

    // Subtle measurement tick rings (25%, 50%, 75%)
    final tickPaint = Paint()
      ..color = Colors.white.withValues(alpha: 0.14)
      ..strokeWidth = 1;
    for (final f in [0.25, 0.5, 0.75]) {
      final y = bottomY - (tankH - 10) * f;
      canvas.drawLine(Offset(cx + rx - 14, y), Offset(cx + rx - 2, y), tickPaint);
    }

    // Smart top cap disc centered on tank lid
    final capCenter = Offset(cx, topY - 4);
    canvas.drawOval(
      Rect.fromCenter(center: capCenter, width: 34, height: 11),
      Paint()..color = const Color(0xFFE2F1FC),
    );
    canvas.drawCircle(
      capCenter.translate(0, -1),
      3.4,
      Paint()..color = sensorConnected ? AquaTheme.water : AquaTheme.danger,
    );

    // Pump node indicator at bottom-left inlet
    canvas.drawCircle(
      const Offset(26, bottomY - 10),
      11,
      Paint()..color = pumpRunning ? AquaTheme.water : const Color(0xFF0E2A42),
    );
    canvas.drawCircle(
      const Offset(26, bottomY - 10),
      11,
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
