import 'dart:math' as math;
import 'package:flutter/material.dart';
import '../core/theme/aqua_theme.dart';

/// Interactive 3D-perspective overhead water tank visualization.
/// - Dynamically animates live water level (%) from real MQTT/WS readings
/// - Shows water-filling pipe animation when pump is running
/// - Shows subtle draining indicator when outflow consumption is occurring
/// - Displays disconnected sensor warning banner when subnode/sensor is unavailable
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
      duration: const Duration(milliseconds: 2400),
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
          _yaw = (_yaw + d.delta.dx * 0.008).clamp(-0.35, 0.35);
        });
      },
      child: Container(
        height: 290,
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(24),
          gradient: const LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [Color(0xFF26211B), Color(0xFF161310)],
          ),
          border: Border.all(
            color: widget.sensorConnected ? AquaTheme.border : AquaTheme.danger.withValues(alpha: 0.5),
          ),
        ),
        child: Stack(
          children: [
            // Soft amber atmospheric top glow matching reference UI
            Positioned(
              top: -40,
              right: -30,
              child: Container(
                width: 170,
                height: 170,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  gradient: RadialGradient(
                    colors: [
                      AquaTheme.amber.withValues(alpha: widget.pumpRunning ? 0.22 : 0.09),
                      Colors.transparent,
                    ],
                  ),
                ),
              ),
            ),

            // Animated 3D Tank Canvas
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

            // Top tank header & capacity chip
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
                      Text(
                        '${widget.volumeLiters.toStringAsFixed(0)} L / ${widget.capacityLiters.toStringAsFixed(0)} L',
                        style: const TextStyle(
                          fontSize: 11,
                          fontFamily: 'monospace',
                          color: AquaTheme.textSecondary,
                        ),
                      ),
                    ],
                  ),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                    decoration: BoxDecoration(
                      color: (widget.pumpRunning ? AquaTheme.water : AquaTheme.surfaceElevated)
                          .withValues(alpha: widget.pumpRunning ? 0.18 : 0.9),
                      borderRadius: BorderRadius.circular(99),
                      border: Border.all(
                        color: widget.pumpRunning ? AquaTheme.water : AquaTheme.border,
                      ),
                    ),
                    child: Text(
                      widget.pumpRunning
                          ? 'FILLING'
                          : widget.draining
                              ? 'DRAINING'
                              : 'STANDBY',
                      style: TextStyle(
                        fontSize: 10,
                        fontWeight: FontWeight.w700,
                        letterSpacing: 1.2,
                        color: widget.pumpRunning ? AquaTheme.water : AquaTheme.textSecondary,
                      ),
                    ),
                  ),
                ],
              ),
            ),

            // Hero Percentage Readout (mirrors panel 3 reference hierarchy)
            Center(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const SizedBox(height: 22),
                  Text(
                    widget.sensorConnected ? '${widget.levelPct.round()}%' : '--%',
                    style: const TextStyle(
                      fontSize: 44,
                      fontWeight: FontWeight.w800,
                      color: AquaTheme.textPrimary,
                      shadows: [Shadow(color: Colors.black54, blurRadius: 14)],
                    ),
                  ),
                  Text(
                    widget.sensorConnected ? 'LIVE WATER LEVEL' : 'SENSOR OFFLINE',
                    style: TextStyle(
                      fontSize: 10,
                      fontWeight: FontWeight.w700,
                      letterSpacing: 2.0,
                      color: widget.sensorConnected ? AquaTheme.amberBright : AquaTheme.danger,
                    ),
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
                    color: AquaTheme.danger.withValues(alpha: 0.16),
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: AquaTheme.danger.withValues(alpha: 0.5)),
                  ),
                  child: const Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Icon(Icons.warning_amber_rounded, color: AquaTheme.danger, size: 16),
                      SizedBox(width: 8),
                      Text(
                        'Disconnected sensor — auto pump start blocked',
                        style: TextStyle(fontSize: 11, color: AquaTheme.danger, fontWeight: FontWeight.w600),
                      ),
                    ],
                  ),
                ),
              ),
          ],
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
    final tankW = 148.0;
    final tankH = 148.0;
    final topY = 78.0;
    final bottomY = topY + tankH;
    final rx = tankW / 2;
    final ry = 20.0;

    // Inlet pipe from pump on left side
    final pipePaint = Paint()
      ..color = pumpRunning ? AquaTheme.water : const Color(0xFF3E3831)
      ..strokeWidth = 6
      ..strokeCap = StrokeCap.round
      ..style = PaintingStyle.stroke;

    final inletPath = Path()
      ..moveTo(24, bottomY - 12)
      ..lineTo(24, topY + 14)
      ..lineTo(cx - rx + 6, topY + 14);
    canvas.drawPath(inletPath, pipePaint);

    // Animated water droplets flowing through inlet pipe when filling
    if (pumpRunning) {
      final dotPaint = Paint()..color = Colors.white.withValues(alpha: 0.9);
      for (int i = 0; i < 4; i++) {
        final t = ((phase / (2 * math.pi)) + i * 0.25) % 1.0;
        final dy = (bottomY - 12) - t * (tankH - 26);
        canvas.drawCircle(Offset(24, dy), 2.5, dotPaint);
      }
    }

    // Outlet pipe on right side (subtle glow when draining)
    final outPaint = Paint()
      ..color = draining ? AquaTheme.amber : const Color(0xFF3E3831)
      ..strokeWidth = 5
      ..style = PaintingStyle.stroke;
    canvas.drawLine(Offset(cx + rx, bottomY - 18), Offset(size.width - 26, bottomY - 18), outPaint);

    // Tank glass cylinder body
    final shellRect = Rect.fromLTWH(cx - rx, topY, tankW, tankH);
    final shellPaint = Paint()
      ..shader = LinearGradient(
        colors: [
          Colors.white.withValues(alpha: 0.10),
          Colors.white.withValues(alpha: 0.03),
          Colors.white.withValues(alpha: 0.12),
        ],
      ).createShader(shellRect);

    final bodyPath = Path()
      ..moveTo(cx - rx, topY)
      ..lineTo(cx - rx, bottomY)
      ..arcTo(Rect.fromCenter(center: Offset(cx, bottomY), width: tankW, height: ry * 2), math.pi, -math.pi, false)
      ..lineTo(cx + rx, topY)
      ..close();
    canvas.drawPath(bodyPath, shellPaint);

    // Dynamic animated water column
    if (sensorConnected && levelPct > 0.5) {
      final waterH = (levelPct / 100.0) * (tankH - 8);
      final surfaceY = bottomY - waterH;

      final colorTop = levelPct < 20 ? AquaTheme.danger : AquaTheme.water;
      final colorBottom = levelPct < 20 ? const Color(0xFF7F1D1D) : AquaTheme.waterDeep;

      final waterPath = Path()..moveTo(cx - rx + 2, surfaceY);
      for (double x = -rx + 2; x <= rx - 2; x += 4) {
        final wave = math.sin((x / 24.0) + phase) * (pumpRunning ? 4.2 : 2.0);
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
            colors: [colorTop.withValues(alpha: 0.75), colorBottom.withValues(alpha: 0.92)],
          ).createShader(shellRect),
      );

      // Animated elliptical water meniscus top surface
      canvas.drawOval(
        Rect.fromCenter(center: Offset(cx, surfaceY), width: tankW - 4, height: ry * 1.5),
        Paint()..color = colorTop.withValues(alpha: 0.45),
      );
    }

    // Tank shell outline & top rim
    final outlinePaint = Paint()
      ..color = Colors.white.withValues(alpha: 0.24)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.4;
    canvas.drawOval(Rect.fromCenter(center: Offset(cx, topY), width: tankW, height: ry * 2), outlinePaint);
    canvas.drawOval(Rect.fromCenter(center: Offset(cx, bottomY), width: tankW, height: ry * 2), outlinePaint);
    canvas.drawLine(Offset(cx - rx, topY), Offset(cx - rx, bottomY), outlinePaint);
    canvas.drawLine(Offset(cx + rx, topY), Offset(cx + rx, bottomY), outlinePaint);

    // Pump badge at bottom-left of inlet pipe
    canvas.drawCircle(
      Offset(24, bottomY - 12),
      10,
      Paint()..color = pumpRunning ? AquaTheme.amber : const Color(0xFF2B2520),
    );
  }

  @override
  bool shouldRepaint(covariant _Tank3DPainter oldDelegate) =>
      oldDelegate.levelPct != levelPct ||
      oldDelegate.phase != phase ||
      oldDelegate.pumpRunning != pumpRunning ||
      oldDelegate.sensorConnected != sensorConnected ||
      oldDelegate.yaw != yaw;
}
