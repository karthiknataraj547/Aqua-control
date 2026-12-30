import 'package:flutter/material.dart';
import '../core/theme/aqua_theme.dart';

class NodeLinkAnimation extends StatefulWidget {
  final bool mainOnline;
  final bool subOnline;
  final int rssiDbm;
  final String lastCommLabel;

  const NodeLinkAnimation({
    super.key,
    required this.mainOnline,
    required this.subOnline,
    required this.rssiDbm,
    required this.lastCommLabel,
  });

  @override
  State<NodeLinkAnimation> createState() => _NodeLinkAnimationState();
}

class _NodeLinkAnimationState extends State<NodeLinkAnimation>
    with SingleTickerProviderStateMixin {
  late final AnimationController _ctrl;

  @override
  void initState() {
    super.initState();
    _ctrl = AnimationController(vsync: this, duration: const Duration(milliseconds: 1400))
      ..repeat();
  }

  @override
  void dispose() {
    _ctrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final linked = widget.mainOnline && widget.subOnline;
    final linkColor = linked ? AquaTheme.ok : AquaTheme.danger;

    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: AquaTheme.surfaceElevated,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: linkColor.withValues(alpha: 0.35)),
      ),
      child: Column(
        children: [
          Row(
            children: [
              _nodeBox(Icons.memory_rounded, 'Main Node', widget.mainOnline),
              Expanded(
                child: Column(
                  children: [
                    Text(
                      linked ? '${widget.rssiDbm} dBm' : 'DISCONNECTED',
                      style: TextStyle(
                        fontSize: 10,
                        fontFamily: 'monospace',
                        fontWeight: FontWeight.w700,
                        color: linkColor,
                      ),
                    ),
                    const SizedBox(height: 6),
                    AnimatedBuilder(
                      animation: _ctrl,
                      builder: (_, __) => Stack(
                        alignment: Alignment.centerLeft,
                        children: [
                          Container(height: 2, color: Colors.white12),
                          if (linked)
                            Align(
                              alignment: Alignment(_ctrl.value * 2 - 1, 0),
                              child: Container(
                                width: 14,
                                height: 4,
                                decoration: BoxDecoration(
                                  color: AquaTheme.ok,
                                  borderRadius: BorderRadius.circular(4),
                                ),
                              ),
                            ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 4),
                    const Text(
                      'ESP-NOW',
                      style: TextStyle(fontSize: 9, color: AquaTheme.textMuted, letterSpacing: 1.5),
                    ),
                  ],
                ),
              ),
              _nodeBox(Icons.waves_rounded, 'Sub Node', widget.subOnline),
            ],
          ),
          const SizedBox(height: 8),
          Text(
            'Last ESP-NOW packet: ${widget.lastCommLabel}',
            style: const TextStyle(fontSize: 10, color: AquaTheme.textSecondary, fontFamily: 'monospace'),
          ),
        ],
      ),
    );
  }

  Widget _nodeBox(IconData icon, String label, bool online) {
    final c = online ? AquaTheme.ok : AquaTheme.danger;
    return Container(
      width: 82,
      padding: const EdgeInsets.symmetric(vertical: 10, horizontal: 6),
      decoration: BoxDecoration(
        color: c.withValues(alpha: 0.1),
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: c.withValues(alpha: 0.4)),
      ),
      child: Column(
        children: [
          Icon(icon, color: c, size: 20),
          const SizedBox(height: 4),
          Text(label, style: const TextStyle(fontSize: 10, fontWeight: FontWeight.w600)),
        ],
      ),
    );
  }
}
