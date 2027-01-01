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
      padding: const EdgeInsets.all(15),
      decoration: AquaTheme.glassCard(radius: 20),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Container(
            width: 34,
            height: 34,
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(11),
              color: accent.withValues(alpha: 0.15),
              border: Border.all(color: accent.withValues(alpha: 0.35)),
            ),
            child: Icon(icon, color: accent, size: 18),
          ),
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                value,
                style: const TextStyle(
                  fontSize: 21,
                  fontWeight: FontWeight.w800,
                  letterSpacing: -0.4,
                  color: AquaTheme.textPrimary,
                ),
              ),
              const SizedBox(height: 1),
              Text(
                label,
                style: const TextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.w600,
                  color: AquaTheme.textPrimary,
                ),
              ),
              Text(
                sublabel,
                style: const TextStyle(fontSize: 10, color: AquaTheme.textMuted),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
