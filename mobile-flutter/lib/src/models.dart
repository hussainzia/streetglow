/// Data types mirroring the StreetGlow server's JSON.
library;

double _d(Object? v) => (v as num?)?.toDouble() ?? 0;
int _i(Object? v) => (v as num?)?.toInt() ?? 0;

enum LampMode {
  auto,
  on,
  off;

  static LampMode parse(Object? v) =>
      LampMode.values.firstWhere((m) => m.name == v, orElse: () => LampMode.auto);
}

class Lamp {
  const Lamp({
    required this.id,
    required this.name,
    required this.mode,
    required this.shade,
    required this.sensorLux,
    required this.ldrOhms,
    required this.vNode,
    required this.baseCurrentUa,
    required this.currentMa,
    required this.brightness,
    required this.saturated,
    required this.on,
  });

  final int id;
  final String name;
  final LampMode mode;
  final double shade;
  final double sensorLux;
  final int ldrOhms;
  final double vNode;
  final double baseCurrentUa;
  final double currentMa;
  final double brightness;
  final bool saturated;
  final bool on;

  factory Lamp.fromJson(Map<String, dynamic> j) => Lamp(
        id: _i(j['id']),
        name: (j['name'] ?? '') as String,
        mode: LampMode.parse(j['mode']),
        shade: _d(j['shade']),
        sensorLux: _d(j['sensorLux']),
        ldrOhms: _i(j['ldrOhms']),
        vNode: _d(j['vNode']),
        baseCurrentUa: _d(j['baseCurrentUa']),
        currentMa: _d(j['currentMa']),
        brightness: _d(j['brightness']).clamp(0.0, 1.0).toDouble(),
        saturated: j['saturated'] == true,
        on: j['on'] == true,
      );
}

class StreetEvent {
  const StreetEvent(this.at, this.message);
  final String at;
  final String message;
}

class StreetState {
  const StreetState({
    required this.time,
    required this.clock,
    required this.isDay,
    required this.lux,
    required this.lampsOn,
    required this.speed,
    required this.lamps,
    required this.savedPct,
    required this.alwaysOnKWh,
    required this.events,
  });

  final double time;
  final String clock;
  final bool isDay;
  final double lux;
  final int lampsOn;
  final double speed;
  final List<Lamp> lamps;
  final double savedPct;
  final double alwaysOnKWh;
  final List<StreetEvent> events;

  factory StreetState.fromJson(Map<String, dynamic> j) {
    final energy = (j['energy'] as Map?)?.cast<String, dynamic>() ?? const {};
    return StreetState(
      time: _d(j['time']),
      clock: (j['clock'] ?? '--:--') as String,
      isDay: j['isDay'] == true,
      lux: _d(j['lux']),
      lampsOn: _i(j['lampsOn']),
      speed: _d(j['speed']),
      lamps: ((j['lamps'] as List?) ?? const [])
          .map((e) => Lamp.fromJson((e as Map).cast<String, dynamic>()))
          .toList(),
      savedPct: _d(energy['savedPct']),
      alwaysOnKWh: _d(energy['alwaysOnKWh']),
      events: ((j['events'] as List?) ?? const [])
          .map((e) => (e as Map).cast<String, dynamic>())
          .map((e) => StreetEvent('${e['at']}', '${e['message']}'))
          .toList(),
    );
  }
}

/// "http://host:3000" or "host:3000" -> "ws://host:3000/ws"
String toWebSocketUrl(String serverUrl) {
  var s = serverUrl.trim();
  while (s.endsWith('/')) {
    s = s.substring(0, s.length - 1);
  }
  if (!RegExp(r'^[a-zA-Z]+://').hasMatch(s)) s = 'http://$s';
  return '${s.replaceFirst(RegExp(r'^http', caseSensitive: false), 'ws')}/ws';
}

String formatOhms(int ohms) {
  if (ohms >= 1000000) return '${(ohms / 1000000).toStringAsFixed(2)} MΩ';
  if (ohms >= 1000) return '${(ohms / 1000).toStringAsFixed(1)} kΩ';
  return '$ohms Ω';
}

String formatLux(double lux) =>
    lux >= 1000 ? '${(lux / 1000).toStringAsFixed(1)}k lux' : '${lux.toStringAsFixed(1)} lux';
