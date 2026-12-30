import 'package:flutter/material.dart';
import 'package:google_sign_in/google_sign_in.dart';
import '../core/state/aqua_controller.dart';
import '../core/theme/aqua_theme.dart';

/// Email + Password & optional Google Sign-In screen.
/// Mobile OTP authentication is intentionally skipped for the current build.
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
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(24),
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
                  const Text(
                    'Smart water tank monitoring & local-first pump control.',
                    textAlign: TextAlign.center,
                    style: TextStyle(color: AquaTheme.textSecondary, fontSize: 13),
                  ),
                  const SizedBox(height: 26),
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
                      labelText: 'Password',
                      prefixIcon: Icon(Icons.lock_outline_rounded),
                    ),
                  ),
                  const SizedBox(height: 16),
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
                  TextButton(
                    onPressed: () => setState(() => _register = !_register),
                    child: Text(
                      _register
                          ? 'Already have an account? Sign in'
                          : 'New here? Create an account',
                    ),
                  ),
                  const SizedBox(height: 10),
                  OutlinedButton.icon(
                    style: OutlinedButton.styleFrom(
                      padding: const EdgeInsets.symmetric(vertical: 13),
                      side: const BorderSide(color: AquaTheme.border),
                      shape: const StadiumBorder(),
                    ),
                    icon: const Icon(Icons.g_mobiledata_rounded, size: 24),
                    label: const Text('Continue with Google OAuth'),
                    onPressed: _busy ? null : _signInWithGoogle,
                  ),
                  const SizedBox(height: 10),
                  TextButton.icon(
                    icon: const Icon(Icons.explore_outlined, size: 18, color: AquaTheme.textSecondary),
                    label: const Text(
                      'Skip Sign-In (Explore App UI)',
                      style: TextStyle(color: AquaTheme.textSecondary, fontSize: 12),
                    ),
                    onPressed: _enterGuestPreview,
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
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await widget.controller.api.loginWithEmail(
        email: _emailCtrl.text.trim(),
        password: _passCtrl.text,
        register: _register,
        fullName: _nameCtrl.text.trim(),
      );
      await widget.controller.initialize();
    } catch (e) {
      setState(() => _error = e.toString());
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
      final googleSignIn = GoogleSignIn(scopes: ['email', 'profile']);
      final account = await googleSignIn.signIn();
      if (account == null) {
        setState(() => _busy = false);
        return;
      }
      final auth = await account.authentication;
      final idToken = auth.idToken;
      if (idToken == null || idToken.isEmpty) {
        throw Exception('Google ID token unavailable. Verify OAuth client ID configuration.');
      }
      await widget.controller.api.signInWithGoogleIdToken(idToken);
      await widget.controller.initialize();
    } catch (e) {
      setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  void _enterGuestPreview() {
    widget.controller.enterPreviewMode();
  }
}
