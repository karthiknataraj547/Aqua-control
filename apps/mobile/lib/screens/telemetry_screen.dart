import 'package:flutter/material.dart';
import '../core/models/models.dart';
import '../core/state/aqua_controller.dart';
import '../core/theme/aqua_theme.dart';

class TelemetryScreen extends StatefulWidget {
  final AquaController controller;

  const TelemetryScreen({super.key, required this.controller});

  @override
  State<TelemetryScreen> createState() => _TelemetryScreenState();
}

class _TelemetryScreenState extends State<TelemetryScreen> {
  static const _ranges = ['1h', '6h', '24h', '7d', '30d', '3m', '6m', '1y'];
  String _range = '24h';
  List<TelemetryPoint> _points = [];
  bool _loading = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final tankId = widget.controller.activeDevice?.tankId;
    if (tankId == null || tankId.isEmpty) return;
    setState(() => _loading = true);
    try {
      final pts = await widget.controller.api.fetchTelemetry(tankId: tankId, range: _range);
      if (mounted) setState(() => _points = pts);
    } catch (_) {
      // Show empty state cleanly without fabricating production telemetry
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(18),
      children: [
        const Text('Telemetry', style: TextStyle(fontSize: 22, fontWeight: FontWeight.w800)),
        const SizedBox(height: 4),
        const Text(
          '365+ day TimescaleDB historical monitoring',
          style: TextStyle(fontSize: 12, color: AquaTheme.textSecondary),
        ),
        const SizedBox(height: 14),
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          child: Row(
            children: _ranges.map((r) {
              final selected = r == _range;
              return Padding(
                padding: const EdgeInsets.only(right: 8),
                child: ChoiceChip(
                  label: Text(r),
                  selected: selected,
                  selectedColor: AquaTheme.amber,
                  labelStyle: TextStyle(
                    fontFamily: 'monospace',
                    fontWeight: FontWeight.w700,
                    color: selected ? AquaTheme.canvasDeep : AquaTheme.textSecondary,
                  ),
                  onSelected: (_) {
                    setState(() => _range = r);
                    _load();
                  },
                ),
              );
            }).toList(),
          ),
        ),
        const SizedBox(height: 18),
        _chartCard('Water Level (%)', Icons.waves_rounded, AquaTheme.water, (p) => p.levelPct),
        const SizedBox(height: 14),
        _chartCard('Water Quality (TDS ppm)', Icons.water_drop_outlined, AquaTheme.tealGlow, (p) => p.tdsPpm),
        const SizedBox(height: 14),
        _chartCard('Water Consumption (L)', Icons.speed_rounded, AquaTheme.aquaBright, (p) => p.consumptionL),
      ],
    );
  }

  Widget _chartCard(String title, IconData icon, Color color, double Function(TelemetryPoint) pick) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AquaTheme.surface,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: AquaTheme.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(icon, size: 17, color: color),
              const SizedBox(width: 8),
              Text(title, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 14)),
            ],
          ),
          const SizedBox(height: 14),
          SizedBox(
            height: 140,
            width: double.infinity,
            child: _loading
                ? const Center(child: CircularProgressIndicator(color: AquaTheme.amber))
                : _points.isEmpty
                    ? const Center(
                        child: Text(
                          'Connect a device to record live telemetry.',
                          style: TextStyle(fontSize: 12, color: AquaTheme.textMuted),
                        ),
                      )
                    : CustomPaint(
                        painter: _SimpleLineChartPainter(
                          values: _points.map(pick).toList(),
                          color: color,
                        ),
                      ),
          ),
        ],
      ),
    );
  }
}

class _SimpleLineChartPainter extends CustomPainter {
  final List<double> values;
  final Color color;

  _SimpleLineChartPainter({required this.values, required this.color});

  @override
  void paint(Canvas canvas, Size size) {
    if (values.length < 2) return;
    final maxV = values.reduce((a, b) => a > b ? a : b).clamp(1.0, double.infinity);
    final path = Path();
    for (int i = 0; i < values.length; i++) {
      final x = (size.width * i) / (values.length - 1);
      final y = size.height - ((values[i] / maxV) * (size.height - 16)) - 8;
      if (i == 0) {
        path.moveTo(x, y);
      } else {
        path.lineTo(x, y);
      }
    }
    canvas.drawPath(
      path,
      Paint()
        ..color = color
        ..style = PaintingStyle.stroke
        ..strokeWidth = 2.4
        ..strokeCap = StrokeCap.round,
    );
  }

  @override
  bool shouldRepaint(covariant _SimpleLineChartPainter oldDelegate) =>
      oldDelegate.values != values || oldDelegate.color != color;
}
