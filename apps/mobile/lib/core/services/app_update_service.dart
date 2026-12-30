import 'dart:async';
import 'dart:io';
import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:http/http.dart' as http;
import 'package:url_launcher/url_launcher.dart';
import '../models/models.dart';

enum UpdateDownloadState {
  idle,
  downloading,
  verifying,
  permissionRequired,
  readyToInstall,
  openedExternally,
  error,
}

/// Real in-app APK download, SHA-256 verification, and Android installer engine.
/// Uses a minimal native MethodChannel (`com.aquacontrol.app/updater`) so no
/// third-party downloader plugin is required.
class AppUpdateService extends ChangeNotifier {
  static const _channel = MethodChannel('com.aquacontrol.app/updater');

  UpdateDownloadState state = UpdateDownloadState.idle;
  double progress = 0;
  int receivedBytes = 0;
  int totalBytes = 0;
  String? statusMessage;
  String? errorMessage;
  String? downloadedApkPath;
  http.Client? _activeClient;
  bool _cancelled = false;

  bool get isBusy =>
      state == UpdateDownloadState.downloading || state == UpdateDownloadState.verifying;

  void reset() {
    state = UpdateDownloadState.idle;
    progress = 0;
    receivedBytes = 0;
    totalBytes = 0;
    statusMessage = null;
    errorMessage = null;
    notifyListeners();
  }

  void cancelDownload() {
    _cancelled = true;
    _activeClient?.close();
    _activeClient = null;
    state = UpdateDownloadState.idle;
    statusMessage = 'Download cancelled.';
    progress = 0;
    receivedBytes = 0;
    totalBytes = 0;
    notifyListeners();
  }

  Future<void> openInBrowser(String url) async {
    final uri = Uri.tryParse(url.trim());
    if (uri == null || (!uri.isScheme('https') && !uri.isScheme('http'))) {
      errorMessage = 'Invalid download URL: $url';
      state = UpdateDownloadState.error;
      notifyListeners();
      return;
    }
    final ok = await launchUrl(uri, mode: LaunchMode.externalApplication);
    if (!ok) {
      errorMessage = 'Could not open download link in browser.';
      state = UpdateDownloadState.error;
      notifyListeners();
    } else {
      state = UpdateDownloadState.openedExternally;
      statusMessage = 'Opened release download page in browser.';
      notifyListeners();
    }
  }

