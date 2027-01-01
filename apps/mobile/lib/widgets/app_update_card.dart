import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import '../core/config/app_config.dart';
import '../core/models/models.dart';
import '../core/services/api_service.dart';
import '../core/services/app_update_service.dart';
import '../core/theme/aqua_theme.dart';

/// Clean App Update card showing ONLY version/build numbers and a Check Updates button.
/// Download & Install is shown strictly when a newer build is available — never redownloads
/// when up to date, and exposes zero external links.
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
  bool _checkedOnce = false;
  String? _checkError;

  @override
  void initState() {
    super.initState();
    _updater.addListener(_onUpdaterChanged);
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
          _checkedOnce = true;
          _checking = false;
        });
      }
    } catch (_) {
      if (mounted) {
        setState(() {
          _checking = false;
          _checkedOnce = true;
          _checkError = 'Could not check for updates right now.';
        });
      }
    }
  }

  String _formatBytes(int bytes) {
    if (bytes <= 0) return '';
    return '${(bytes / (1024 * 1024)).toStringAsFixed(1)} MB';
  }

  @override
  Widget build(BuildContext context) {
    final info = _info;
    final updateAvailable = info?.updateAvailable == true;

    Color badgeColor = AquaTheme.textSecondary;
    String badgeLabel = 'CHECK';
    if (_checking) {
      badgeColor = AquaTheme.water;
      badgeLabel = 'CHECKING';
    } else if (_checkError != null) {
      badgeColor = AquaTheme.danger;
      badgeLabel = 'ERROR';
    } else if (updateAvailable) {
      badgeColor = AquaTheme.water;
      badgeLabel = 'NEW BUILD';
    } else if (_checkedOnce) {
      badgeColor = AquaTheme.ok;
      badgeLabel = 'UP TO DATE';
    }

    return Container(
      padding: const EdgeInsets.all(18),
      decoration: AquaTheme.glassCard(
        radius: 22,
        borderColor: updateAvailable ? AquaTheme.borderWater : AquaTheme.border,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Expanded(
                child: Text(
                  'APP UPDATE',
                  style: TextStyle(
                    fontSize: 10.5,
                    letterSpacing: 2.0,
                    color: AquaTheme.aquaBright,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 3),
                decoration: BoxDecoration(
                  color: badgeColor.withValues(alpha: 0.14),
                  borderRadius: BorderRadius.circular(999),
                  border: Border.all(color: badgeColor.withValues(alpha: 0.4)),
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

          // Strictly Version & Build Numbers only
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
            decoration: BoxDecoration(
              color: AquaTheme.canvasDeep.withValues(alpha: 0.72),
              borderRadius: BorderRadius.circular(14),
              border: Border.all(color: AquaTheme.border),
            ),
            child: Column(
              children: [
                _metaRow('Installed Version', 'v${AppConfig.appVersion}'),
                const SizedBox(height: 6),
                _metaRow('Installed Build', '${AppConfig.appBuildNumber}'),
                if (_checkedOnce && info != null) ...[
                  const Divider(color: AquaTheme.border, height: 18),
                  _metaRow('Latest Version', 'v${info.latestVersion}'),
                  const SizedBox(height: 6),
                  _metaRow('Latest Build', '${info.buildNumber}'),
                ],
              ],
            ),
          ),

          if (_checkError != null) ...[
            const SizedBox(height: 10),
            Text(
              _checkError!,
              style: const TextStyle(color: AquaTheme.danger, fontSize: 12),
            ),
          ] else if (_checkedOnce && info != null && !updateAvailable) ...[
            const SizedBox(height: 10),
            const Row(
              children: [
                Icon(Icons.verified_rounded, color: AquaTheme.ok, size: 15),
                SizedBox(width: 6),
                Text(
                  'Latest version is already installed.',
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
            Row(
              children: [
                Expanded(
                  child: Text(
                    _updater.state == UpdateDownloadState.verifying
                        ? 'Verifying package…'
                        : '${(_updater.progress * 100).toStringAsFixed(0)}%  ${_formatBytes(_updater.receivedBytes)}',
                    style: const TextStyle(
                      fontFamily: 'monospace',
                      fontSize: 11,
                      color: AquaTheme.aquaBright,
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
            Text(
              _updater.errorMessage!,
              style: const TextStyle(color: AquaTheme.danger, fontSize: 11.5),
            ),
          ] else if (_updater.statusMessage != null && !_updater.isBusy && updateAvailable) ...[
            const SizedBox(height: 10),
            Text(
              _updater.statusMessage!,
              style: TextStyle(
                color: _updater.state == UpdateDownloadState.permissionRequired
                    ? AquaTheme.amber
                    : AquaTheme.ok,
                fontSize: 11.5,
              ),
            ),
          ],

          const SizedBox(height: 12),

          // Download ONLY when a strictly newer build is available
          if (updateAvailable && info != null) ...[
            if (_updater.downloadedApkPath != null &&
                (_updater.state == UpdateDownloadState.readyToInstall ||
                    _updater.state == UpdateDownloadState.permissionRequired))
              SizedBox(
                width: double.infinity,
                child: ElevatedButton.icon(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AquaTheme.ok,
                    foregroundColor: AquaTheme.canvasDeep,
                    shape: const StadiumBorder(),
                  ),
                  icon: const Icon(Icons.install_mobile_rounded, size: 18),
                  label: const Text(
                    'Install Update',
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
                    backgroundColor: AquaTheme.water,
                    foregroundColor: AquaTheme.canvasDeep,
                    shape: const StadiumBorder(),
                  ),
                  icon: const Icon(Icons.download_rounded, size: 18),
                  label: Text(
                    _updater.isBusy
                        ? 'Downloading…'
                        : 'Download v${info.latestVersion} (${info.buildNumber})',
                    style: const TextStyle(fontWeight: FontWeight.w700),
                  ),
                  onPressed: _updater.isBusy
                      ? null
                      : () => _updater.downloadAndInstall(info),
                ),
              ),
            const SizedBox(height: 8),
          ],

          SizedBox(
            width: double.infinity,
            child: OutlinedButton.icon(
              onPressed: (_checking || _updater.isBusy) ? null : _checkForUpdates,
              icon: _checking
                  ? const SizedBox(
                      width: 14,
                      height: 14,
                      child: CircularProgressIndicator(strokeWidth: 2, color: AquaTheme.water),
                    )
                  : const Icon(Icons.refresh_rounded, size: 16),
              label: Text(_checking ? 'Checking…' : 'Check updates'),
            ),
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
            fontSize: 12.5,
            fontWeight: FontWeight.w700,
            color: AquaTheme.textPrimary,
          ),
        ),
      ],
    );
  }
}
