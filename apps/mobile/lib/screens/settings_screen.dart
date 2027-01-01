import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import '../core/config/app_config.dart';
import '../core/state/aqua_controller.dart';
import '../core/theme/aqua_theme.dart';
import '../widgets/app_update_card.dart';
import '../widgets/arc_stepper_gauge.dart';

/// Reference-matched clean tabbed Settings screen (Image 1 structure):
/// Centered circular avatar + name, followed by clean hairline list rows:
///   1. Personal Information  (Name, Email/Gmail, Change Password old->new, Logout, Delete Account)
///   2. Automated Control     (Auto pump toggle, thresholds, runtime, rest cycle)
///   3. Troubleshooting & Support (Diagnostics + Issue Reporting with attachments)
///   4. Firmware Update       (Current device firmware & node health)
///   5. App Version & Legal   (Strict version/build check + Privacy / Terms / Safety)
class SettingsScreen extends StatefulWidget {
  final AquaController controller;

  const SettingsScreen({super.key, required this.controller});

  @override
  State<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends State<SettingsScreen> {
  @override
  void initState() {
    super.initState();
    if (widget.controller.currentUser == null) {
      widget.controller.refreshProfile();
    }
  }

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: widget.controller,
      builder: (context, _) {
        final user = widget.controller.currentUser;
        final name = (user?['full_name'] ?? 'Account').toString();
        final email = (user?['email'] ?? '').toString();
        final dev = widget.controller.activeDevice;
        final fwNeedsAttention = dev != null && (!dev.mainOnline || !dev.subOnline);

        return ListView(
          padding: const EdgeInsets.fromLTRB(0, 26, 0, 24),
          children: [
            // Centered Circular Avatar + User Name (matching Image 1)
            Center(
              child: Stack(
                children: [
                  Container(
                    width: 84,
                    height: 84,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      color: AquaTheme.waterSoft,
                      border: Border.all(color: AquaTheme.border, width: 1.5),
                    ),
                    child: Center(
                      child: Text(
                        name.isNotEmpty ? name[0].toUpperCase() : 'A',
                        style: const TextStyle(
                          fontSize: 32,
                          fontWeight: FontWeight.w800,
                          color: AquaTheme.water,
                        ),
                      ),
                    ),
                  ),
                  Positioned(
                    right: 0,
                    bottom: 0,
                    child: InkWell(
                      onTap: () => Navigator.push(
                        context,
                        MaterialPageRoute(
                          builder: (_) => _PersonalInfoPage(controller: widget.controller),
                        ),
                      ),
                      child: Container(
                        width: 28,
                        height: 28,
                        decoration: BoxDecoration(
                          shape: BoxShape.circle,
                          color: AquaTheme.surface,
                          border: Border.all(color: AquaTheme.borderStrong),
                        ),
                        child: const Icon(Icons.edit_outlined, size: 14, color: AquaTheme.textPrimary),
                      ),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 12),
            Text(
              name,
              textAlign: TextAlign.center,
              style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w700, color: AquaTheme.textPrimary),
            ),
            if (email.isNotEmpty) ...[
              const SizedBox(height: 2),
              Text(
                email,
                textAlign: TextAlign.center,
                style: const TextStyle(fontSize: 12.5, color: AquaTheme.textSecondary),
              ),
            ],
            const SizedBox(height: 26),

            // Clean hairline-separated list container (Image 1 style)
            Container(
              color: AquaTheme.surface,
              child: Column(
                children: [
                  const Divider(height: 1, color: AquaTheme.border),
                  _navRow(
                    icon: Icons.person_outline_rounded,
                    label: 'Personal Information',
                    onTap: () => Navigator.push(
                      context,
                      MaterialPageRoute(
                        builder: (_) => _PersonalInfoPage(controller: widget.controller),
                      ),
                    ),
                  ),
                  _navRow(
                    icon: Icons.autorenew_rounded,
                    label: 'Automated Control',
                    onTap: () => Navigator.push(
                      context,
                      MaterialPageRoute(
                        builder: (_) => _AutomatedControlPage(controller: widget.controller),
                      ),
                    ),
                  ),
                  _navRow(
                    icon: Icons.help_outline_rounded,
                    label: 'Troubleshooting & Support',
                    onTap: () => Navigator.push(
                      context,
                      MaterialPageRoute(
                        builder: (_) => _SupportPage(controller: widget.controller),
                      ),
                    ),
                  ),
                  _navRow(
                    icon: Icons.system_update_alt_rounded,
                    label: 'Firmware Update',
                    showAlertDot: fwNeedsAttention,
                    onTap: () => Navigator.push(
                      context,
                      MaterialPageRoute(
                        builder: (_) => _FirmwarePage(controller: widget.controller),
                      ),
                    ),
                  ),
                  _navRow(
                    icon: Icons.info_outline_rounded,
                    label: 'App Version & Legal',
                    trailingText: 'v${AppConfig.appVersion}',
                    onTap: () => Navigator.push(
                      context,
                      MaterialPageRoute(
                        builder: (_) => _AppLegalPage(controller: widget.controller),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ],
        );
      },
    );
  }

  Widget _navRow({
    required IconData icon,
    required String label,
    String? trailingText,
    bool showAlertDot = false,
    required VoidCallback onTap,
  }) {
    return Column(
      children: [
        InkWell(
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 16),
            child: Row(
              children: [
                Icon(icon, size: 21, color: AquaTheme.textSecondary),
                const SizedBox(width: 14),
                Text(
                  label,
                  style: const TextStyle(
                    fontSize: 14.5,
                    fontWeight: FontWeight.w500,
                    color: AquaTheme.textPrimary,
                  ),
                ),
                if (showAlertDot) ...[
                  const SizedBox(width: 8),
                  Container(
                    width: 8,
                    height: 8,
                    decoration: const BoxDecoration(shape: BoxShape.circle, color: AquaTheme.danger),
                  ),
                ],
                const Spacer(),
                if (trailingText != null) ...[
                  Text(
                    trailingText,
                    style: const TextStyle(
                      fontFamily: 'monospace',
                      fontSize: 12,
                      color: AquaTheme.textMuted,
                    ),
                  ),
                  const SizedBox(width: 6),
                ],
                const Icon(Icons.chevron_right_rounded, size: 20, color: AquaTheme.textMuted),
              ],
            ),
          ),
        ),
        const Divider(height: 1, indent: 55, color: AquaTheme.border),
      ],
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 1. Personal Information (Profile, Change Password old->new, Logout, Delete)
// ─────────────────────────────────────────────────────────────────────────────
class _PersonalInfoPage extends StatefulWidget {
  final AquaController controller;
  const _PersonalInfoPage({required this.controller});

  @override
  State<_PersonalInfoPage> createState() => _PersonalInfoPageState();
}

class _PersonalInfoPageState extends State<_PersonalInfoPage> {
  final _oldCtrl = TextEditingController();
  final _newCtrl = TextEditingController();
  final _confirmCtrl = TextEditingController();
  bool _busy = false;
  bool _obscure = true;
  String? _error;
  String? _success;

  @override
  void initState() {
    super.initState();
    widget.controller.refreshProfile();
  }

  @override
  void dispose() {
    _oldCtrl.dispose();
    _newCtrl.dispose();
    _confirmCtrl.dispose();
    super.dispose();
  }

  Future<void> _updatePassword() async {
    if (_oldCtrl.text.isEmpty || _newCtrl.text.length < 8) {
      setState(() {
        _error = 'Enter your old password and a new password (min 8 characters).';
        _success = null;
      });
      return;
    }
    if (_newCtrl.text != _confirmCtrl.text) {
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
        oldPassword: _oldCtrl.text,
        newPassword: _newCtrl.text,
      );
      if (mounted) {
        _oldCtrl.clear();
        _newCtrl.clear();
        _confirmCtrl.clear();
        setState(() => _success = 'Password updated successfully.');
      }
    } catch (e) {
      if (mounted) setState(() => _error = e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _confirmDelete() async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: AquaTheme.surface,
        title: const Text('Delete Account?'),
        content: const Text(
          'This permanently deletes your account, sessions, devices, and telemetry from the database. This cannot be undone.',
          style: TextStyle(fontSize: 13, color: AquaTheme.textSecondary, height: 1.4),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
          ElevatedButton(
            style: ElevatedButton.styleFrom(backgroundColor: AquaTheme.danger, foregroundColor: Colors.white),
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Delete Permanently'),
          ),
        ],
      ),
    );
    if (ok != true) return;
    try {
      await widget.controller.api.deleteAccount();
      await widget.controller.clearSession();
      if (mounted) Navigator.of(context).popUntil((r) => r.isFirst);
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(backgroundColor: AquaTheme.danger, content: Text(e.toString().replaceFirst('Exception: ', ''))),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final user = widget.controller.currentUser ?? {};
    final name = (user['full_name'] ?? '—').toString();
    final email = (user['email'] ?? '—').toString();
    final provider = (user['auth_provider'] ?? 'email').toString();
    final hasPassword = user['has_password'] != false;

    return Scaffold(
      appBar: AppBar(title: const Text('Personal Information')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Container(
            padding: const EdgeInsets.all(16),
            decoration: AquaTheme.glassCard(radius: 16),
            child: Column(
              children: [
                _row('Full Name', name),
                const Divider(height: 22),
                _row('Email / Gmail', email),
                const Divider(height: 22),
                _row(
                  'Sign-in Method',
                  provider == 'google' ? 'Google Sign-In' : provider == 'email+google' ? 'Email & Google' : 'Email & Password',
                ),
              ],
            ),
          ),
          const SizedBox(height: 18),
          Container(
            padding: const EdgeInsets.all(16),
            decoration: AquaTheme.glassCard(radius: 16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const Text('Change Password', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700)),
                const SizedBox(height: 12),
                if (!hasPassword)
                  const Text(
                    'This account signs in with Google, so there is no separate password to change.',
                    style: TextStyle(fontSize: 13, color: AquaTheme.textSecondary),
                  )
                else ...[
                  if (_error != null) ...[
                    Text(_error!, style: const TextStyle(color: AquaTheme.danger, fontSize: 12.5)),
                    const SizedBox(height: 10),
                  ],
                  if (_success != null) ...[
                    Text(_success!, style: const TextStyle(color: AquaTheme.ok, fontSize: 12.5, fontWeight: FontWeight.w600)),
                    const SizedBox(height: 10),
                  ],
                  TextField(controller: _oldCtrl, obscureText: _obscure, decoration: const InputDecoration(labelText: 'Old Password')),
                  const SizedBox(height: 10),
                  TextField(controller: _newCtrl, obscureText: _obscure, decoration: const InputDecoration(labelText: 'New Password (min 8 chars)')),
                  const SizedBox(height: 10),
                  TextField(
                    controller: _confirmCtrl,
                    obscureText: _obscure,
                    decoration: InputDecoration(
                      labelText: 'Confirm New Password',
                      suffixIcon: IconButton(
                        icon: Icon(_obscure ? Icons.visibility_outlined : Icons.visibility_off_outlined, size: 19),
                        onPressed: () => setState(() => _obscure = !_obscure),
                      ),
                    ),
                  ),
                  const SizedBox(height: 14),
                  ElevatedButton(
                    onPressed: _busy ? null : _updatePassword,
                    child: Text(_busy ? 'Updating…' : 'Update Password', style: const TextStyle(fontWeight: FontWeight.w700)),
                  ),
                ],
              ],
            ),
          ),
          const SizedBox(height: 18),
          OutlinedButton.icon(
            icon: const Icon(Icons.logout_rounded, size: 18),
            label: const Text('Log Out'),
            onPressed: () async {
              await widget.controller.api.logout();
              await widget.controller.clearSession();
              if (context.mounted) Navigator.of(context).popUntil((r) => r.isFirst);
            },
          ),
          const SizedBox(height: 10),
          OutlinedButton.icon(
            style: OutlinedButton.styleFrom(
              foregroundColor: AquaTheme.danger,
              side: BorderSide(color: AquaTheme.danger.withValues(alpha: 0.45)),
            ),
            icon: const Icon(Icons.delete_outline_rounded, size: 18),
            label: const Text('Delete Account Permanently'),
            onPressed: _confirmDelete,
          ),
        ],
      ),
    );
  }

  Widget _row(String k, String v) {
    return Row(
      children: [
        Text(k, style: const TextStyle(fontSize: 13, color: AquaTheme.textSecondary)),
        const Spacer(),
        Flexible(
          child: Text(
            v,
            textAlign: TextAlign.right,
            style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600, color: AquaTheme.textPrimary),
          ),
        ),
      ],
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 2. Automated Control
// ─────────────────────────────────────────────────────────────────────────────
class _AutomatedControlPage extends StatefulWidget {
  final AquaController controller;
  const _AutomatedControlPage({required this.controller});

  @override
  State<_AutomatedControlPage> createState() => _AutomatedControlPageState();
}

class _AutomatedControlPageState extends State<_AutomatedControlPage> {
  int _startBelow = 25;
  int _stopAt = 90;
  int _maxRuntimeMin = 45;
  int _minRestMin = 15;
  bool _autoEnabled = true;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Automated Control')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Container(
            padding: const EdgeInsets.all(16),
            decoration: AquaTheme.glassCard(radius: 16),
            child: Column(
              children: [
                SwitchListTile.adaptive(
                  contentPadding: EdgeInsets.zero,
                  activeThumbColor: AquaTheme.water,
                  title: const Text('Automatic pump control', style: TextStyle(fontWeight: FontWeight.w600)),
                  subtitle: const Text('Start and stop automatically using local tank thresholds', style: TextStyle(fontSize: 12)),
                  value: _autoEnabled,
                  onChanged: (v) => setState(() => _autoEnabled = v),
                ),
                const Divider(height: 18),
                ExactStepperRow(label: 'Start pump below', unit: '%', value: _startBelow, min: 5, max: _stopAt - 5, onChanged: (v) => setState(() => _startBelow = v)),
                const SizedBox(height: 10),
                ExactStepperRow(label: 'Stop pump at', unit: '%', value: _stopAt, min: _startBelow + 5, max: 100, onChanged: (v) => setState(() => _stopAt = v)),
                const SizedBox(height: 10),
                ExactStepperRow(label: 'Max pump runtime', unit: 'm', value: _maxRuntimeMin, min: 5, max: 180, onChanged: (v) => setState(() => _maxRuntimeMin = v)),
                const SizedBox(height: 10),
                ExactStepperRow(label: 'Min rest cycle', unit: 'm', value: _minRestMin, min: 0, max: 120, onChanged: (v) => setState(() => _minRestMin = v)),
                const SizedBox(height: 16),
                SizedBox(
                  width: double.infinity,
                  child: ElevatedButton(
                    onPressed: () async {
                      final tankId = widget.controller.activeDevice?.tankId;
                      if (tankId == null || tankId.isEmpty) {
                        ScaffoldMessenger.of(context).showSnackBar(
                          const SnackBar(content: Text('Connect a controller first to sync rules.')),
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
                    child: const Text('Save & Sync to Controller', style: TextStyle(fontWeight: FontWeight.w700)),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. Troubleshooting & Support (with Issue Reporting)
// ─────────────────────────────────────────────────────────────────────────────
class _SupportPage extends StatefulWidget {
  final AquaController controller;
  const _SupportPage({required this.controller});

  @override
  State<_SupportPage> createState() => _SupportPageState();
}

class _SupportPageState extends State<_SupportPage> {
  String _category = 'water_level_sensor';
  final _subjectCtrl = TextEditingController();
  final _descCtrl = TextEditingController();
  final List<XFile> _attachments = [];

  @override
  void dispose() {
    _subjectCtrl.dispose();
    _descCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Troubleshooting & Support')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Container(
            padding: const EdgeInsets.all(16),
            decoration: AquaTheme.glassCard(radius: 16),
            child: const Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Quick Troubleshooting', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700)),
                SizedBox(height: 10),
                Text('• Controller offline: Check home Wi-Fi power and confirm the green status LED on the main node.', style: TextStyle(fontSize: 13, color: AquaTheme.textSecondary, height: 1.45)),
                SizedBox(height: 6),
                Text('• Sensor disconnected: Auto pump start stays blocked until the rooftop sensor resumes sending readings.', style: TextStyle(fontSize: 13, color: AquaTheme.textSecondary, height: 1.45)),
                SizedBox(height: 6),
                Text('• Emergency stop latched: Inspect pump/contactor physically before tapping Reset.', style: TextStyle(fontSize: 13, color: AquaTheme.textSecondary, height: 1.45)),
              ],
            ),
          ),
          const SizedBox(height: 16),
          Container(
            padding: const EdgeInsets.all(16),
            decoration: AquaTheme.glassCard(radius: 16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const Text('Report an Issue', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700)),
                const SizedBox(height: 12),
                DropdownButtonFormField<String>(
                  initialValue: _category,
                  dropdownColor: AquaTheme.surface,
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
                  onChanged: (v) => setState(() => _category = v ?? 'other'),
                ),
                const SizedBox(height: 10),
                TextField(controller: _subjectCtrl, decoration: const InputDecoration(labelText: 'Short summary')),
                const SizedBox(height: 10),
                TextField(controller: _descCtrl, maxLines: 4, decoration: const InputDecoration(labelText: 'Describe the problem')),
                const SizedBox(height: 10),
                Row(
                  children: [
                    OutlinedButton.icon(
                      icon: const Icon(Icons.photo_outlined, size: 16),
                      label: Text('Photo (${_attachments.length})'),
                      onPressed: () async {
                        final f = await ImagePicker().pickImage(source: ImageSource.gallery, imageQuality: 85);
                        if (f != null && mounted) setState(() => _attachments.add(f));
                      },
                    ),
                    const SizedBox(width: 8),
                    OutlinedButton.icon(
                      icon: const Icon(Icons.videocam_outlined, size: 16),
                      label: const Text('Video'),
                      onPressed: () async {
                        final f = await ImagePicker().pickVideo(source: ImageSource.gallery, maxDuration: const Duration(seconds: 60));
                        if (f != null && mounted) setState(() => _attachments.add(f));
                      },
                    ),
                  ],
                ),
                const SizedBox(height: 14),
                ElevatedButton(
                  onPressed: () async {
                    final ticketNo = await widget.controller.api.createTicket(
                      deviceId: widget.controller.activeDevice?.deviceId,
                      category: _category,
                      subject: _subjectCtrl.text.trim(),
                      description: _descCtrl.text.trim(),
                    );
                    if (context.mounted) {
                      _subjectCtrl.clear();
                      _descCtrl.clear();
                      setState(() => _attachments.clear());
                      ScaffoldMessenger.of(context).showSnackBar(
                        SnackBar(content: Text('Support ticket created: $ticketNo')),
                      );
                    }
                  },
                  child: const Text('Submit Issue Report', style: TextStyle(fontWeight: FontWeight.w700)),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. Firmware Update & OTA Approval + 8-Stage Progress Screen
// ─────────────────────────────────────────────────────────────────────────────
class _FirmwarePage extends StatefulWidget {
  final AquaController controller;
  const _FirmwarePage({required this.controller});

  @override
  State<_FirmwarePage> createState() => _FirmwarePageState();
}

class _FirmwarePageState extends State<_FirmwarePage> {
  static const _stages = <(String, String)>[
    ('waiting_device', 'Waiting for device'),
    ('preparing', 'Preparing firmware'),
    ('downloading', 'Downloading firmware'),
    ('verifying', 'Verifying firmware'),
    ('installing', 'Installing firmware'),
    ('rebooting', 'Restarting device'),
    ('verifying_connection', 'Verifying device connection'),
    ('successful', 'Update completed'),
  ];

  List<Map<String, dynamic>> _items = [];
  bool _loading = true;
  String? _error;
  bool _submitting = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final list = await widget.controller.api.fetchPendingOta();
      if (mounted) setState(() => _items = list);
    } catch (e) {
      if (mounted) setState(() => _error = e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _decide(String ddId, String decision) async {
    setState(() => _submitting = true);
    try {
      await widget.controller.api.submitOtaDecision(
        deploymentDeviceId: ddId,
        decision: decision,
      );
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              decision == 'approved'
                  ? 'Update approved. Device authorized to download firmware.'
                  : decision == 'rejected'
                      ? 'Update rejected. Device will remain on current firmware.'
                      : 'We will remind you later.',
            ),
          ),
        );
      }
      await _load();
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(backgroundColor: AquaTheme.danger, content: Text(e.toString().replaceFirst('Exception: ', ''))),
        );
      }
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  int _stageIndex(String stage) {
    final idx = _stages.indexWhere((s) => s.$1 == stage);
    return idx;
  }

  String _fmtSize(dynamic bytes) {
    final b = (bytes is num) ? bytes.toDouble() : double.tryParse('$bytes') ?? 0;
    if (b <= 0) return '—';
    if (b >= 1024 * 1024) return '${(b / (1024 * 1024)).toStringAsFixed(1)} MB';
    return '${(b / 1024).round()} KB';
  }

  @override
  Widget build(BuildContext context) {
    final dev = widget.controller.activeDevice;
    return Scaffold(
      appBar: AppBar(
        title: const Text('Firmware Update'),
        actions: [
          IconButton(icon: const Icon(Icons.refresh_rounded), onPressed: _loading ? null : _load),
        ],
      ),
      body: RefreshIndicator(
        color: AquaTheme.water,
        onRefresh: _load,
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            // Current Controller Summary
            Container(
              padding: const EdgeInsets.all(16),
              decoration: AquaTheme.glassCard(radius: 16),
              child: dev == null
                  ? const Text(
                      'No controller registered yet. Connect a device to inspect firmware version and receive OTA approvals.',
                      style: TextStyle(color: AquaTheme.textSecondary, height: 1.45),
                    )
                  : Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(dev.deviceName, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
                        const SizedBox(height: 2),
                        Text(dev.displayLocation, style: const TextStyle(fontSize: 12.5, color: AquaTheme.textSecondary)),
                        const Divider(height: 22),
                        _kv('Current Firmware', 'v${dev.firmwareVersion}'),
                        const SizedBox(height: 6),
                        _kv('Main Node', dev.mainOnline ? 'Online' : 'Offline'),
                        const SizedBox(height: 6),
                        _kv('Sub Node (Sensor)', dev.subOnline ? 'Online' : 'Offline'),
                        const SizedBox(height: 6),
                        _kv('Hardware ID', dev.hardwareId),
                      ],
                    ),
            ),
            const SizedBox(height: 16),

            if (_loading)
              const Padding(
                padding: EdgeInsets.symmetric(vertical: 36),
                child: Center(
                  child: Column(
                    children: [
                      CircularProgressIndicator(strokeWidth: 2.5, color: AquaTheme.water),
                      SizedBox(height: 12),
                      Text('Checking firmware status…', style: TextStyle(fontSize: 13, color: AquaTheme.textSecondary)),
                    ],
                  ),
                ),
              )
            else if (_error != null)
              Container(
                padding: const EdgeInsets.all(16),
                decoration: AquaTheme.glassCard(radius: 16, borderColor: AquaTheme.danger.withValues(alpha: 0.4)),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Row(
                      children: [
                        Icon(Icons.error_outline_rounded, color: AquaTheme.danger, size: 20),
                        SizedBox(width: 8),
                        Text('Unable to load firmware updates', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 14, color: AquaTheme.danger)),
                      ],
                    ),
                    const SizedBox(height: 6),
                    Text(_error!, style: const TextStyle(color: AquaTheme.textSecondary, fontSize: 12.5, height: 1.4)),
                    const SizedBox(height: 12),
                    OutlinedButton.icon(
                      onPressed: _load,
                      icon: const Icon(Icons.refresh_rounded, size: 16),
                      label: const Text('Retry'),
                    ),
                  ],
                ),
              )
            else if (_items.isEmpty)
              Container(
                padding: const EdgeInsets.all(18),
                decoration: AquaTheme.glassCard(radius: 16),
                child: const Column(
                  children: [
                    Icon(Icons.verified_outlined, color: AquaTheme.ok, size: 32),
                    SizedBox(height: 8),
                    Text('No pending firmware requests', style: TextStyle(fontWeight: FontWeight.w700)),
                    SizedBox(height: 4),
                    Text(
                      'Firmware updates never install without your explicit approval here.',
                      textAlign: TextAlign.center,
                      style: TextStyle(fontSize: 12.5, color: AquaTheme.textSecondary),
                    ),
                  ],
                ),
              )
            else
              ..._items.map((it) => _buildOtaCard(it)),
          ],
        ),
      ),
    );
  }

  Widget _buildOtaCard(Map<String, dynamic> it) {
    final approval = (it['approval_status'] ?? 'pending').toString();
    final status = (it['ota_status'] ?? 'awaiting_approval').toString();
    final isPending = (approval == 'pending' || approval == 'remind_later') && status == 'awaiting_approval';
    final nodeLabel = it['node_type'] == 'sub' ? 'Subnode' : 'Main Node';
    final pct = (it['progress_pct'] as num?)?.toInt() ?? 0;
    final activeStageIdx = _stageIndex(status);

    return Container(
      margin: const EdgeInsets.only(bottom: 14),
      padding: const EdgeInsets.all(16),
      decoration: AquaTheme.glassCard(
        radius: 16,
        borderColor: isPending ? AquaTheme.water : AquaTheme.border,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      '${it['release_name'] ?? 'Firmware Update'} · v${it['target_version']}',
                      style: const TextStyle(fontSize: 15.5, fontWeight: FontWeight.w700),
                    ),
                    Text(
                      '${it['device_name']} (${it['hardware_id']}) · $nodeLabel',
                      style: const TextStyle(fontSize: 12, color: AquaTheme.textSecondary),
                    ),
                  ],
                ),
              ),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
                decoration: BoxDecoration(
                  color: status == 'successful'
                      ? AquaTheme.okSoft
                      : status == 'failed' || approval == 'rejected'
                          ? AquaTheme.dangerSoft
                          : AquaTheme.waterSoft,
                  borderRadius: BorderRadius.circular(99),
                ),
                child: Text(
                  status.replaceAll('_', ' ').toUpperCase(),
                  style: TextStyle(
                    fontSize: 9.5,
                    fontWeight: FontWeight.w700,
                    color: status == 'successful'
                        ? AquaTheme.ok
                        : status == 'failed' || approval == 'rejected'
                            ? AquaTheme.danger
                            : AquaTheme.water,
                  ),
                ),
              ),
            ],
          ),
          const Divider(height: 20),
          _kv('Current → New', 'v${it['current_version']} → v${it['target_version']}'),
          const SizedBox(height: 5),
          _kv('File Size', _fmtSize(it['file_size_bytes'])),
          const SizedBox(height: 5),
          _kv('Expected Downtime', '~${it['expected_downtime_sec'] ?? 90}s'),
          if ((it['approval_deadline_at'] ?? '').toString().isNotEmpty) ...[
            const SizedBox(height: 5),
            _kv('Approval Deadline', it['approval_deadline_at'].toString()),
          ],

          if ((it['release_notes'] ?? '').toString().isNotEmpty) ...[
            const SizedBox(height: 12),
            const Text('Release Notes', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700)),
            const SizedBox(height: 3),
            Text(it['release_notes'].toString(), style: const TextStyle(fontSize: 12.5, color: AquaTheme.textSecondary)),
          ],
          if ((it['bug_fixes'] ?? '').toString().isNotEmpty) ...[
            const SizedBox(height: 8),
            const Text('Bug Fixes', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700)),
            Text(it['bug_fixes'].toString(), style: const TextStyle(fontSize: 12.5, color: AquaTheme.textSecondary)),
          ],
          if ((it['new_features'] ?? '').toString().isNotEmpty) ...[
            const SizedBox(height: 8),
            const Text('New Features', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700)),
            Text(it['new_features'].toString(), style: const TextStyle(fontSize: 12.5, color: AquaTheme.textSecondary)),
          ],
          if ((it['security_notes'] ?? '').toString().isNotEmpty) ...[
            const SizedBox(height: 8),
            const Text('Security Improvements', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700)),
            Text(it['security_notes'].toString(), style: const TextStyle(fontSize: 12.5, color: AquaTheme.textSecondary)),
          ],

          // Approval Actions (Strictly Required Before Device Downloads)
          if (isPending) ...[
            const SizedBox(height: 14),
            ElevatedButton(
              onPressed: _submitting ? null : () => _decide(it['id'].toString(), 'approved'),
              child: const Text('Approve & Update', style: TextStyle(fontWeight: FontWeight.w700)),
            ),
            const SizedBox(height: 8),
            Row(
              children: [
                Expanded(
                  child: OutlinedButton(
                    style: OutlinedButton.styleFrom(
                      foregroundColor: AquaTheme.danger,
                      side: BorderSide(color: AquaTheme.danger.withValues(alpha: 0.45)),
                    ),
                    onPressed: _submitting ? null : () => _decide(it['id'].toString(), 'rejected'),
                    child: const Text('Reject Update'),
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: OutlinedButton(
                    onPressed: _submitting ? null : () => _decide(it['id'].toString(), 'remind_later'),
                    child: const Text('Remind Later'),
                  ),
                ),
              ],
            ),
          ],

          // 8-Stage Live OTA Progress Tracker (never 100% until device confirms reboot!)
          if (approval == 'approved' && activeStageIdx >= 0) ...[
            const SizedBox(height: 16),
            LinearProgressIndicator(
              value: (status == 'successful' ? 100 : pct.clamp(0, 99)) / 100.0,
              color: status == 'successful' ? AquaTheme.ok : AquaTheme.water,
              backgroundColor: AquaTheme.canvasMid,
              minHeight: 7,
              borderRadius: BorderRadius.circular(8),
            ),
            const SizedBox(height: 6),
            Text(
              '${status == 'successful' ? 100 : pct.clamp(0, 99)}% · ${_fmtSize(it['downloaded_bytes'])} downloaded',
              style: const TextStyle(fontFamily: 'monospace', fontSize: 11.5, color: AquaTheme.textSecondary),
            ),
            const SizedBox(height: 10),
            ...List.generate(_stages.length, (i) {
              final done = i < activeStageIdx || status == 'successful';
              final active = i == activeStageIdx && status != 'successful';
              return Padding(
                padding: const EdgeInsets.symmetric(vertical: 3),
                child: Row(
                  children: [
                    Icon(
                      done
                          ? Icons.check_circle_rounded
                          : active
                              ? Icons.radio_button_checked_rounded
                              : Icons.radio_button_unchecked_rounded,
                      size: 16,
                      color: done
                          ? AquaTheme.ok
                          : active
                              ? AquaTheme.water
                              : AquaTheme.textMuted,
                    ),
                    const SizedBox(width: 8),
                    Text(
                      _stages[i].$2,
                      style: TextStyle(
                        fontSize: 12.5,
                        fontWeight: active ? FontWeight.w700 : FontWeight.w400,
                        color: done || active ? AquaTheme.textPrimary : AquaTheme.textMuted,
                      ),
                    ),
                  ],
                ),
              );
            }),
          ],
          if ((it['error_message'] ?? '').toString().isNotEmpty) ...[
            const SizedBox(height: 10),
            Text(
              'Error: ${it['error_message']}',
              style: const TextStyle(fontSize: 12, color: AquaTheme.danger),
            ),
          ],
        ],
      ),
    );
  }

  Widget _kv(String k, String v) => Row(
        children: [
          Text(k, style: const TextStyle(fontSize: 12.5, color: AquaTheme.textSecondary)),
          const Spacer(),
          Flexible(
            child: Text(
              v,
              textAlign: TextAlign.right,
              style: const TextStyle(fontFamily: 'monospace', fontSize: 12, fontWeight: FontWeight.w600),
            ),
          ),
        ],
      );
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. App Version & Legal Information
// ─────────────────────────────────────────────────────────────────────────────
class _AppLegalPage extends StatelessWidget {
  final AquaController controller;
  const _AppLegalPage({required this.controller});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('App Version & Legal')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          AppUpdateCard(api: controller.api),
          const SizedBox(height: 16),
          Container(
            decoration: AquaTheme.glassCard(radius: 16),
            child: Column(
              children: [
                _legalTile(
                  context,
                  Icons.privacy_tip_outlined,
                  'Privacy Policy',
                  'Your account data, device locations, and water telemetry are isolated per account. Deleting your account permanently removes your profile, sessions, connected devices, and stored telemetry from the database.',
                ),
                const Divider(height: 1, indent: 52, color: AquaTheme.border),
                _legalTile(
                  context,
                  Icons.description_outlined,
                  'Terms of Use',
                  'AquaControl software coordinates monitoring and pump commands. Users must ensure licensed electrical installation with a properly rated motor contactor and independent dry-run/overflow protection.',
                ),
                const Divider(height: 1, indent: 52, color: AquaTheme.border),
                _legalTile(
                  context,
                  Icons.health_and_safety_outlined,
                  'Pump Safety Notice',
                  'Never rely solely on cloud connectivity for mains pump safety. The Emergency Stop latches locally on the hardware controller and blocks automatic restarts until explicitly cleared.',
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _legalTile(BuildContext context, IconData icon, String title, String content) {
    return ListTile(
      leading: Icon(icon, size: 20, color: AquaTheme.textSecondary),
      title: Text(title, style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w500)),
      trailing: const Icon(Icons.chevron_right_rounded, color: AquaTheme.textMuted),
      onTap: () => showDialog<void>(
        context: context,
        builder: (ctx) => AlertDialog(
          backgroundColor: AquaTheme.surface,
          title: Text(title),
          content: Text(content, style: const TextStyle(fontSize: 13, color: AquaTheme.textSecondary, height: 1.5)),
          actions: [TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Close'))],
        ),
      ),
    );
  }
}
