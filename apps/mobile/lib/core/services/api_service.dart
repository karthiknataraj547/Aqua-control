import 'dart:convert';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:http/http.dart' as http;
import '../config/app_config.dart';
import '../models/models.dart';

class ApiService {
  static const _tokenKey = 'aqc_session_token';
  static const _baseUrlKey = 'aqc_api_base_url';
  final _storage = const FlutterSecureStorage();
  String? _token;
  String _baseUrl = AppConfig.apiBaseUrl;

  String get baseUrl => _baseUrl;

  Future<void> loadToken() async {
    _token = await _storage.read(key: _tokenKey);
    final savedUrl = await _storage.read(key: _baseUrlKey);
    if (savedUrl != null && savedUrl.startsWith('http')) {
      _baseUrl = savedUrl.replaceAll(RegExp(r'/$'), '');
    }
  }

  Future<void> setBaseUrl(String url) async {
    final cleaned = url.trim().replaceAll(RegExp(r'/$'), '');
    if (!cleaned.startsWith('http://') && !cleaned.startsWith('https://')) {
      throw Exception('URL must start with https:// or http://');
    }
    _baseUrl = cleaned;
    await _storage.write(key: _baseUrlKey, value: cleaned);
  }

  Future<void> saveToken(String token) async {
    _token = token;
    await _storage.write(key: _tokenKey, value: token);
  }

  Future<void> clearToken() async {
    _token = null;
    await _storage.delete(key: _tokenKey);
  }

  String? get token => _token;

  Map<String, String> get _headers => {
        'Content-Type': 'application/json',
        if (_token != null) 'Authorization': 'Bearer $_token',
      };

  Future<List<TankDeviceModel>> fetchDevices() async {
    final res = await http.get(
      Uri.parse('$_baseUrl/api/devices'),
      headers: _headers,
    );
    if (res.statusCode != 200) throw Exception('Failed to load devices (${res.statusCode})');
    final data = jsonDecode(res.body) as Map<String, dynamic>;
    final list = (data['devices'] as List? ?? []);
    return list.map((e) => TankDeviceModel.fromJson(e as Map<String, dynamic>)).toList();
  }

  Future<void> sendPumpCommand({
    required String deviceId,
    required String commandType,
    Map<String, dynamic>? payload,
  }) async {
    final res = await http.post(
      Uri.parse('$_baseUrl/api/devices/$deviceId/commands'),
      headers: _headers,
      body: jsonEncode({
        'commandType': commandType,
        if (payload != null) 'payload': payload,
      }),
    );
    if (res.statusCode >= 400) {
      final body = jsonDecode(res.body) as Map<String, dynamic>;
      throw Exception(body['error'] ?? 'Command rejected');
    }
  }

  Future<Map<String, dynamic>> decommissionDevice({
    required String deviceId,
    required String confirmHardwareId,
    required bool factoryReset,
  }) async {
    final res = await http.post(
      Uri.parse('$_baseUrl/api/devices/$deviceId/decommission'),
      headers: _headers,
      body: jsonEncode({
        'confirmHardwareId': confirmHardwareId,
        'factoryReset': factoryReset,
      }),
    );
    if (res.statusCode >= 400) {
      final body = jsonDecode(res.body) as Map<String, dynamic>;
      throw Exception(body['error'] ?? 'Failed to remove device');
    }
    return jsonDecode(res.body) as Map<String, dynamic>;
  }

  Future<List<TelemetryPoint>> fetchTelemetry({
    required String tankId,
    required String range,
    DateTime? from,
    DateTime? to,
  }) async {
    final params = <String, String>{
      'tankId': tankId,
      'range': range,
      if (from != null) 'from': from.toUtc().toIso8601String(),
      if (to != null) 'to': to.toUtc().toIso8601String(),
    };
    final uri = Uri.parse('$_baseUrl/api/telemetry').replace(queryParameters: params);
    final res = await http.get(uri, headers: _headers);
    if (res.statusCode != 200) throw Exception('Telemetry unavailable');
    final data = jsonDecode(res.body) as Map<String, dynamic>;
    final pts = (data['points'] as List? ?? []);
    return pts.map((e) => TelemetryPoint.fromJson(e as Map<String, dynamic>)).toList();
  }

  Future<void> saveAutomationRule(Map<String, dynamic> rule) async {
    final res = await http.put(
      Uri.parse('$_baseUrl/api/automation'),
      headers: _headers,
      body: jsonEncode(rule),
    );
    if (res.statusCode >= 400) {
      throw Exception('Invalid automation settings');
    }
  }

  Future<String> createTicket({
    String? deviceId,
    required String category,
    required String subject,
    required String description,
  }) async {
    final res = await http.post(
      Uri.parse('$_baseUrl/api/tickets'),
      headers: _headers,
      body: jsonEncode({
        if (deviceId != null) 'deviceId': deviceId,
        'category': category,
        'subject': subject,
        'description': description,
      }),
    );
    if (res.statusCode >= 400) throw Exception('Failed to submit ticket');
    final data = jsonDecode(res.body) as Map<String, dynamic>;
    return (data['ticket']['ticket_number'] ?? '').toString();
  }

