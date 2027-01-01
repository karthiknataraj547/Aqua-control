import 'package:flutter/material.dart';
import '../core/models/models.dart';
import '../core/services/app_update_service.dart';
import '../core/theme/aqua_theme.dart';

Future<void> showAppUpdateDialogIfNeeded(
  BuildContext context,
  AppVersionInfo info,
) async {
  if (!info.updateAvailable || !context.mounted) return;

  await showDialog<void>(
    context: context,
    barrierDismissible: !info.mandatoryUpdate,
    builder: (ctx) => _AppUpdateDialog(info: info),
  );
}

class _AppUpdateDialog extends StatefulWidget {
  final AppVersionInfo info;

  const _AppUpdateDialog({required this.info});

  @override
  State<_AppUpdateDialog> createState() => _AppUpdateDialogState();
}

class _AppUpdateDialogState extends State<_AppUpdateDialog> {
  final AppUpdateService _updater = AppUpdateService();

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

  @override
  Widget build(BuildContext context) {
    final info = widget.info;
    return PopScope(
      canPop: !info.mandatoryUpdate && !_updater.isBusy,
      child: AlertDialog(
        backgroundColor: AquaTheme.surfaceSolid,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(24),
          side: const BorderSide(color: AquaTheme.borderWater),
        ),
        title: Row(
          children: [
            const Icon(Icons.system_update_rounded, color: AquaTheme.water),
            const SizedBox(width: 10),
            Expanded(
              child: Text(
                info.mandatoryUpdate ? 'Required Update' : 'Update Available',
                style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800),
              ),
            ),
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
                  _row('Installed', 'v${info.currentVersion}'),
                  const SizedBox(height: 6),
                  _row('Available', 'v${info.latestVersion} (${info.buildNumber})'),
                ],
              ),
            ),
            if (_updater.isBusy) ...[
              const SizedBox(height: 14),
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
                style: const TextStyle(
                  fontFamily: 'monospace',
                  fontSize: 11.5,
                  color: AquaTheme.aquaBright,
                ),
              ),
            ],
            if (_updater.errorMessage != null && !_updater.isBusy) ...[
              const SizedBox(height: 10),
              Text(
                _updater.errorMessage!,
                style: const TextStyle(fontSize: 11.5, color: AquaTheme.danger),
              ),
            ] else if (_updater.statusMessage != null && !_updater.isBusy) ...[
              const SizedBox(height: 10),
              Text(
                _updater.statusMessage!,
                style: TextStyle(
                  fontSize: 11.5,
                  color: _updater.state == UpdateDownloadState.permissionRequired
                      ? AquaTheme.warn
                      : AquaTheme.ok,
                ),
              ),
            ],
          ],
        ),
        actions: [
          if (_updater.isBusy && _updater.state == UpdateDownloadState.downloading)
            TextButton(
              onPressed: _updater.cancelDownload,
              child: const Text('Cancel'),
            )
          else if (!info.mandatoryUpdate)
            TextButton(
              onPressed: () => Navigator.pop(context),
              child: const Text('Later'),
            ),
          if (_updater.downloadedApkPath != null &&
              (_updater.state == UpdateDownloadState.readyToInstall ||
                  _updater.state == UpdateDownloadState.permissionRequired))
            ElevatedButton.icon(
              style: ElevatedButton.styleFrom(
                backgroundColor: AquaTheme.ok,
                foregroundColor: AquaTheme.canvasDeep,
                shape: const StadiumBorder(),
              ),
              icon: const Icon(Icons.install_mobile_rounded, size: 18),
              label: const Text('Install Update', style: TextStyle(fontWeight: FontWeight.w800)),
              onPressed: _updater.installDownloadedApk,
            )
          else
            ElevatedButton.icon(
              style: ElevatedButton.styleFrom(
                backgroundColor: AquaTheme.water,
                foregroundColor: AquaTheme.canvasDeep,
                shape: const StadiumBorder(),
              ),
              icon: const Icon(Icons.download_rounded, size: 18),
              label: Text(
                _updater.isBusy ? 'Downloading…' : 'Download & Install',
                style: const TextStyle(fontWeight: FontWeight.w800),
              ),
              onPressed: _updater.isBusy ? null : () => _updater.downloadAndInstall(info),
            ),
        ],
      ),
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
