import 'package:flutter_test/flutter_test.dart';
import 'package:streetglow_flutter/src/models.dart';

void main() {
  test('builds WebSocket URLs from server addresses', () {
    expect(toWebSocketUrl('http://192.168.1.20:3000'), 'ws://192.168.1.20:3000/ws');
    expect(toWebSocketUrl('https://glow.example.com/'), 'wss://glow.example.com/ws');
    expect(toWebSocketUrl('localhost:3000'), 'ws://localhost:3000/ws');
  });

  test('parses server state, tolerating ints where doubles are expected', () {
    final s = StreetState.fromJson({
      'time': 1090,
      'clock': '18:10',
      'isDay': false,
      'lux': 4.3,
      'lampsOn': 1,
      'speed': 12,
      'energy': {'usedKWh': 1.2, 'alwaysOnKWh': 3, 'savedPct': 60},
      'events': [
        {'at': '18:09', 'message': 'Park Row switched ON'}
      ],
      'lamps': [
        {
          'id': 1, 'name': 'Park Row', 'mode': 'on', 'shade': 1, 'sensorLux': 3,
          'ldrOhms': 21200, 'vNode': 0.728, 'baseCurrentUa': 78.4,
          'currentMa': 10.02, 'brightness': 1, 'saturated': true, 'on': true,
        }
      ],
    });
    expect(s.clock, '18:10');
    expect(s.lamps.single.mode, LampMode.on);
    expect(s.lamps.single.brightness, 1.0);
    expect(s.savedPct, 60.0);
    expect(s.events.single.message, contains('switched ON'));
  });

  test('formats ohms and lux', () {
    expect(formatOhms(200), '200 Ω');
    expect(formatOhms(21200), '21.2 kΩ');
    expect(formatOhms(1500000), '1.50 MΩ');
    expect(formatLux(4.3), '4.3 lux');
    expect(formatLux(18500), '18.5k lux');
  });
}
