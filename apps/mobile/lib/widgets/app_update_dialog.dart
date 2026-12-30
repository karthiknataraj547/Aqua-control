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

  String _mb(int bytes) =>
      bytes > 0 ? '${(bytes / (1024 * 1024)).toStringAsFixed(1)} MB' : '—';

  @override
  Widget build(BuildContext context) {
    final info = widget.info;
    return PopScope(
      canPop: !info.mandatoryUpdate && !_updater.isBusy,
      child: AlertDialog(
        backgroundColor: AquaTheme.surface,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(22),
          side: const BorderSide(color: AquaTheme.borderAmber),
        ),
        title: Row(
          children: [
            const Icon(Icons.system_update_rounded, color: AquaTheme.amber),
            const SizedBox(width: 10),
            Expanded(
              child: Text(
                info.mandatoryUpdate
                    ? 'Required Update Available'
                    : 'Update Available',
                style:
                    const TextStyle(fontSize: 17, fontWeight: FontWeight.w800),
              ),
            ),
          ],
        ),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'v${info.currentVersion}  →  v${info.latestVersion} (build ${info.buildNumber})',
              style: const TextStyle(
                fontFamily: 'monospace',
                fontSize: 12,
                color: AquaTheme.amberBright,
                fontWeight: FontWeight.w700,
              ),
            ),
            if (info.sizeBytes > 0)
              Padding(
                padding: const EdgeInsets.only(top: 4),
                child: Text(
                  'Download size: ${_mb(info.sizeBytes)}',
                  style: const TextStyle(
                      fontSize: 11, color: AquaTheme.textMuted),
                ),
              ),
            const SizedBox(height: 12),
            Text(
              info.changelog,
              style: const TextStyle(
                  fontSize: 13, color: AquaTheme.textSecondary, height: 1.4),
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
                  valueColor:
                      const AlwaysStoppedAnimation<Color>(AquaTheme.amber),
                ),
              ),
              const SizedBox(height: 6),
              Text(
                _updater.state == UpdateDownloadState.verifying
                    ? 'Verifying SHA-256 checksum…'
                    : '${(_updater.progress * 100).toStringAsFixed(0)}%  ·  ${_mb(_updater.receivedBytes)} / ${_mb(_updater.totalBytes)}',
                style: const TextStyle(
                    fontFamily: 'monospace',
                    fontSize: 11,
                    color: AquaTheme.amberBright),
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
                      ? AquaTheme.amber
                      : AquaTheme.ok,
                ),
              ),
            ],
          ],
        ),
        actions: [
          if (_updater.isBusy &&
              _updater.state == UpdateDownloadState.downloading)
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
              label: const Text('Install APK',
                  style: TextStyle(fontWeight: FontWeight.w700)),
              onPressed: _updater.installDownloadedApk,
            )
          else
            ElevatedButton.icon(
              style: ElevatedButton.styleFrom(
                backgroundColor: AquaTheme.amber,
                foregroundColor: AquaTheme.canvasDeep,
                shape: const StadiumBorder(),
              ),
              icon: const Icon(Icons.download_rounded, size: 18),
              label: Text(
                _updater.isBusy ? 'Downloading…' : 'Download & Install',
                style: const TextStyle(fontWeight: FontWeight.w700),
              ),
              onPressed: _updater.isBusy
                  ? null
                  : () => _updater.downloadAndInstall(info),
            ),
        ],
      ),
    );
  }
}
