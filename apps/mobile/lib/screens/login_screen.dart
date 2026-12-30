import 'package:flutter/material.dart';
import 'package:google_sign_in/google_sign_in.dart';
import '../core/config/app_config.dart';
import '../core/state/aqua_controller.dart';
import '../core/theme/aqua_theme.dart';

/// Mandatory Email + Password & optional Google Sign-In screen.
/// No skip/guest bypass button — all users must authenticate.
class LoginScreen extends StatefulWidget {
  final AquaController controller;

  const LoginScreen({super.key, required this.controller});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _nameCtrl = TextEditingController();
  final _emailCtrl = TextEditingController();
  final _passCtrl = TextEditingController();
  bool _register = false;
  bool _busy = false;
  String? _error;

  @override
  void dispose() {
    _nameCtrl.dispose();
    _emailCtrl.dispose();
    _passCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        backgroundColor: Colors.transparent,
        actions: [
          IconButton(
            tooltip: 'Backend Server URL',
            icon: const Icon(Icons.dns_outlined, color: AquaTheme.textSecondary),
            onPressed: _editServerUrl,
          ),
        ],
      ),
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 12),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 420),
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Center(
                    child: Container(
                      width: 72,
                      height: 72,
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        color: AquaTheme.amber.withValues(alpha: 0.14),
                        border: Border.all(color: AquaTheme.borderAmber),
                      ),
                      child: const Icon(Icons.water_drop_rounded, color: AquaTheme.amber, size: 34),
                    ),
                  ),
                  const SizedBox(height: 18),
                  const Text(
                    'AquaControl',
                    textAlign: TextAlign.center,
                    style: TextStyle(fontSize: 28, fontWeight: FontWeight.w800),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    _register
                        ? 'Create your smart water tank account.'
                        : 'Sign in to monitor and control your tanks.',
                    textAlign: TextAlign.center,
                    style: const TextStyle(color: AquaTheme.textSecondary, fontSize: 13),
                  ),
                  const SizedBox(height: 24),
                  if (_error != null) ...[
                    Container(
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: AquaTheme.danger.withValues(alpha: 0.12),
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(color: AquaTheme.danger.withValues(alpha: 0.4)),
                      ),
                      child: Text(_error!, style: const TextStyle(color: AquaTheme.danger, fontSize: 12)),
                    ),
                    const SizedBox(height: 14),
                  ],
                  if (_register) ...[
                    TextField(
                      controller: _nameCtrl,
                      decoration: const InputDecoration(
                        labelText: 'Full Name',
                        prefixIcon: Icon(Icons.person_outline_rounded),
                      ),
                    ),
                    const SizedBox(height: 12),
                  ],
                  TextField(
                    controller: _emailCtrl,
                    keyboardType: TextInputType.emailAddress,
                    decoration: const InputDecoration(
                      labelText: 'Email Address',
                      prefixIcon: Icon(Icons.email_outlined),
                    ),
                  ),
                  const SizedBox(height: 12),
                  TextField(
                    controller: _passCtrl,
                    obscureText: true,
                    decoration: const InputDecoration(
                      labelText: 'Password (min 8 chars)',
                      prefixIcon: Icon(Icons.lock_outline_rounded),
                    ),
                  ),
                  const SizedBox(height: 18),
                  ElevatedButton(
                    style: ElevatedButton.styleFrom(
                      backgroundColor: AquaTheme.amber,
                      foregroundColor: AquaTheme.canvasDeep,
                      padding: const EdgeInsets.symmetric(vertical: 14),
                      shape: const StadiumBorder(),
                    ),
                    onPressed: _busy ? null : _submitEmail,
                    child: Text(
                      _busy
                          ? 'Please wait…'
                          : _register
                              ? 'Create Account'
                              : 'Sign In',
                      style: const TextStyle(fontWeight: FontWeight.w700),
                    ),
                  ),
                  const SizedBox(height: 6),
                  TextButton(
                    onPressed: () => setState(() {
                      _register = !_register;
                      _error = null;
                    }),
                    child: Text(
                      _register
                          ? 'Already have an account? Sign in'
                          : 'New here? Create an account',
                    ),
                  ),
                  const SizedBox(height: 8),
                  OutlinedButton.icon(
                    style: OutlinedButton.styleFrom(
                      padding: const EdgeInsets.symmetric(vertical: 13),
                      side: const BorderSide(color: AquaTheme.border),
                      shape: const StadiumBorder(),
                    ),
                    icon: const Icon(Icons.g_mobiledata_rounded, size: 24),
                    label: const Text('Continue with Google'),
                    onPressed: _busy ? null : _signInWithGoogle,
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }

  Future<void> _submitEmail() async {
    final email = _emailCtrl.text.trim();
    final pass = _passCtrl.text;
    if (!email.contains('@')) {
      setState(() => _error = 'Please enter a valid email address.');
      return;
    }
    if (pass.length < 8) {
      setState(() => _error = 'Password must be at least 8 characters.');
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await widget.controller.api.loginWithEmail(
        email: email,
        password: pass,
        register: _register,
        fullName: _nameCtrl.text.trim(),
      );
      await widget.controller.initialize();
    } catch (e) {
      final msg = e.toString().replaceFirst('Exception: ', '');
      if (msg.contains('sign_in_failed') && msg.contains('10')) {
        setState(() => _error =
            'Google Sign-In OAuth code 10 (DEVELOPER_ERROR). In Google Cloud Console project 775321715462, add an Android OAuth 2.0 Client ID with package "com.aquacontrol.app" and SHA-1 47:4E:67:66:A4:A5:EB:FA:6B:3F:D8:5D:E9:57:C4:F4:50:3F:DD:FE (and add your Google email under Test users if in Testing mode).');
      } else {
        setState(() => _error = msg);
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _signInWithGoogle() async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final googleSignIn = GoogleSignIn(
        scopes: const ['email', 'profile'],
        serverClientId: AppConfig.googleServerClientId.isNotEmpty
            ? AppConfig.googleServerClientId
            : null,
      );
      final account = await googleSignIn.signIn();
      if (account == null) {
        setState(() => _busy = false);
        return;
      }
      final auth = await account.authentication;
      final idToken = auth.idToken;
      if (idToken == null || idToken.isEmpty) {
        throw Exception(
          'Google ID token missing. Pass --dart-define=GOOGLE_SERVER_CLIENT_ID=<web-client-id> and register Android SHA-1 in Google Cloud Console.',
        );
      }
      await widget.controller.api.signInWithGoogleIdToken(idToken);
      await widget.controller.initialize();
    } catch (e) {
      final msg = e.toString().replaceFirst('Exception: ', '');
      if (msg.contains('sign_in_failed') && msg.contains('10')) {
        setState(() => _error =
            'Google Sign-In OAuth code 10 (DEVELOPER_ERROR). In Google Cloud Console project 775321715462, add an Android OAuth 2.0 Client ID with package "com.aquacontrol.app" and SHA-1 47:4E:67:66:A4:A5:EB:FA:6B:3F:D8:5D:E9:57:C4:F4:50:3F:DD:FE (and add your Google email under Test users if in Testing mode).');
      } else {
        setState(() => _error = msg);
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _editServerUrl() async {
    final ctrl = TextEditingController(text: widget.controller.api.baseUrl);
    await showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: AquaTheme.surface,
        title: const Text('Backend Server URL'),
        content: TextField(
          controller: ctrl,
          decoration: const InputDecoration(
            labelText: 'Cloudflare Workers / API URL',
            hintText: 'https://aqua-control.<subdomain>.workers.dev',
          ),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
          ElevatedButton(
            style: ElevatedButton.styleFrom(backgroundColor: AquaTheme.amber, foregroundColor: AquaTheme.canvasDeep),
            onPressed: () async {
              try {
                await widget.controller.api.setBaseUrl(ctrl.text);
                if (ctx.mounted) Navigator.pop(ctx);
              } catch (e) {
                if (mounted) setState(() => _error = e.toString());
              }
            },
            child: const Text('Save'),
          ),
        ],
      ),
    );
  }
}
