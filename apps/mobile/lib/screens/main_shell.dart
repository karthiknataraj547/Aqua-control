import 'package:flutter/material.dart';
import '../core/state/aqua_controller.dart';
import '../core/theme/aqua_theme.dart';
import 'dashboard_screen.dart';
import 'devices_screen.dart';
import 'telemetry_screen.dart';
import 'settings_screen.dart';

class MainShell extends StatefulWidget {
  final AquaController controller;

  const MainShell({super.key, required this.controller});

  @override
  State<MainShell> createState() => _MainShellState();
}

class _MainShellState extends State<MainShell> {
  int _tab = 0;

  @override
  Widget build(BuildContext context) {
    final pages = [
      DashboardScreen(controller: widget.controller),
      DevicesScreen(controller: widget.controller),
      TelemetryScreen(controller: widget.controller),
      SettingsScreen(controller: widget.controller),
    ];

    return Scaffold(
      body: SafeArea(child: pages[_tab]),
      bottomNavigationBar: Container(
        decoration: const BoxDecoration(
          border: Border(top: BorderSide(color: AquaTheme.border)),
        ),
        child: BottomNavigationBar(
          currentIndex: _tab,
          onTap: (i) => setState(() => _tab = i),
          items: const [
            BottomNavigationBarItem(icon: Icon(Icons.water_drop_rounded), label: 'Dashboard'),
            BottomNavigationBarItem(icon: Icon(Icons.memory_rounded), label: 'Devices'),
            BottomNavigationBarItem(icon: Icon(Icons.show_chart_rounded), label: 'Telemetry'),
            BottomNavigationBarItem(icon: Icon(Icons.tune_rounded), label: 'Settings'),
          ],
        ),
      ),
    );
  }
}