  Future<AppVersionInfo> checkAppVersion({required String platform}) async {
    final uri = Uri.parse(
      '$_baseUrl/api/app-version?platform=$platform&currentVersion=${AppConfig.appVersion}&currentBuild=${AppConfig.appBuildNumber}',
    );
    final res = await http.get(uri, headers: _headers);
    if (res.statusCode != 200) throw Exception('Version check failed');
    final info = AppVersionInfo.fromJson(jsonDecode(res.body) as Map<String, dynamic>);
    // Guard strictly on client too: never allow redownload unless server build is strictly newer
    final isNewer = info.buildNumber > AppConfig.appBuildNumber;
    return AppVersionInfo(
      currentVersion: AppConfig.appVersion,
      latestVersion: info.latestVersion,
      buildNumber: info.buildNumber,
      minSupportedVersion: info.minSupportedVersion,
      updateAvailable: isNewer,
      mandatoryUpdate: isNewer && info.mandatoryUpdate,
      changelog: info.changelog,
      storeUrl: info.storeUrl,
      sha256Checksum: info.sha256Checksum,
      sizeBytes: info.sizeBytes,
    );
  }

  Future<void> requestOtp(String mobileNumber) async {
    final res = await http.post(
      Uri.parse('$_baseUrl/api/auth/otp/request'),
      headers: _headers,
      body: jsonEncode({'mobileNumber': mobileNumber, 'purpose': 'login'}),
    );
    if (res.statusCode >= 400) {
      throw Exception('Failed to send OTP (${res.statusCode})');
    }
  }

  Future<String> verifyOtp({
    required String mobileNumber,
    required String code,
    String? fullName,
  }) async {
    final res = await http.post(
      Uri.parse('$_baseUrl/api/auth/otp/verify'),
      headers: _headers,
      body: jsonEncode({
        'mobileNumber': mobileNumber,
        'code': code,
        if (fullName != null && fullName.isNotEmpty) 'fullName': fullName,
        'purpose': 'login',
      }),
    );
    if (res.statusCode >= 400) {
      throw Exception('Invalid or expired OTP');
    }
    final data = jsonDecode(res.body) as Map<String, dynamic>;
    final token = data['token'].toString();
    await saveToken(token);
    return token;
  }

  Future<String> loginWithEmail({
    required String email,
    required String password,
    bool register = false,
    String? fullName,
  }) async {
    final res = await http.post(
      Uri.parse('$_baseUrl/api/auth/login'),
      headers: _headers,
      body: jsonEncode({
        'mode': register ? 'register' : 'login',
        'email': email,
        'password': password,
        if (register && fullName != null && fullName.isNotEmpty) 'fullName': fullName,
      }),
    );
    if (res.statusCode >= 400) {
      final data = jsonDecode(res.body) as Map<String, dynamic>;
      throw Exception(data['error'] ?? 'Authentication failed');
    }
    final data = jsonDecode(res.body) as Map<String, dynamic>;
    final token = data['token'].toString();
    await saveToken(token);
    return token;
  }

  Future<String> signInWithGoogleIdToken(String idToken) async {
    final res = await http.post(
      Uri.parse('$_baseUrl/api/auth/google'),
      headers: _headers,
      body: jsonEncode({'idToken': idToken}),
    );
    if (res.statusCode >= 400) {
      final body = jsonDecode(res.body) as Map<String, dynamic>;
      throw Exception(body['error'] ?? 'Google authentication failed');
    }
    final data = jsonDecode(res.body) as Map<String, dynamic>;
    final token = data['token'].toString();
    await saveToken(token);
    return token;
  }

  Future<String> ensureDefaultProperty(String name) async {
    final listRes = await http.get(
      Uri.parse('$_baseUrl/api/properties'),
      headers: _headers,
    );
    if (listRes.statusCode == 200) {
      final body = jsonDecode(listRes.body) as Map<String, dynamic>;
      final props = body['properties'] as List? ?? [];
      if (props.isNotEmpty) return props.first['id'].toString();
    }
    final createRes = await http.post(
      Uri.parse('$_baseUrl/api/properties'),
      headers: _headers,
      body: jsonEncode({'name': name}),
    );
    if (createRes.statusCode >= 400) throw Exception('Failed to create property');
    final created = jsonDecode(createRes.body) as Map<String, dynamic>;
    return created['property']['id'].toString();
  }

