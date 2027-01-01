import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import '../core/state/aqua_controller.dart';
import '../core/theme/aqua_theme.dart';
import '../widgets/app_update_card.dart';
import '../widgets/arc_stepper_gauge.dart';

class SettingsScreen extends StatefulWidget {
  final AquaController controller;

  const SettingsScreen({super.key, required this.controller});

  @override
  State<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends State<SettingsScreen> {
  int _startBelow = 25;
  int _stopAt = 90;
  int _maxRuntimeMin = 45;
  int _minRestMin = 15;
  bool _autoEnabled = true;

  String _issueCategory = 'water_level_sensor';
  final _subjectCtrl = TextEditingController();
  final _descCtrl = TextEditingController();
  final List<XFile> _attachments = [];

  @override
  void initState() {
    super.initState();
    if (widget.controller.currentUser == null) {
      widget.controller.refreshProfile();
    }
  }

  @override
  void dispose() {
    _subjectCtrl.dispose();
    _descCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: widget.controller,
      builder: (context, _) {
        final user = widget.controller.currentUser;
        final displayName = (user?['full_name'] ?? 'Account Profile').toString();
        final displayEmail = (user?['email'] ?? 'Tap to view profile details').toString();

        return ListView(
          padding: const EdgeInsets.fromLTRB(18, 16, 18, 28),
          children: [
            const Text(
              'SETTINGS',
              style: TextStyle(
                fontSize: 10.5,
                letterSpacing: 2.4,
                color: AquaTheme.aquaBright,
                fontWeight: FontWeight.w700,
              ),
            ),
            const SizedBox(height: 2),
            const Text(
              'Account & Control',
              style: TextStyle(fontSize: 24, fontWeight: FontWeight.w800, letterSpacing: -0.4),
            ),
            const SizedBox(height: 18),

            // 1. Profile Management (tappable → shows Name, Gmail/Email & Change Password)
            _sectionCard(
              'PROFILE',
              Column(
                children: [
                  InkWell(
                    borderRadius: BorderRadius.circular(14),
                    onTap: _openProfileSheet,
                    child: Padding(
                      padding: const EdgeInsets.symmetric(vertical: 4),
                      child: Row(
                        children: [
                          Container(
                            width: 48,
                            height: 48,
                            decoration: BoxDecoration(
                              shape: BoxShape.circle,
                              gradient: const LinearGradient(
                                begin: Alignment.topLeft,
                                end: Alignment.bottomRight,
                                colors: [AquaTheme.water, AquaTheme.waterDeep],
                              ),
                              boxShadow: [
                                BoxShadow(
                                  color: AquaTheme.water.withValues(alpha: 0.3),
                                  blurRadius: 14,
                                  offset: const Offset(0, 4),
                                ),
                              ],
                            ),
                            child: Center(
                              child: Text(
                                displayName.isNotEmpty ? displayName[0].toUpperCase() : 'A',
                                style: const TextStyle(
                                  fontSize: 19,
                                  fontWeight: FontWeight.w800,
                                  color: AquaTheme.canvasDeep,
                                ),
                              ),
                            ),
                          ),
                          const SizedBox(width: 14),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  displayName,
                                  style: const TextStyle(fontSize: 15.5, fontWeight: FontWeight.w700),
                                ),
                                const SizedBox(height: 2),
                                Text(
                                  displayEmail,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(fontSize: 12.5, color: AquaTheme.textSecondary),
                                ),
                              ],
                            ),
                          ),
                          const Icon(Icons.chevron_right_rounded, color: AquaTheme.aquaBright),
                        ],
                      ),
                    ),
                  ),
                  const Divider(color: AquaTheme.border, height: 22),
                  Row(
                    children: [
                      Expanded(
                        child: OutlinedButton.icon(
                          icon: const Icon(Icons.logout_rounded, size: 16),
                          label: const Text('Logout'),
                          onPressed: () async {
                            await widget.controller.api.logout();
                            await widget.controller.clearSession();
                          },
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: OutlinedButton.icon(
                          style: OutlinedButton.styleFrom(
                            foregroundColor: AquaTheme.danger,
                            side: BorderSide(color: AquaTheme.danger.withValues(alpha: 0.5)),
                          ),
                          icon: const Icon(Icons.delete_outline_rounded, size: 16),
                          label: const Text('Delete Account'),
                          onPressed: _confirmDeleteAccount,
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
            const SizedBox(height: 14),

            // 2. Automation Settings
            _sectionCard(
              'AUTOMATION CONTROL',
              Column(
                children: [
                  SwitchListTile.adaptive(
                    contentPadding: EdgeInsets.zero,
                    activeThumbColor: AquaTheme.water,
                    title: const Text('Automatic pump control'),
                    value: _autoEnabled,
                    onChanged: (v) => setState(() => _autoEnabled = v),
                  ),
                  const SizedBox(height: 8),
                  ExactStepperRow(
                    label: 'Start pump below',
                    unit: '%',
                    value: _startBelow,
                    min: 5,
                    max: _stopAt - 5,
                    onChanged: (v) => setState(() => _startBelow = v),
                  ),
                  const SizedBox(height: 8),
                  ExactStepperRow(
                    label: 'Stop pump at',
                    unit: '%',
                    value: _stopAt,
                    min: _startBelow + 5,
                    max: 100,
                    onChanged: (v) => setState(() => _stopAt = v),
                  ),
                  const SizedBox(height: 8),
                  ExactStepperRow(
                    label: 'Max pump runtime',
                    unit: 'm',
                    value: _maxRuntimeMin,
                    min: 5,
                    max: 180,
                    onChanged: (v) => setState(() => _maxRuntimeMin = v),
                  ),
                  const SizedBox(height: 8),
                  ExactStepperRow(
                    label: 'Min rest cycle',
                    unit: 'm',
                    value: _minRestMin,
                    min: 0,
                    max: 120,
                    onChanged: (v) => setState(() => _minRestMin = v),
                  ),
                  const SizedBox(height: 12),
                  SizedBox(
                    width: double.infinity,
                    child: ElevatedButton(
                      style: ElevatedButton.styleFrom(
                        backgroundColor: AquaTheme.water,
                        foregroundColor: AquaTheme.canvasDeep,
                      ),
                      onPressed: () async {
                        final tankId = widget.controller.activeDevice?.tankId;
                        if (tankId == null || tankId.isEmpty) {
                          ScaffoldMessenger.of(context).showSnackBar(
                            const SnackBar(content: Text('Connect a device first to sync automation.')),
                          );
                          return;
                        }
                        await widget.controller.api.saveAutomationRule({
                          'tankId': tankId,
                          'enabled': _autoEnabled,
                          'startBelowPct': _startBelow,
                          'stopAtPct': _stopAt,
                          'maxPumpRuntimeMin': _maxRuntimeMin,
                          'minRestTimeMin': _minRestMin,
                        });
                        if (context.mounted) {
                          ScaffoldMessenger.of(context).showSnackBar(
                            const SnackBar(content: Text('Automation synced to controller')),
                          );
                        }
                      },
                      child: const Text('Save & Sync to Controller', style: TextStyle(fontWeight: FontWeight.w800)),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 14),

            // 3. Issue Reporting / Support Tickets
            _sectionCard(
              'SUPPORT & ISSUE REPORTING',
              Column(
                children: [
                  DropdownButtonFormField<String>(
                    initialValue: _issueCategory,
                    dropdownColor: AquaTheme.surfaceElevated,
                    items: const [
                      DropdownMenuItem(value: 'device_offline', child: Text('Device offline')),
                      DropdownMenuItem(value: 'water_level_sensor', child: Text('Water level sensor issue')),
                      DropdownMenuItem(value: 'tds_sensor', child: Text('TDS sensor issue')),
                      DropdownMenuItem(value: 'pump_not_starting', child: Text('Pump not starting')),
                      DropdownMenuItem(value: 'pump_not_stopping', child: Text('Pump not stopping')),
                      DropdownMenuItem(value: 'automation_issue', child: Text('Automation issue')),
                      DropdownMenuItem(value: 'wifi_connectivity', child: Text('Wi-Fi connectivity issue')),
                      DropdownMenuItem(value: 'other', child: Text('Other')),
                    ],
                    onChanged: (v) => setState(() => _issueCategory = v ?? 'other'),
                  ),
                  const SizedBox(height: 10),
                  TextField(
                    controller: _subjectCtrl,
                    decoration: const InputDecoration(labelText: 'Short summary'),
                  ),
                  const SizedBox(height: 10),
                  TextField(
                    controller: _descCtrl,
                    maxLines: 3,
                    decoration: const InputDecoration(labelText: 'Describe the problem'),
                  ),
                  const SizedBox(height: 10),
                  Row(
                    children: [
                      OutlinedButton.icon(
                        onPressed: _pickImage,
                        icon: const Icon(Icons.photo_outlined, size: 16),
                        label: Text('Attach Image (${_attachments.length})'),
                      ),
                      const SizedBox(width: 8),
                      OutlinedButton.icon(
                        onPressed: _pickVideo,
                        icon: const Icon(Icons.videocam_outlined, size: 16),
                        label: const Text('Video'),
                      ),
                    ],
                  ),
                  const SizedBox(height: 12),
                  SizedBox(
                    width: double.infinity,
                    child: OutlinedButton(
                      style: OutlinedButton.styleFrom(
                        foregroundColor: AquaTheme.aquaBright,
                        side: const BorderSide(color: AquaTheme.borderWater),
                      ),
                      onPressed: () async {
                        final ticketNo = await widget.controller.api.createTicket(
                          deviceId: widget.controller.activeDevice?.deviceId,
                          category: _issueCategory,
                          subject: _subjectCtrl.text.trim(),
                          description: _descCtrl.text.trim(),
                        );
                        if (context.mounted) {
                          _subjectCtrl.clear();
                          _descCtrl.clear();
                          setState(() => _attachments.clear());
                          ScaffoldMessenger.of(context).showSnackBar(
                            SnackBar(content: Text('Ticket submitted: $ticketNo')),
                          );
                        }
                      },
                      child: const Text('Submit Support Ticket', style: TextStyle(fontWeight: FontWeight.w700)),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 14),

            // 4. Minimal App Update card (version & build only, no extra links)
            AppUpdateCard(api: widget.controller.api),
          ],
        );
      },
    );
  }

  Future<void> _openProfileSheet() async {
    await widget.controller.refreshProfile();
    if (!mounted) return;
    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: AquaTheme.surfaceSolid,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
        side: BorderSide(color: AquaTheme.borderStrong),
      ),
      builder: (_) => _ProfileDetailsSheet(controller: widget.controller),
    );
  }

  Future<void> _pickImage() async {
    final picker = ImagePicker();
    final file = await picker.pickImage(source: ImageSource.gallery, imageQuality: 85);
    if (file != null && mounted) setState(() => _attachments.add(file));
  }

  Future<void> _pickVideo() async {
    final picker = ImagePicker();
    final file = await picker.pickVideo(source: ImageSource.gallery, maxDuration: const Duration(seconds: 60));
    if (file != null && mounted) setState(() => _attachments.add(file));
  }

  Future<void> _confirmDeleteAccount() async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: AquaTheme.surfaceSolid,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(24),
          side: BorderSide(color: AquaTheme.danger.withValues(alpha: 0.45)),
        ),
        title: const Text('Delete Account?'),
        content: const Text(
          'This permanently deletes your account, sessions, connected devices, and telemetry history from the database. This action cannot be undone.',
          style: TextStyle(fontSize: 12.5, color: AquaTheme.textSecondary, height: 1.4),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
          ElevatedButton(
            style: ElevatedButton.styleFrom(backgroundColor: AquaTheme.danger, foregroundColor: Colors.white),
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Delete Permanently', style: TextStyle(fontWeight: FontWeight.w700)),
          ),
        ],
      ),
    );
    if (confirmed != true) return;
    try {
      await widget.controller.api.deleteAccount();
      await widget.controller.clearSession();
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            backgroundColor: AquaTheme.danger,
            content: Text(e.toString().replaceFirst('Exception: ', '')),
          ),
        );
      }
    }
  }

  Widget _sectionCard(String heading, Widget child) {
    return Container(
      padding: const EdgeInsets.all(18),
      decoration: AquaTheme.glassCard(radius: 22),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            heading,
            style: const TextStyle(
              fontSize: 10.5,
              letterSpacing: 2.0,
              color: AquaTheme.aquaBright,
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: 12),
          child,
        ],
      ),
    );
  }
}

class _ProfileDetailsSheet extends StatefulWidget {
  final AquaController controller;

