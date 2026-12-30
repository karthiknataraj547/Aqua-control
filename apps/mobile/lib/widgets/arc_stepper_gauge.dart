import 'package:flutter/material.dart';
import '../core/theme/aqua_theme.dart';

/// Reference-inspired exact stepper row for automation thresholds.
class ExactStepperRow extends StatelessWidget {
  final String label;
  final String unit;
  final int value;
  final int min;
  final int max;
  final int step;
  final ValueChanged<int> onChanged;

  const ExactStepperRow({
    super.key,
    required this.label,
    required this.unit,
    required this.value,
    required this.min,
    required this.max,
    this.step = 5,
    required this.onChanged,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
      decoration: BoxDecoration(
        color: AquaTheme.surfaceElevated,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AquaTheme.border),
      ),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(label, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600)),
                Text(
                  'Range $min–$max $unit',
                  style: const TextStyle(fontSize: 10, color: AquaTheme.textMuted),
                ),
              ],
            ),
          ),
          IconButton.filledTonal(
            style: IconButton.styleFrom(backgroundColor: Colors.white10),
            onPressed: value - step >= min ? () => onChanged(value - step) : null,
            icon: const Icon(Icons.remove, size: 18),
          ),
          SizedBox(
            width: 58,
            child: Text(
              '$value$unit',
              textAlign: TextAlign.center,
              style: const TextStyle(
                fontSize: 16,
                fontWeight: FontWeight.w800,
                color: AquaTheme.amberBright,
                fontFamily: 'monospace',
              ),
            ),
          ),
          IconButton.filled(
            style: IconButton.styleFrom(
              backgroundColor: AquaTheme.amber,
              foregroundColor: AquaTheme.canvasDeep,
            ),
            onPressed: value + step <= max ? () => onChanged(value + step) : null,
            icon: const Icon(Icons.add, size: 18),
          ),
        ],
      ),
    );
  }
}
