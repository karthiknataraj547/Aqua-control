import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import '../core/config/app_config.dart';
import '../core/models/models.dart';
import '../core/services/app_update_service.dart';
import '../core/services/api_service.dart';
import '../core/theme/aqua_theme.dart';

/// Complete App Update & APK Download Engine card for the Settings tab.
/// Supports live version checking, real progress download, SHA-256 verification,
/// Android installer launch, permission prompt handling, and browser fallback.
class AppUpdateCard extends StatefulWidget {
  final ApiService api;

  const AppUpdateCard({super.key, required this.api});

  @override
  State<AppUpdateCard> createState() => _AppUpdateCardState();
}

class _AppUpdateCardState extends State<AppUpdateCard> {
  final AppUpdateService _updater = AppUpdateService();
  AppVersionInfo? _info;
  bool _checking = false;
  String? _checkError;

  @override
  void initState() {
    super.initState();
    _updater.addListener(_onUpdaterChanged);
    _checkForUpdates();
  }

  void _onUpdaterChanged() {
    if (mounted) setState(() {});
  }

  @override
  void dispose() {
    _updater.removeListener(_onUpdaterChanged);
    _updater.dispose();
    super.dispose();
  }

  Future<void> _checkForUpdates() async {
    setState(() {
      _checking = true;
      _checkError = null;
    });
    try {
      final platform =
          defaultTargetPlatform == TargetPlatform.iOS ? 'ios' : 'android';
      final info = await widget.api.checkAppVersion(platform: platform);
      if (mounted) {
        setState(() {
          _info = info;
          _checking = false;
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _checking = false;
          _checkError = e.toString().replaceFirst('Exception: ', '');
        });
      }
    }
  }

  String _formatBytes(int bytes) {
    if (bytes <= 0) return '—';
    return '${(bytes / (1024 * 1024)).toStringAsFixed(1)} MB';
  }

