import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'package:url_launcher/url_launcher.dart';
import '../core/config/app_config.dart';
import '../core/models/models.dart';
import '../core/state/aqua_controller.dart';
import '../core/theme/aqua_theme.dart';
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
  AppVersionInfo? _versionInfo;

  @override
  void initState() {
    super.initState();
    _checkUpdate();
  }

  Future<void> _checkUpdate() async {
    try {
      final info = await widget.controller.api.checkAppVersion(
        platform: defaultTargetPlatform == TargetPlatform.iOS ? 'ios' : 'android',
      );
      if (mounted) setState(() => _versionInfo = info);
    } catch (_) {}
  }

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(18),
      children: [
        const Text('Settings', style: TextStyle(fontSize: 22, fontWeight: FontWeight.w800)),
        const SizedBox(height: 16),

        // 1. Profile Management
        _sectionCard(
          'PROFILE',
          Column(
            children: [
              const ListTile(
                contentPadding: EdgeInsets.zero,
                leading: CircleAvatar(
                  backgroundColor: AquaTheme.surfaceElevated,
                  child: Icon(Icons.person_outline, color: AquaTheme.amber),
                ),
                title: Text('Account Profile'),
                subtitle: Text('Google OAuth · Mobile OTP verified', style: TextStyle(fontSize: 12)),
              ),
              const Divider(color: AquaTheme.border),
              Row(
                children: [
                  Expanded(
                    child: OutlinedButton(
                      onPressed: () async {
                        await widget.controller.api.clearToken();
                        await widget.controller.initialize();
                      },
                      child: const Text('Logout'),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: OutlinedButton(
                      style: OutlinedButton.styleFrom(
                        foregroundColor: AquaTheme.danger,
                        side: BorderSide(color: AquaTheme.danger.withValues(alpha: 0.5)),
                      ),
                      onPressed: _confirmDeleteAccount,
                      child: const Text('Delete Account'),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),

        // 2. Automation Settings (exact amber steppers + threshold validation)
        _sectionCard(
          'AUTOMATION CONTROL',
          Column(
            children: [
              SwitchListTile.adaptive(
                contentPadding: EdgeInsets.zero,
                activeThumbColor: AquaTheme.amber,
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
                    backgroundColor: AquaTheme.amber,
                    foregroundColor: AquaTheme.canvasDeep,
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                  ),
                  onPressed: () async {
                    final tankId = widget.controller.activeDevice?.tankId;
                    if (tankId == null || tankId.isEmpty) return;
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
                child: ElevatedButton(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AquaTheme.surfaceElevated,
                    foregroundColor: AquaTheme.amberBright,
                    side: const BorderSide(color: AquaTheme.borderAmber),
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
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
                  child: const Text('Submit Support Ticket'),
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),

        // 4. App Update Engine
        _sectionCard(
          'APP UPDATE ENGINE',
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'Installed: v${AppConfig.appVersion}  ·  Latest: v${_versionInfo?.latestVersion ?? AppConfig.appVersion}',
                style: const TextStyle(fontFamily: 'monospace', fontSize: 12),
              ),
              if (_versionInfo?.updateAvailable == true) ...[
                const SizedBox(height: 8),
                Text(
                  _versionInfo!.changelog,
                  style: const TextStyle(fontSize: 12, color: AquaTheme.textSecondary),
                ),
                const SizedBox(height: 10),
                ElevatedButton(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AquaTheme.amber,
                    foregroundColor: AquaTheme.canvasDeep,
                  ),
                  onPressed: () => launchUrl(Uri.parse(_versionInfo!.storeUrl)),
                  child: Text(_versionInfo!.mandatoryUpdate ? 'Update Required' : 'Update App'),
                ),
              ] else
                const Padding(
                  padding: EdgeInsets.only(top: 6),
                  child: Text(
                    'You are running the latest supported version.',
                    style: TextStyle(fontSize: 12, color: AquaTheme.ok),
                  ),
                ),
            ],
          ),
        ),
      ],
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
        backgroundColor: AquaTheme.surface,
        title: const Text('Delete Account?'),
        content: const Text(
          'This permanently anonymizes your profile, revokes all active sessions, and disconnects your devices.',
          style: TextStyle(fontSize: 12, color: AquaTheme.textSecondary),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
          ElevatedButton(
            style: ElevatedButton.styleFrom(backgroundColor: AquaTheme.danger, foregroundColor: Colors.white),
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Delete'),
          ),
        ],
      ),
    );
    if (confirmed == true) {
      await widget.controller.api.deleteAccount();
      await widget.controller.initialize();
    }
  }

  Widget _sectionCard(String heading, Widget child) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AquaTheme.surface,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: AquaTheme.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            heading,
            style: const TextStyle(
              fontSize: 10,
              letterSpacing: 2.0,
              color: AquaTheme.amber,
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
