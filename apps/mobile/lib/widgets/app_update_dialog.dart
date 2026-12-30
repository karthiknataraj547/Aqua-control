import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';
import '../core/models/models.dart';
import '../core/theme/aqua_theme.dart';

Future<void> showAppUpdateDialogIfNeeded(
  BuildContext context,
  AppVersionInfo info,
) async {
  if (!info.updateAvailable || !context.mounted) return;
  final sizeMb = info.sizeBytes > 0
      ? '${(info.sizeBytes / (1024 * 1024)).toStringAsFixed(1)} MB'
      : null;

  await showDialog<void>(
    context: context,
    barrierDismissible: !info.mandatoryUpdate,
    builder: (ctx) => PopScope(
      canPop: !info.mandatoryUpdate,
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
                info.mandatoryUpdate ? 'Required Update Available' : 'Update Available',
                style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800),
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
            if (sizeMb != null)
              Padding(
                padding: const EdgeInsets.only(top: 4),
                child: Text(
                  'Download size: $sizeMb',
                  style: const TextStyle(fontSize: 11, color: AquaTheme.textMuted),
                ),
              ),
            const SizedBox(height: 12),
            Text(
              info.changelog,
              style: const TextStyle(fontSize: 13, color: AquaTheme.textSecondary, height: 1.4),
            ),
            if (info.sha256Checksum != null && info.sha256Checksum!.isNotEmpty) ...[
              const SizedBox(height: 10),
              Text(
                'SHA-256: ${info.sha256Checksum!.substring(0, info.sha256Checksum!.length.clamp(0, 16))}…',
                style: const TextStyle(fontFamily: 'monospace', fontSize: 10, color: AquaTheme.textMuted),
              ),
            ],
          ],
        ),
        actions: [
          if (!info.mandatoryUpdate)
            TextButton(
              onPressed: () => Navigator.pop(ctx),
              child: const Text('Later'),
            ),
          ElevatedButton.icon(
            style: ElevatedButton.styleFrom(
              backgroundColor: AquaTheme.amber,
              foregroundColor: AquaTheme.canvasDeep,
              shape: const StadiumBorder(),
            ),
            icon: const Icon(Icons.download_rounded, size: 18),
            label: const Text('Update Now', style: TextStyle(fontWeight: FontWeight.w700)),
            onPressed: () => launchUrl(Uri.parse(info.storeUrl), mode: LaunchMode.externalApplication),
          ),
        ],
      ),
    ),
  );
}
