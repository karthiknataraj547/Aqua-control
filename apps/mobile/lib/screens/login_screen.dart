import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:google_sign_in/google_sign_in.dart';
import '../core/config/app_config.dart';
import '../core/models/models.dart';
import '../core/services/app_update_service.dart';
import '../core/state/aqua_controller.dart';
import '../core/theme/aqua_theme.dart';
import '../widgets/google_logo_icon.dart';

/// Light tricolor sign-in screen with top-right App Update button
/// (version & build check ONLY — no backend URL, no extra links).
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
  bool _obscure = true;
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
      backgroundColor: AquaTheme.canvas,
      body: SafeArea(
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 10, 16, 0),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.end,
                children: [
                  InkWell(
                    borderRadius: BorderRadius.circular(999),
                    onTap: _openUpdateSheet,
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 7),
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(999),
                        color: AquaTheme.surface,
                        border: Border.all(color: AquaTheme.borderStrong),
                      ),
                      child: const Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Icon(Icons.system_update_alt_rounded, size: 15, color: AquaTheme.water),
                          SizedBox(width: 6),
                          Text(
                            'Updates',
                            style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: AquaTheme.textPrimary),
                          ),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
            ),
            Expanded(
              child: Center(
                child: SingleChildScrollView(
                  padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 16),
                  child: ConstrainedBox(
                    constraints: const BoxConstraints(maxWidth: 400),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        Center(
                          child: Container(
                            width: 68,
                            height: 68,
                            decoration: BoxDecoration(
                              shape: BoxShape.circle,
                              color: AquaTheme.waterSoft,
                              border: Border.all(color: AquaTheme.border),
                            ),
                            child: const Icon(Icons.water_drop_rounded, color: AquaTheme.water, size: 32),
                          ),
                        ),
                        const SizedBox(height: 16),
                        const Text(
                          'AquaControl',
                          textAlign: TextAlign.center,
                          style: TextStyle(
                            fontSize: 26,
                            fontWeight: FontWeight.w800,
                            letterSpacing: -0.5,
                            color: AquaTheme.textPrimary,
                          ),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          _register ? 'Create your account' : 'Sign in to manage your water system',
                          textAlign: TextAlign.center,
                          style: const TextStyle(color: AquaTheme.textSecondary, fontSize: 13.5),
                        ),
                        const SizedBox(height: 24),
                        Container(
                          padding: const EdgeInsets.all(20),
                          decoration: AquaTheme.glassCard(radius: 18),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.stretch,
                            children: [
                              if (_error != null) ...[
                                Container(
                                  padding: const EdgeInsets.all(11),
                                  decoration: BoxDecoration(
                                    color: AquaTheme.dangerSoft,
                                    borderRadius: BorderRadius.circular(10),
                                    border: Border.all(color: AquaTheme.danger.withValues(alpha: 0.4)),
                                  ),
                                  child: Text(
                                    _error!,
                                    style: const TextStyle(color: AquaTheme.danger, fontSize: 12),
                                  ),
                                ),
                                const SizedBox(height: 12),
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
                                obscureText: _obscure,
                                decoration: InputDecoration(
                                  labelText: 'Password (min 8 chars)',
                                  prefixIcon: const Icon(Icons.lock_outline_rounded),
                                  suffixIcon: IconButton(
                                    icon: Icon(
                                      _obscure ? Icons.visibility_outlined : Icons.visibility_off_outlined,
                                      size: 19,
                                      color: AquaTheme.textSecondary,
                                    ),
                                    onPressed: () => setState(() => _obscure = !_obscure),
                                  ),
                                ),
                              ),
                              const SizedBox(height: 18),
                              ElevatedButton(
                                onPressed: _busy ? null : _submitEmail,
                                child: Text(
                                  _busy ? 'Please wait…' : (_register ? 'Create Account' : 'Sign In'),
                                  style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 14.5),
                                ),
                              ),
                              const SizedBox(height: 4),
                              TextButton(
                                onPressed: () => setState(() {
                                  _register = !_register;
                                  _error = null;
                                }),
                                child: Text(
                                  _register ? 'Already have an account? Sign in' : 'New here? Create an account',
                                ),
                              ),
                              const Padding(
                                padding: EdgeInsets.symmetric(vertical: 4),
                                child: Row(
                                  children: [
                                    Expanded(child: Divider(color: AquaTheme.border)),
                                    Padding(
                                      padding: EdgeInsets.symmetric(horizontal: 10),
                                      child: Text('OR', style: TextStyle(fontSize: 10.5, color: AquaTheme.textMuted)),
                                    ),
                                    Expanded(child: Divider(color: AquaTheme.border)),
                                  ],
                                ),
                              ),
                              const SizedBox(height: 6),
                              OutlinedButton(
                                style: OutlinedButton.styleFrom(
                                  backgroundColor: Colors.white,
                                  foregroundColor: const Color(0xFF1F1F1F),
                                  side: const BorderSide(color: Color(0xFFDADCE0), width: 1.0),
                                  padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 13),
                                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                                  elevation: 0,
                                ),
                                onPressed: _busy ? null : _signInWithGoogle,
                                child: const Row(
                                  mainAxisAlignment: MainAxisAlignment.center,
                                  children: [
                                    GoogleLogoIcon(size: 19),
                                    SizedBox(width: 11),
                                    Text(
                                      'Continue with Google',
                                      style: TextStyle(
                                        fontSize: 14,
                                        fontWeight: FontWeight.w600,
                                        letterSpacing: 0.1,
                                        color: Color(0xFF1F1F1F),
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(height: 18),
                        Text(
                          'v${AppConfig.appVersion} (${AppConfig.appBuildNumber})',
                          textAlign: TextAlign.center,
                          style: const TextStyle(fontFamily: 'monospace', fontSize: 11, color: AquaTheme.textMuted),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ),
          ],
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
      setState(() => _error = e.toString().replaceFirst('Exception: ', ''));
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
        serverClientId: AppConfig.googleServerClientId.isNotEmpty ? AppConfig.googleServerClientId : null,
      );
      // Always clear any cached Google account first so relogin forces the
      // Google account selection sheet and obtains a freshly verified ID token.
      try {
        await googleSignIn.signOut();
      } catch (_) {}
      final account = await googleSignIn.signIn();
      if (account == null) {
        if (mounted) setState(() => _busy = false);
        return;
      }
      final auth = await account.authentication;
      final idToken = auth.idToken;
      if (idToken == null || idToken.isEmpty) {
        throw Exception('Google sign-in did not return an ID token.');
      }
      await widget.controller.api.signInWithGoogleIdToken(idToken);
      await widget.controller.initialize();
    } catch (e) {
      final msg = e.toString().replaceFirst('Exception: ', '');
      if (msg.contains('sign_in_failed') && msg.contains('10')) {
        setState(() => _error = 'Google Sign-In configuration mismatch (code 10). Sign in with email or contact support.');
      } else {
        setState(() => _error = msg);
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _openUpdateSheet() async {
    await showDialog<void>(
      context: context,
      builder: (_) => _LoginUpdateDialog(controller: widget.controller),
    );
  }
}

class _LoginUpdateDialog extends StatefulWidget {
  final AquaController controller;
  const _LoginUpdateDialog({required this.controller});

  @override
  State<_LoginUpdateDialog> createState() => _LoginUpdateDialogState();
}

class _LoginUpdateDialogState extends State<_LoginUpdateDialog> {
  final AppUpdateService _updater = AppUpdateService();
  AppVersionInfo? _info;
  bool _checking = false;
  bool _checked = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _updater.addListener(_refresh);
  }

  void _refresh() {
    if (mounted) setState(() {});
  }

  @override
  void dispose() {
    _updater.removeListener(_refresh);
    _updater.dispose();
    super.dispose();
  }

  Future<void> _check() async {
    setState(() {
      _checking = true;
      _error = null;
    });
    try {
      final platform = defaultTargetPlatform == TargetPlatform.iOS ? 'ios' : 'android';
      final info = await widget.controller.api.checkAppVersion(platform: platform);
      if (mounted) {
        setState(() {
          _info = info;
          _checked = true;
          _checking = false;
        });
      }
    } catch (_) {
      if (mounted) {
        setState(() {
          _checking = false;
          _checked = true;
          _error = 'Unable to check updates.';
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final updateAvailable = _info?.updateAvailable == true;
    return AlertDialog(
      backgroundColor: AquaTheme.surface,
      title: const Text('App Update', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w700)),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: AquaTheme.canvas,
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: AquaTheme.border),
            ),
            child: Column(
              children: [
                _row('Version', 'v${AppConfig.appVersion}'),
                const SizedBox(height: 6),
                _row('Build', '${AppConfig.appBuildNumber}'),
                if (_checked && _info != null) ...[
                  const Divider(height: 18),
                  _row('Latest Version', 'v${_info!.latestVersion}'),
                  const SizedBox(height: 6),
                  _row('Latest Build', '${_info!.buildNumber}'),
                ],
              ],
            ),
          ),
          if (_error != null) ...[
            const SizedBox(height: 10),
            Text(_error!, style: const TextStyle(color: AquaTheme.danger, fontSize: 12)),
          ] else if (_checked && _info != null && !updateAvailable) ...[
            const SizedBox(height: 10),
            const Row(
              children: [
                Icon(Icons.check_circle_rounded, color: AquaTheme.ok, size: 16),
                SizedBox(width: 6),
                Text('Latest version installed.', style: TextStyle(color: AquaTheme.ok, fontSize: 12, fontWeight: FontWeight.w600)),
              ],
            ),
          ],
          if (_updater.isBusy) ...[
            const SizedBox(height: 12),
            LinearProgressIndicator(
              value: _updater.state == UpdateDownloadState.verifying
                  ? null
                  : (_updater.totalBytes > 0 ? _updater.progress : null),
              color: AquaTheme.water,
              backgroundColor: AquaTheme.canvasMid,
            ),
          ],
          if (_updater.errorMessage != null && !_updater.isBusy) ...[
            const SizedBox(height: 8),
            Text(_updater.errorMessage!, style: const TextStyle(color: AquaTheme.danger, fontSize: 11.5)),
          ],
        ],
      ),
      actions: [
        TextButton(onPressed: _updater.isBusy ? null : () => Navigator.pop(context), child: const Text('Close')),
        if (updateAvailable && _info != null)
          ElevatedButton(
            onPressed: _updater.isBusy ? null : () => _updater.downloadAndInstall(_info!),
            child: Text(_updater.isBusy ? 'Downloading…' : 'Download'),
          )
        else
          ElevatedButton(
            onPressed: _checking ? null : _check,
            child: Text(_checking ? 'Checking…' : 'Check updates'),
          ),
      ],
    );
  }

  Widget _row(String k, String v) => Row(
        children: [
          Text(k, style: const TextStyle(fontSize: 12.5, color: AquaTheme.textSecondary)),
          const Spacer(),
          Text(v, style: const TextStyle(fontFamily: 'monospace', fontSize: 12.5, fontWeight: FontWeight.w700)),
        ],
      );
}
