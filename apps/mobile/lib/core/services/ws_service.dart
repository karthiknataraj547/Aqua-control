import 'dart:async';
import 'dart:convert';
import 'package:web_socket_channel/web_socket_channel.dart';
import '../config/app_config.dart';

class WsService {
  WebSocketChannel? _channel;
  final _events = StreamController<Map<String, dynamic>>.broadcast();
  Timer? _reconnectTimer;
  bool _disposed = false;

  Stream<Map<String, dynamic>> get stream => _events.stream;

  void connect(String sessionToken) {
    if (_disposed) return;
    _channel?.sink.close();
    final uri = Uri.parse('${AppConfig.wsUrl}?token=${Uri.encodeComponent(sessionToken)}');
    _channel = WebSocketChannel.connect(uri);
    _channel!.stream.listen(
      (raw) {
        try {
          final parsed = jsonDecode(raw.toString()) as Map<String, dynamic>;
          _events.add(parsed);
        } catch (_) {}
      },
      onDone: () => _scheduleReconnect(sessionToken),
      onError: (_) => _scheduleReconnect(sessionToken),
    );
  }

  void _scheduleReconnect(String token) {
    if (_disposed) return;
    _reconnectTimer?.cancel();
    _reconnectTimer = Timer(const Duration(seconds: 5), () => connect(token));
  }

  void dispose() {
    _disposed = true;
    _reconnectTimer?.cancel();
    _channel?.sink.close();
    _events.close();
  }
}
