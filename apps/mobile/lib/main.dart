import 'package:flutter/material.dart';
import 'core/state/aqua_controller.dart';
import 'core/theme/aqua_theme.dart';
import 'screens/login_screen.dart';
import 'screens/main_shell.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(const AquaControlApp());
}

class AquaControlApp extends StatefulWidget {
  const AquaControlApp({super.key});

  @override
  State<AquaControlApp> createState() => _AquaControlAppState();
}

class _AquaControlAppState extends State<AquaControlApp> {
  final AquaController _controller = AquaController();

  @override
  void initState() {
    super.initState();
    _controller.initialize();
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'AquaControl',
      debugShowCheckedModeBanner: false,
      theme: AquaTheme.dark(),
      home: ListenableBuilder(
        listenable: _controller,
        builder: (_, __) {
          if (_controller.loading) {
            return const Scaffold(
              body: Center(child: CircularProgressIndicator(color: AquaTheme.amber)),
            );
          }
          if (_controller.api.token == null && !_controller.previewMode) {
            return LoginScreen(controller: _controller);
          }
          return MainShell(controller: _controller);
        },
      ),
    );
  }
}