  @override
  Widget build(BuildContext context) {
    final info = _info;
    final updateAvailable = info?.updateAvailable == true;
    final mandatory = info?.mandatoryUpdate == true;

    Color badgeColor = AquaTheme.ok;
    String badgeLabel = 'UP TO DATE';
    if (_checking) {
      badgeColor = AquaTheme.textSecondary;
      badgeLabel = 'CHECKING';
    } else if (_checkError != null) {
      badgeColor = AquaTheme.danger;
      badgeLabel = 'OFFLINE';
    } else if (mandatory) {
      badgeColor = AquaTheme.danger;
      badgeLabel = 'REQUIRED';
    } else if (updateAvailable) {
      badgeColor = AquaTheme.amber;
      badgeLabel = 'UPDATE READY';
    }

    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AquaTheme.surface,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(
          color: updateAvailable ? AquaTheme.borderAmber : AquaTheme.border,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Expanded(
                child: Text(
                  'APP UPDATE ENGINE',
                  style: TextStyle(
                    fontSize: 10,
                    letterSpacing: 2.0,
                    color: AquaTheme.amber,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                decoration: BoxDecoration(
                  color: badgeColor.withValues(alpha: 0.14),
                  borderRadius: BorderRadius.circular(999),
                  border: Border.all(color: badgeColor.withValues(alpha: 0.45)),
                ),
                child: Text(
                  badgeLabel,
                  style: TextStyle(
                    fontSize: 9,
                    letterSpacing: 1.0,
                    color: badgeColor,
                    fontWeight: FontWeight.w800,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),

          // Version grid
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: AquaTheme.canvasDeep,
              borderRadius: BorderRadius.circular(14),
              border: Border.all(color: AquaTheme.border),
            ),
            child: Column(
              children: [
                _metaRow('Installed Version', 'v${AppConfig.appVersion}'),
                const SizedBox(height: 6),
                _metaRow(
                  'Latest Release',
                  info != null
                      ? 'v${info.latestVersion} (build ${info.buildNumber})'
                      : (_checking ? 'Checking…' : 'Unavailable'),
                ),
                if (info != null) ...[
                  const SizedBox(height: 6),
                  _metaRow('Min Supported', 'v${info.minSupportedVersion}'),
                  if (info.sizeBytes > 0) ...[
                    const SizedBox(height: 6),
                    _metaRow('Package Size', _formatBytes(info.sizeBytes)),
                  ],
                  if (info.sha256Checksum != null &&
                      info.sha256Checksum!.isNotEmpty) ...[
                    const SizedBox(height: 6),
                    _metaRow(
                      'SHA-256',
                      '${info.sha256Checksum!.substring(0, info.sha256Checksum!.length.clamp(0, 14))}…',
                    ),
                  ],
                ],
              ],
            ),
          ),

          if (info != null && info.changelog.isNotEmpty) ...[
            const SizedBox(height: 10),
            Text(
              info.changelog,
              style: const TextStyle(
                fontSize: 12,
                color: AquaTheme.textSecondary,
                height: 1.4,
              ),
            ),
          ],

          // Check error banner (never pretend we are up to date on failure!)
          if (_checkError != null) ...[
            const SizedBox(height: 10),
            _banner(
              color: AquaTheme.danger,
              icon: Icons.cloud_off_rounded,
              text: 'Unable to check updates: $_checkError',
            ),
          ],

          // Live download progress & status
          if (_updater.isBusy) ...[
            const SizedBox(height: 12),
            ClipRRect(
              borderRadius: BorderRadius.circular(8),
              child: LinearProgressIndicator(
                value: _updater.state == UpdateDownloadState.verifying
                    ? null
                    : (_updater.totalBytes > 0 ? _updater.progress : null),
                minHeight: 8,
                backgroundColor: AquaTheme.surfaceElevated,
                valueColor: const AlwaysStoppedAnimation<Color>(AquaTheme.amber),
              ),
            ),
            const SizedBox(height: 6),
            Row(
              children: [
                Expanded(
                  child: Text(
                    _updater.state == UpdateDownloadState.verifying
                        ? 'Verifying SHA-256 integrity…'
                        : '${(_updater.progress * 100).toStringAsFixed(0)}%  ·  ${_formatBytes(_updater.receivedBytes)} / ${_formatBytes(_updater.totalBytes)}',
                    style: const TextStyle(
                      fontFamily: 'monospace',
                      fontSize: 11,
                      color: AquaTheme.amberBright,
                    ),
                  ),
                ),
                if (_updater.state == UpdateDownloadState.downloading)
                  TextButton(
                    onPressed: _updater.cancelDownload,
                    child: const Text('Cancel', style: TextStyle(fontSize: 12)),
                  ),
              ],
            ),
          ],

          if (_updater.errorMessage != null && !_updater.isBusy) ...[
            const SizedBox(height: 10),
            _banner(
              color: AquaTheme.danger,
              icon: Icons.error_outline_rounded,
              text: _updater.errorMessage!,
            ),
          ] else if (_updater.statusMessage != null && !_updater.isBusy) ...[
            const SizedBox(height: 10),
            _banner(
              color: _updater.state == UpdateDownloadState.permissionRequired
                  ? AquaTheme.amber
                  : AquaTheme.ok,
              icon: _updater.state == UpdateDownloadState.permissionRequired
                  ? Icons.security_rounded
                  : Icons.check_circle_outline_rounded,
              text: _updater.statusMessage!,
            ),
          ],

          const SizedBox(height: 12),

          // Primary download / install action
          if (info != null && info.storeUrl.isNotEmpty) ...[
            if (_updater.downloadedApkPath != null &&
                (_updater.state == UpdateDownloadState.readyToInstall ||
                    _updater.state == UpdateDownloadState.permissionRequired))
              SizedBox(
                width: double.infinity,
                child: ElevatedButton.icon(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AquaTheme.ok,
                    foregroundColor: AquaTheme.canvasDeep,
                    shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(14)),
                  ),
                  icon: const Icon(Icons.install_mobile_rounded, size: 18),
                  label: const Text(
                    'Install Downloaded APK',
                    style: TextStyle(fontWeight: FontWeight.w700),
                  ),
                  onPressed: _updater.installDownloadedApk,
                ),
              )
            else
              SizedBox(
                width: double.infinity,
                child: ElevatedButton.icon(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: updateAvailable
                        ? AquaTheme.amber
                        : AquaTheme.surfaceElevated,
                    foregroundColor: updateAvailable
                        ? AquaTheme.canvasDeep
                        : AquaTheme.amberBright,
                    side: updateAvailable
                        ? null
                        : const BorderSide(color: AquaTheme.borderAmber),
                    shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(14)),
                  ),
                  icon: const Icon(Icons.download_rounded, size: 18),
                  label: Text(
                    _updater.isBusy
                        ? 'Downloading Update…'
                        : mandatory
                            ? 'Download Required Update (v${info.latestVersion})'
                            : updateAvailable
                                ? 'Download & Install v${info.latestVersion}'
                                : 'Download / Reinstall Latest APK',
                    style: const TextStyle(fontWeight: FontWeight.w700),
                  ),
                  onPressed: _updater.isBusy
                      ? null
                      : () => _updater.downloadAndInstall(info),
                ),
              ),
            const SizedBox(height: 8),
          ],

          // Secondary row: Check for Updates + Open in Browser
          Row(
            children: [
              Expanded(
                child: OutlinedButton.icon(
                  onPressed:
                      (_checking || _updater.isBusy) ? null : _checkForUpdates,
                  icon: _checking
                      ? const SizedBox(
                          width: 14,
                          height: 14,
                          child: CircularProgressIndicator(strokeWidth: 2),
                        )
                      : const Icon(Icons.refresh_rounded, size: 16),
                  label: Text(_checking ? 'Checking…' : 'Check for Updates'),
                ),
              ),
              if (info != null && info.storeUrl.isNotEmpty) ...[
                const SizedBox(width: 8),
                OutlinedButton.icon(
                  onPressed: () => _updater.openInBrowser(info.storeUrl),
                  icon: const Icon(Icons.open_in_new_rounded, size: 16),
                  label: const Text('Browser'),
                ),
              ],
            ],
          ),
        ],
      ),
    );
  }

  Widget _metaRow(String label, String value) {
    return Row(
      children: [
        Text(
          label,
          style: const TextStyle(fontSize: 12, color: AquaTheme.textSecondary),
        ),
        const Spacer(),
        Text(
          value,
          style: const TextStyle(
            fontFamily: 'monospace',
            fontSize: 12,
            fontWeight: FontWeight.w600,
          ),
        ),
      ],
    );
  }

  Widget _banner({
    required Color color,
    required IconData icon,
    required String text,
  }) {
    return Container(
      padding: const EdgeInsets.all(10),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: color.withValues(alpha: 0.4)),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, color: color, size: 16),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              text,
              style: TextStyle(color: color, fontSize: 11.5, height: 1.35),
            ),
          ),
        ],
      ),
    );
  }
}