  Future<void> downloadAndInstall(AppVersionInfo info) async {
    final rawUrl = info.storeUrl.trim();
    final uri = Uri.tryParse(rawUrl);
    if (uri == null || (!uri.isScheme('https') && !uri.isScheme('http'))) {
      state = UpdateDownloadState.error;
      errorMessage = 'Invalid update URL returned by server.';
      notifyListeners();
      return;
    }

    // Web & iOS cannot sideload APKs directly — launch external store/release page
    if (kIsWeb || defaultTargetPlatform != TargetPlatform.android) {
      await openInBrowser(rawUrl);
      return;
    }

    // If URL is clearly not a direct APK download (e.g. Play Store or GitHub HTML page)
    final pathLower = uri.path.toLowerCase();
    final looksLikeReleasePage = pathLower.endsWith('/latest') ||
        uri.host.contains('play.google.com') ||
        uri.host.contains('apps.apple.com');
    if (looksLikeReleasePage) {
      await openInBrowser(rawUrl);
      return;
    }

    _cancelled = false;
    errorMessage = null;
    downloadedApkPath = null;
    receivedBytes = 0;
    totalBytes = info.sizeBytes;
    progress = 0;
    state = UpdateDownloadState.downloading;
    statusMessage = 'Connecting to download server…';
    notifyListeners();

    IOSink? sink;
    File? targetFile;
    try {
      final updatesDir = await _channel.invokeMethod<String>('getUpdatesDir');
      if (updatesDir == null || updatesDir.isEmpty) {
        throw Exception('Could not access app update cache directory.');
      }

      final safeVersion = info.latestVersion.replaceAll(RegExp(r'[^0-9A-Za-z._-]'), '_');
      targetFile = File('$updatesDir/AquaControl-v$safeVersion.apk');
      if (await targetFile.exists()) {
        await targetFile.delete();
      }

      final client = http.Client();
      _activeClient = client;
      final req = http.Request('GET', uri)..followRedirects = true;
      final res = await client.send(req).timeout(const Duration(seconds: 30));

      if (res.statusCode < 200 || res.statusCode >= 300) {
        throw Exception('Server returned HTTP ${res.statusCode} while downloading update.');
      }

      final contentType = (res.headers['content-type'] ?? '').toLowerCase();
      if (contentType.contains('text/html')) {
        // Server returned a web page instead of an APK binary — hand off to browser
        client.close();
        _activeClient = null;
        await openInBrowser(rawUrl);
        return;
      }

      final headerLen = res.contentLength ?? 0;
      if (headerLen > 0) totalBytes = headerLen;
      statusMessage = 'Downloading v${info.latestVersion}…';
      notifyListeners();

      final out = targetFile.openWrite();
      sink = out;
      int lastNotifyMs = 0;
      await for (final chunk in res.stream) {
        if (_cancelled) {
          await out.close();
          sink = null;
          if (await targetFile.exists()) await targetFile.delete();
          return;
        }
        out.add(chunk);
        receivedBytes += chunk.length;
        if (totalBytes > 0) {
          progress = (receivedBytes / totalBytes).clamp(0.0, 1.0);
        }
        final now = DateTime.now().millisecondsSinceEpoch;
        if (now - lastNotifyMs >= 120) {
          lastNotifyMs = now;
          notifyListeners();
        }
      }

      await out.flush();
      await out.close();
      sink = null;
      client.close();
      _activeClient = null;

      if (receivedBytes < 100 * 1024) {
        throw Exception('Downloaded file is unexpectedly small ($receivedBytes bytes).');
      }

      // Verify SHA-256 integrity checksum when provided by backend
      final expectedSha = info.sha256Checksum?.trim().toLowerCase() ?? '';
      if (expectedSha.length == 64) {
        state = UpdateDownloadState.verifying;
        progress = 1.0;
        statusMessage = 'Verifying SHA-256 integrity…';
        notifyListeners();

        final actualSha =
            (await _channel.invokeMethod<String>('sha256File', {'path': targetFile.path}))
                    ?.toLowerCase() ??
                '';
        if (actualSha != expectedSha) {
          if (await targetFile.exists()) await targetFile.delete();
          throw Exception(
            'Security check failed: APK SHA-256 mismatch. Download discarded.',
          );
        }
      }

      downloadedApkPath = targetFile.path;
      state = UpdateDownloadState.readyToInstall;
      statusMessage = 'Update verified and ready to install.';
      notifyListeners();

      await installDownloadedApk();
    } catch (e) {
      if (sink != null) {
        await sink.close().catchError((_) {});
      }
      if (targetFile != null && await targetFile.exists()) {
        await targetFile.delete().catchError((_) => targetFile!);
      }
      _activeClient?.close();
      _activeClient = null;
      if (_cancelled) return;
      state = UpdateDownloadState.error;
      errorMessage = e.toString().replaceFirst('Exception: ', '');
      statusMessage = null;
      notifyListeners();
    }
  }

  Future<void> installDownloadedApk() async {
    final path = downloadedApkPath;
    if (path == null || path.isEmpty) {
      state = UpdateDownloadState.error;
      errorMessage = 'No downloaded APK available.';
      notifyListeners();
      return;
    }

    try {
      final canInstall =
          await _channel.invokeMethod<bool>('canInstallPackages') ?? false;
      if (!canInstall) {
        state = UpdateDownloadState.permissionRequired;
        statusMessage =
            'Allow "Install unknown apps" for AquaControl, then tap Install APK again.';
        errorMessage = null;
        notifyListeners();
        await _channel.invokeMethod<bool>('openInstallPermissionSettings');
        return;
      }

      state = UpdateDownloadState.readyToInstall;
      statusMessage = 'Launching Android installer…';
      errorMessage = null;
      notifyListeners();
      await _channel.invokeMethod<bool>('installApk', {'path': path});
    } catch (e) {
      state = UpdateDownloadState.error;
      errorMessage = e.toString().replaceFirst('Exception: ', '');
      notifyListeners();
    }
  }
}