  const _ProfileDetailsSheet({required this.controller});

  @override
  State<_ProfileDetailsSheet> createState() => _ProfileDetailsSheetState();
}

class _ProfileDetailsSheetState extends State<_ProfileDetailsSheet> {
  final _oldCtrl = TextEditingController();
  final _newCtrl = TextEditingController();
  final _confirmCtrl = TextEditingController();
  bool _busy = false;
  bool _obscure = true;
  String? _error;
  String? _success;

  @override
  void dispose() {
    _oldCtrl.dispose();
    _newCtrl.dispose();
    _confirmCtrl.dispose();
    super.dispose();
  }

  Future<void> _submitPasswordChange() async {
    final oldPw = _oldCtrl.text;
    final newPw = _newCtrl.text;
    final confirmPw = _confirmCtrl.text;
    if (oldPw.isEmpty) {
      setState(() {
        _error = 'Please enter your current password.';
        _success = null;
      });
      return;
    }
    if (newPw.length < 8) {
      setState(() {
        _error = 'New password must be at least 8 characters.';
        _success = null;
      });
      return;
    }
    if (newPw != confirmPw) {
      setState(() {
        _error = 'New passwords do not match.';
        _success = null;
      });
      return;
    }

    setState(() {
      _busy = true;
      _error = null;
      _success = null;
    });
    try {
      await widget.controller.api.changePassword(
        oldPassword: oldPw,
        newPassword: newPw,
      );
      if (mounted) {
        _oldCtrl.clear();
        _newCtrl.clear();
        _confirmCtrl.clear();
        setState(() => _success = 'Password updated successfully.');
      }
    } catch (e) {
      if (mounted) {
        setState(() => _error = e.toString().replaceFirst('Exception: ', ''));
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final user = widget.controller.currentUser ?? {};
    final name = (user['full_name'] ?? '—').toString();
    final email = (user['email'] ?? '—').toString();
    final provider = (user['auth_provider'] ?? 'email').toString();
    final hasPassword = user['has_password'] != false;

    return Padding(
      padding: EdgeInsets.fromLTRB(
        20,
        18,
        20,
        MediaQuery.of(context).viewInsets.bottom + 24,
      ),
      child: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Center(
              child: Container(
                width: 40,
                height: 4,
                decoration: BoxDecoration(
                  color: AquaTheme.borderStrong,
                  borderRadius: BorderRadius.circular(99),
                ),
              ),
            ),
            const SizedBox(height: 18),
            const Text(
              'Profile Details',
              style: TextStyle(fontSize: 20, fontWeight: FontWeight.w800),
            ),
            const SizedBox(height: 14),
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: AquaTheme.canvasDeep,
                borderRadius: BorderRadius.circular(18),
                border: Border.all(color: AquaTheme.border),
              ),
              child: Column(
                children: [
                  _infoRow(Icons.person_outline_rounded, 'Full Name', name),
                  const Divider(color: AquaTheme.border, height: 22),
                  _infoRow(Icons.email_outlined, 'Email / Gmail', email),
                  const Divider(color: AquaTheme.border, height: 22),
                  _infoRow(
                    Icons.verified_user_outlined,
                    'Sign-in Method',
                    provider == 'google'
                        ? 'Google Sign-In'
                        : provider == 'email+google'
                            ? 'Email & Google'
                            : 'Email & Password',
                  ),
                ],
              ),
            ),
            const SizedBox(height: 22),
            const Text(
              'CHANGE PASSWORD',
              style: TextStyle(
                fontSize: 10.5,
                letterSpacing: 2.0,
                color: AquaTheme.aquaBright,
                fontWeight: FontWeight.w700,
              ),
            ),
            const SizedBox(height: 10),
            if (!hasPassword)
              Container(
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: AquaTheme.surfaceElevated,
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: AquaTheme.border),
                ),
                child: const Text(
                  'This account uses Google Sign-In, so there is no separate password to change.',
                  style: TextStyle(fontSize: 12.5, color: AquaTheme.textSecondary, height: 1.4),
                ),
              )
            else ...[
              if (_error != null) ...[
                Container(
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(
                    color: AquaTheme.danger.withValues(alpha: 0.14),
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: AquaTheme.danger.withValues(alpha: 0.45)),
                  ),
                  child: Text(_error!, style: const TextStyle(color: AquaTheme.danger, fontSize: 12)),
                ),
                const SizedBox(height: 10),
              ],
              if (_success != null) ...[
                Container(
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(
                    color: AquaTheme.ok.withValues(alpha: 0.14),
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: AquaTheme.ok.withValues(alpha: 0.45)),
                  ),
                  child: Text(_success!, style: const TextStyle(color: AquaTheme.ok, fontSize: 12)),
                ),
                const SizedBox(height: 10),
              ],
              TextField(
                controller: _oldCtrl,
                obscureText: _obscure,
                decoration: const InputDecoration(
                  labelText: 'Old Password',
                  prefixIcon: Icon(Icons.lock_clock_outlined),
                ),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: _newCtrl,
                obscureText: _obscure,
                decoration: const InputDecoration(
                  labelText: 'New Password (min 8 chars)',
                  prefixIcon: Icon(Icons.lock_reset_rounded),
                ),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: _confirmCtrl,
                obscureText: _obscure,
                decoration: InputDecoration(
                  labelText: 'Confirm New Password',
                  prefixIcon: const Icon(Icons.check_circle_outline_rounded),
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
              const SizedBox(height: 14),
              ElevatedButton(
                style: ElevatedButton.styleFrom(
                  backgroundColor: AquaTheme.water,
                  foregroundColor: AquaTheme.canvasDeep,
                  padding: const EdgeInsets.symmetric(vertical: 14),
                ),
                onPressed: _busy ? null : _submitPasswordChange,
                child: Text(
                  _busy ? 'Updating…' : 'Update Password',
                  style: const TextStyle(fontWeight: FontWeight.w800),
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }

  Widget _infoRow(IconData icon, String label, String value) {
    return Row(
      children: [
        Icon(icon, size: 18, color: AquaTheme.aquaBright),
        const SizedBox(width: 12),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(label, style: const TextStyle(fontSize: 11, color: AquaTheme.textMuted)),
              const SizedBox(height: 2),
              Text(
                value,
                style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600, color: AquaTheme.textPrimary),
              ),
            ],
          ),
        ),
      ],
    );
  }
}
