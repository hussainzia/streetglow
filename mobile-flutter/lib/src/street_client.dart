import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:flutter/foundation.dart';

import 'models.dart';

enum ConnectionStatus { connecting, live, offline }

/// Keeps a WebSocket open to a StreetGlow server and exposes the latest state.
class StreetClient extends ChangeNotifier {
  StreetState? state;
  ConnectionStatus status = ConnectionStatus.offline;
  String? error;

  WebSocket? _socket;
  Timer? _retry;
  String? _serverUrl;
  bool _disposed = false;

  Future<void> connect(String serverUrl) async {
    _serverUrl = serverUrl;
    _retry?.cancel();
    await _socket?.close();
    _socket = null;
    _open();
  }

  Future<void> _open() async {
    final url = _serverUrl;
    if (url == null || _disposed) return;
    _set(ConnectionStatus.connecting);
    try {
      final socket = await WebSocket.connect(toWebSocketUrl(url)).timeout(const Duration(seconds: 5));
      if (_disposed || url != _serverUrl) {
        await socket.close();
        return;
      }
      _socket = socket;
      error = null;
      _set(ConnectionStatus.live);
      socket.listen(
        _onMessage,
        onDone: () => _scheduleRetry(url),
        onError: (Object e) {
          error = 'Connection lost: $e';
          _scheduleRetry(url);
        },
        cancelOnError: true,
      );
    } catch (e) {
      error = "Can't reach $url";
      _scheduleRetry(url);
    }
  }

  void _onMessage(dynamic raw) {
    try {
      final msg = jsonDecode(raw as String) as Map<String, dynamic>;
      if (msg['type'] == 'state') {
        state = StreetState.fromJson((msg['data'] as Map).cast<String, dynamic>());
        notifyListeners();
      } else if (msg['type'] == 'error') {
        error = '${msg['error']}';
        notifyListeners();
      }
    } catch (_) {
      // ignore malformed frames
    }
  }

  void _scheduleRetry(String url) {
    if (_disposed || url != _serverUrl) return;
    _socket = null;
    _set(ConnectionStatus.offline);
    _retry?.cancel();
    _retry = Timer(const Duration(seconds: 2), _open);
  }

  void setMode(int lampId, LampMode mode) =>
      _send({'type': 'setMode', 'id': lampId, 'mode': mode.name});

  void setClock({double? time, double? speed}) => _send({
        'type': 'setClock',
        if (time != null) 'time': time,
        if (speed != null) 'speed': speed,
      });

  void _send(Map<String, Object> message) => _socket?.add(jsonEncode(message));

  void _set(ConnectionStatus s) {
    status = s;
    if (!_disposed) notifyListeners();
  }

  @override
  void dispose() {
    _disposed = true;
    _retry?.cancel();
    _socket?.close();
    super.dispose();
  }
}