  Future<Map<String, dynamic>> provisionDevice({
    required String hardwareId,
    required String macAddress,
    required String popCode,
    required String propertyId,
    required String name,
    String? propertyName,
    String? location,
  }) async {
    final res = await http.post(
      Uri.parse('$_baseUrl/api/devices/provision'),
      headers: _headers,
      body: jsonEncode({
        'hardwareId': hardwareId,
        'macAddress': macAddress,
        'popCode': popCode,
        'propertyId': propertyId,
        'name': name,
        if (propertyName != null && propertyName.isNotEmpty) 'propertyName': propertyName,
        if (location != null && location.isNotEmpty) 'location': location,
      }),
    );
    if (res.statusCode >= 400) {
      final data = jsonDecode(res.body) as Map<String, dynamic>;
      throw Exception(data['error'] ?? 'Provisioning denied');
    }
    return jsonDecode(res.body) as Map<String, dynamic>;
  }

  Future<Map<String, dynamic>> checkDeviceStatus(String deviceIdOrHw) async {
    final res = await http.get(
      Uri.parse('$_baseUrl/api/devices/${Uri.encodeComponent(deviceIdOrHw)}/status'),
      headers: _headers,
    );
    if (res.statusCode >= 400) {
      throw Exception('Watchdog status check failed (${res.statusCode})');
    }
    return jsonDecode(res.body) as Map<String, dynamic>;
  }

  Future<void> createTank(Map<String, dynamic> payload) async {
    final res = await http.post(
      Uri.parse('$_baseUrl/api/tanks'),
      headers: _headers,
      body: jsonEncode(payload),
    );
    if (res.statusCode >= 400) {
      throw Exception('Failed to save tank geometry');
    }
  }

  Future<Map<String, dynamic>> fetchProfile() async {
    final res = await http.get(
      Uri.parse('$_baseUrl/api/users/me'),
      headers: _headers,
    );
    if (res.statusCode != 200) {
      throw Exception('Failed to load profile (${res.statusCode})');
    }
    final data = jsonDecode(res.body) as Map<String, dynamic>;
    return (data['user'] as Map<String, dynamic>?) ?? {};
  }

  Future<void> changePassword({
    required String oldPassword,
    required String newPassword,
  }) async {
    final res = await http.post(
      Uri.parse('$_baseUrl/api/auth/change-password'),
      headers: _headers,
      body: jsonEncode({
        'oldPassword': oldPassword,
        'newPassword': newPassword,
      }),
    );
    if (res.statusCode >= 400) {
      String msg = 'Failed to change password';
      try {
        final body = jsonDecode(res.body) as Map<String, dynamic>;
        msg = (body['error'] ?? msg).toString();
      } catch (_) {}
      throw Exception(msg);
    }
  }

  Future<void> logout() async {
    try {
      await http.post(Uri.parse('$_baseUrl/api/auth/logout'), headers: _headers);
    } catch (_) {}
    await clearToken();
  }

  Future<List<Map<String, dynamic>>> fetchPendingOta() async {
    final res = await http.get(
      Uri.parse('$_baseUrl/api/ota/pending'),
      headers: _headers,
    );
    if (res.statusCode == 401) {
      throw Exception('Session expired. Please sign in again.');
    }
    if (res.statusCode != 200) {
      String msg = 'Failed to load firmware updates (${res.statusCode})';
      try {
        final body = jsonDecode(res.body) as Map<String, dynamic>;
        if (body['error'] != null) msg = body['error'].toString();
      } catch (_) {}
      throw Exception(msg);
    }
    final data = jsonDecode(res.body) as Map<String, dynamic>;
    return (data['items'] as List? ?? [])
        .map((e) => Map<String, dynamic>.from(e as Map))
        .toList();
  }

  Future<Map<String, dynamic>> submitOtaDecision({
    required String deploymentDeviceId,
    required String decision, // approved | rejected | remind_later
    String? note,
  }) async {
    final res = await http.post(
      Uri.parse('$_baseUrl/api/ota/approvals/${Uri.encodeComponent(deploymentDeviceId)}'),
      headers: _headers,
      body: jsonEncode({
        'decision': decision,
        if (note != null && note.isNotEmpty) 'note': note,
      }),
    );
    final body = jsonDecode(res.body) as Map<String, dynamic>;
    if (res.statusCode >= 400) {
      throw Exception(body['error'] ?? 'Could not submit firmware decision');
    }
    return body;
  }

  Future<void> deleteAccount() async {
    final res = await http.delete(
      Uri.parse('$_baseUrl/api/users/me'),
      headers: _headers,
    );
    if (res.statusCode >= 400) {
      String msg = 'Failed to delete account (${res.statusCode})';
      try {
        final body = jsonDecode(res.body) as Map<String, dynamic>;
        msg = (body['error'] ?? msg).toString();
      } catch (_) {}
      throw Exception(msg);
    }
    final data = jsonDecode(res.body) as Map<String, dynamic>;
    if (data['deleted'] != true) {
      throw Exception('Server did not confirm account deletion.');
    }
    await clearToken();
  }
}
