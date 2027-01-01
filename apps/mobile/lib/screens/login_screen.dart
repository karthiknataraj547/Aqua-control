import 'dart:ui';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:google_sign_in/google_sign_in.dart';
import '../core/config/app_config.dart';
import '../core/models/models.dart';
import '../core/services/app_update_service.dart';
import '../core/state/aqua_controller.dart';
import '../core/theme/aqua_theme.dart';

/// Mandatory Email + Password & Google Sign-In screen styled in 3D oceanic glass.
/// Includes a compact top-right App Update button (version & build check ONLY —
/// zero server URL dialog, zero external links, downloads only if a newer build exists).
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
      body: Container(
        decoration: AquaTheme.oceanBackdrop(),
        child: Stack(
          children: [
            // Layered 3D ambient caustic spheres
            Positioned(
              top: -110,
              right: -70,
              child: Container(
                width: 300,
                height: 300,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  gradient: RadialGradient(
                    colors: [
                      AquaTheme.water.withValues(alpha: 0.2),
                      Colors.transparent,
                    ],
                  ),
                ),
              ),
            ),
            Positioned(
              bottom: -120,
              left: -80,
              child: Container(
                width: 320,
                height: 320,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  gradient: RadialGradient(
                    colors: [
                      AquaTheme.tealGlow.withValues(alpha: 0.12),
                      Colors.transparent,
                    ],
                  ),
                ),
              ),
            ),
            SafeArea(
              child: Column(
                children: [
                  // Top bar with compact App Update check button (replaces server URL button)
                  Padding(
                    padding: const EdgeInsets.fromLTRB(20, 10, 18, 0),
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
                              color: AquaTheme.surfaceElevated.withValues(alpha: 0.72),
                              border: Border.all(color: AquaTheme.borderStrong),
                            ),
                            child: const Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Icon(Icons.system_update_rounded, size: 15, color: AquaTheme.aquaBright),
                                SizedBox(width: 6),
                                Text(
                                  'Updates',
                                  style: TextStyle(
                                    fontSize: 11.5,
                                    fontWeight: FontWeight.w700,
                                    color: AquaTheme.textPrimary,
                                  ),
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
                          constraints: const BoxConstraints(maxWidth: 420),
                          child: Column(
                            mainAxisAlignment: MainAxisAlignment.center,
                            crossAxisAlignment: CrossAxisAlignment.stretch,
                            children: [
                              // 3D Sculpted Water Drop Emblem
                              Center(
                                child: Container(
                                  width: 88,
                                  height: 88,
                                  decoration: BoxDecoration(
                                    shape: BoxShape.circle,
                                    gradient: const LinearGradient(
                                      begin: Alignment.topLeft,
                                      end: Alignment.bottomRight,
                                      colors: [Color(0xFF1A4B72), Color(0xFF061A2B)],
                                    ),
                                    border: Border.all(color: AquaTheme.borderWater, width: 1.4),
                                    boxShadow: [
                                      BoxShadow(
                                        color: AquaTheme.water.withValues(alpha: 0.34),
                                        blurRadius: 34,
                                        spreadRadius: -4,
                                        offset: const Offset(0, 10),
                                      ),
                                      BoxShadow(
                                        color: Colors.black.withValues(alpha: 0.48),
                                        blurRadius: 22,
                                        offset: const Offset(0, 14),
                                      ),
                                    ],
                                  ),
                                  child: const Icon(
                                    Icons.water_drop_rounded,
                                    color: AquaTheme.aquaBright,
                                    size: 40,
                                  ),
                                ),
                              ),
                              const SizedBox(height: 20),
                              const Text(
                                'AquaControl',
                                textAlign: TextAlign.center,
                                style: TextStyle(
                                  fontSize: 30,
                                  fontWeight: FontWeight.w800,
                                  letterSpacing: -0.6,
                                  color: AquaTheme.textPrimary,
                                ),
                              ),
                              const SizedBox(height: 6),
                              Text(
                                _register
                                    ? 'Create your smart water tank account.'
                                    : 'Precision water monitoring at your fingertips.',
                                textAlign: TextAlign.center,
                                style: const TextStyle(color: AquaTheme.textSecondary, fontSize: 13.5),
                              ),
                              const SizedBox(height: 26),

                              // Frosted 3D Glass Auth Card
                              ClipRRect(
                                borderRadius: BorderRadius.circular(26),
                                child: BackdropFilter(
                                  filter: ImageFilter.blur(sigmaX: 16, sigmaY: 16),
                                  child: Container(
                                    padding: const EdgeInsets.all(20),
                                    decoration: AquaTheme.glassCard(radius: 26, highlighted: true),
                                    child: Column(
                                      crossAxisAlignment: CrossAxisAlignment.stretch,
                                      children: [
                                        if (_error != null) ...[
                                          Container(
                                            padding: const EdgeInsets.all(12),
                                            decoration: BoxDecoration(
                                              color: AquaTheme.danger.withValues(alpha: 0.14),
                                              borderRadius: BorderRadius.circular(14),
                                              border: Border.all(
                                                color: AquaTheme.danger.withValues(alpha: 0.45),
                                              ),
                                            ),
                                            child: Text(
                                              _error!,
                                              style: const TextStyle(
                                                color: AquaTheme.danger,
                                                fontSize: 12,
                                                height: 1.35,
                                              ),
                                            ),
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
                                          obscureText: _obscure,
                                          decoration: InputDecoration(
                                            labelText: 'Password (min 8 chars)',
                                            prefixIcon: const Icon(Icons.lock_outline_rounded),
                                            suffixIcon: IconButton(
                                              icon: Icon(
                                                _obscure
                                                    ? Icons.visibility_outlined
                                                    : Icons.visibility_off_outlined,
                                                color: AquaTheme.textSecondary,
                                                size: 19,
                                              ),
                                              onPressed: () => setState(() => _obscure = !_obscure),
                                            ),
                                          ),
                                        ),
                                        const SizedBox(height: 20),
                                        Container(
                                          decoration: BoxDecoration(
                                            borderRadius: BorderRadius.circular(999),
                                            gradient: const LinearGradient(
                                              colors: [AquaTheme.water, AquaTheme.waterDeep],
                                            ),
                                            boxShadow: [
                                              BoxShadow(
                                                color: AquaTheme.water.withValues(alpha: 0.36),
                                                blurRadius: 18,
                                                offset: const Offset(0, 8),
                                              ),
                                            ],
                                          ),
                                          child: ElevatedButton(
                                            style: ElevatedButton.styleFrom(
                                              backgroundColor: Colors.transparent,
                                              shadowColor: Colors.transparent,
                                              foregroundColor: AquaTheme.canvasDeep,
                                              padding: const EdgeInsets.symmetric(vertical: 15),
                                              shape: const StadiumBorder(),
                                            ),
                                            onPressed: _busy ? null : _submitEmail,
                                            child: Text(
                                              _busy
                                                  ? 'Please wait…'
                                                  : _register
                                                      ? 'Create Account'
                                                      : 'Sign In',
                                              style: const TextStyle(
                                                fontWeight: FontWeight.w800,
                                                fontSize: 14.5,
                                              ),
                                            ),
                                          ),
                                        ),
                                        const SizedBox(height: 8),
                                        TextButton(
                                          onPressed: () => setState(() {
                                            _register = !_register;
                                            _error = null;
                                          }),
                                          child: Text(
                                            _register
                                                ? 'Already have an account? Sign in'
                                                : 'New here? Create an account',
                                            style: const TextStyle(color: AquaTheme.aquaBright),
                                          ),
                                        ),
                                        const Padding(
                                          padding: EdgeInsets.symmetric(vertical: 4),
                                          child: Row(
                                            children: [
                                              Expanded(child: Divider(color: AquaTheme.border)),
                                              Padding(
                                                padding: EdgeInsets.symmetric(horizontal: 10),
                                                child: Text(
                                                  'OR',
                                                  style: TextStyle(
                                                    fontSize: 10.5,
                                                    letterSpacing: 1.5,
                                                    color: AquaTheme.textMuted,
                                                  ),
                                                ),
                                              ),
                                              Expanded(child: Divider(color: AquaTheme.border)),
                                            ],
                                          ),
                                        ),
                                        const SizedBox(height: 6),
                                        OutlinedButton.icon(
                                          style: OutlinedButton.styleFrom(
                                            backgroundColor: Colors.white.withValues(alpha: 0.04),
                                            padding: const EdgeInsets.symmetric(vertical: 13),
                                            side: const BorderSide(color: AquaTheme.borderStrong),
                                            shape: const StadiumBorder(),
                                          ),
                                          icon: const Icon(Icons.g_mobiledata_rounded, size: 24, color: AquaTheme.textPrimary),
                                          label: const Text(
                                            'Continue with Google',
                                            style: TextStyle(fontWeight: FontWeight.w600),
                                          ),
                                          onPressed: _busy ? null : _signInWithGoogle,
                                        ),
                                      ],
                                    ),
                                  ),
                                ),
                              ),
                              const SizedBox(height: 18),
                              Text(
                                'v${AppConfig.appVersion} (${AppConfig.appBuildNumber})',
                                textAlign: TextAlign.center,
                                style: const TextStyle(
                                  fontFamily: 'monospace',
                                  fontSize: 11,
                                  color: AquaTheme.textMuted,
                                ),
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
        throw Exception('Google sign-in did not return an ID token.');
      }
      await widget.controller.api.signInWithGoogleIdToken(idToken);
      await widget.controller.initialize();
    } catch (e) {
      final msg = e.toString().replaceFirst('Exception: ', '');
      if (msg.contains('sign_in_failed') && msg.contains('10')) {
        setState(() => _error =
            'Google Sign-In configuration mismatch (code 10). Contact support or sign in with email.');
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

/// Minimal Login Update dialog — strictly shows version & build number and Check Updates.
/// Zero links, zero URLs, and only shows Download if server build > installed build.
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
    _updater.addListener(_onUpdate);
  }

  void _onUpdate() {
    if (mounted) setState(() {});
  }

  @override
  void dispose() {
    _updater.removeListener(_onUpdate);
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
      backgroundColor: AquaTheme.surfaceSolid,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(24),
        side: const BorderSide(color: AquaTheme.borderStrong),
      ),
      title: const Row(
        children: [
          Icon(Icons.system_update_rounded, color: AquaTheme.water),
          SizedBox(width: 10),
          Text('App Update', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
        ],
      ),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: AquaTheme.canvasDeep,
              borderRadius: BorderRadius.circular(14),
              border: Border.all(color: AquaTheme.border),
            ),
            child: Column(
              children: [
                _row('Version', 'v${AppConfig.appVersion}'),
                const SizedBox(height: 6),
                _row('Build', '${AppConfig.appBuildNumber}'),
                if (_checked && _info != null) ...[
                  const Divider(color: AquaTheme.border, height: 18),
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
                Icon(Icons.verified_rounded, color: AquaTheme.ok, size: 16),
                SizedBox(width: 6),
                Text(
                  'You are on the latest version.',
                  style: TextStyle(color: AquaTheme.ok, fontSize: 12, fontWeight: FontWeight.w600),
                ),
              ],
            ),
          ],
          if (_updater.isBusy) ...[
            const SizedBox(height: 12),
            ClipRRect(
              borderRadius: BorderRadius.circular(8),
              child: LinearProgressIndicator(
                value: _updater.state == UpdateDownloadState.verifying
                    ? null
                    : (_updater.totalBytes > 0 ? _updater.progress : null),
                minHeight: 7,
                backgroundColor: AquaTheme.surfaceElevated,
                valueColor: const AlwaysStoppedAnimation<Color>(AquaTheme.water),
              ),
            ),
            const SizedBox(height: 6),
            Text(
              _updater.state == UpdateDownloadState.verifying
                  ? 'Verifying package…'
                  : '${(_updater.progress * 100).toStringAsFixed(0)}%',
              style: const TextStyle(fontFamily: 'monospace', fontSize: 11.5, color: AquaTheme.aquaBright),
            ),
          ],
          if (_updater.errorMessage != null && !_updater.isBusy) ...[
            const SizedBox(height: 8),
            Text(_updater.errorMessage!, style: const TextStyle(color: AquaTheme.danger, fontSize: 11.5)),
          ],
        ],
      ),
      actions: [
        TextButton(
          onPressed: _updater.isBusy ? null : () => Navigator.pop(context),
          child: const Text('Close'),
        ),
        if (updateAvailable && _info != null)
          ElevatedButton.icon(
            style: ElevatedButton.styleFrom(
              backgroundColor: AquaTheme.water,
              foregroundColor: AquaTheme.canvasDeep,
            ),
            icon: const Icon(Icons.download_rounded, size: 17),
            label: Text(
              _updater.isBusy ? 'Downloading…' : 'Download',
              style: const TextStyle(fontWeight: FontWeight.w800),
            ),
            onPressed: _updater.isBusy ? null : () => _updater.downloadAndInstall(_info!),
          )
        else
          ElevatedButton.icon(
            style: ElevatedButton.styleFrom(
              backgroundColor: AquaTheme.water,
              foregroundColor: AquaTheme.canvasDeep,
            ),
            icon: _checking
                ? const SizedBox(
                    width: 14,
                    height: 14,
                    child: CircularProgressIndicator(strokeWidth: 2, color: AquaTheme.canvasDeep),
                  )
                : const Icon(Icons.refresh_rounded, size: 17),
            label: Text(
              _checking ? 'Checking…' : 'Check updates',
              style: const TextStyle(fontWeight: FontWeight.w800),
            ),
            onPressed: _checking ? null : _check,
          ),
      ],
    );
  }

  Widget _row(String k, String v) {
    return Row(
      children: [
        Text(k, style: const TextStyle(fontSize: 12.5, color: AquaTheme.textSecondary)),
        const Spacer(),
        Text(
          v,
          style: const TextStyle(
            fontFamily: 'monospace',
            fontSize: 12.5,
            fontWeight: FontWeight.w700,
            color: AquaTheme.textPrimary,
          ),
        ),
      ],
    );
  }
}
