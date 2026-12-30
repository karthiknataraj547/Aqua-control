import 'package:flutter/material.dart';
import '../core/theme/aqua_theme.dart';

class StatTile extends StatelessWidget {
  final String value;
  final String label;
  final String sublabel;
  final Color accent;
  final IconData icon;

  const StatTile({
    super.key,
    required this.value,
    required this.label,
    required this.sublabel,
    required this.accent,
    required this.icon,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: AquaTheme.surface,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: AquaTheme.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, color: accent, size: 18),
          const SizedBox(height: 10),
          Text(
            value,
            style: const TextStyle(
              fontSize: 20,
              fontWeight: FontWeight.w800,
              color: AquaTheme.textPrimary,
            ),
          ),
          const SizedBox(height: 2),
          Text(label, style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600)),
          Text(sublabel, style: const TextStyle(fontSize: 10, color: AquaTheme.textMuted)),
        ],
      ),
    );
  }
}
