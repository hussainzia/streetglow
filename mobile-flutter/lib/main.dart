import 'package:flutter/material.dart';

import 'src/models.dart';
import 'src/street_client.dart';
import 'src/street_lamp.dart';

// Override at build time: flutter run --dart-define=SERVER_URL=http://192.168.1.20:3000
const defaultServer = String.fromEnvironment('SERVER_URL', defaultValue: 'http://10.0.2.2:3000');

void main() => runApp(const StreetGlowApp());

class StreetGlowApp extends StatelessWidget {
  const StreetGlowApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'StreetGlow',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        brightness: Brightness.dark,
        colorSchemeSeed: glowColor,
        useMaterial3: true,
      ),
      home: const StreetPage(),
    );
  }
}

class StreetPage extends StatefulWidget {
  const StreetPage({super.key});

  @override
  State<StreetPage> createState() => _StreetPageState();
}

class _StreetPageState extends State<StreetPage> {
  final client = StreetClient();
  final serverField = TextEditingController(text: defaultServer);
  int selectedId = 1;

  @override
  void initState() {
    super.initState();
    client.connect(defaultServer);
  }

  @override
  void dispose() {
    client.dispose();
    serverField.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: client,
      builder: (context, _) {
        final s = client.state;
        return AnimatedContainer(
          duration: const Duration(milliseconds: 600),
          color: s == null ? const Color(0xFF050913) : skyColor(s.time),
          child: Scaffold(
            backgroundColor: Colors.transparent,
            body: SafeArea(
              child: ListView(
                padding: const EdgeInsets.all(16),
                children: [
                  _header(),
                  const SizedBox(height: 12),
                  _serverRow(),
                  if (client.error != null && client.status != ConnectionStatus.live)
                    Padding(
                      padding: const EdgeInsets.only(top: 6),
                      child: Text(client.error!, style: const TextStyle(color: Color(0xFFFCA5A5))),
                    ),
                  const SizedBox(height: 12),
                  if (s == null)
                    const Text('Start the server with `docker compose up`, then connect.',
                        style: TextStyle(color: Color(0xFF94A3B8)))
                  else
                    ..._body(s),
                ],
              ),
            ),
          ),
        );
      },
    );
  }

  Widget _header() {
    final live = client.status == ConnectionStatus.live;
    return Row(
      children: [
        const Text.rich(
          TextSpan(children: [
            TextSpan(text: 'Street'),
            TextSpan(text: 'Glow', style: TextStyle(color: glowColor)),
          ]),
          style: TextStyle(fontSize: 28, fontWeight: FontWeight.bold),
        ),
        const Spacer(),
        Text('● ${client.status.name}',
            style: TextStyle(color: live ? const Color(0xFF4ADE80) : const Color(0xFFF87171))),
      ],
    );
  }

  Widget _serverRow() {
    return Row(
      children: [
        Expanded(
          child: TextField(
            controller: serverField,
            keyboardType: TextInputType.url,
            autocorrect: false,
            decoration: const InputDecoration(
              isDense: true,
              filled: true,
              hintText: 'http://192.168.1.20:3000',
              border: OutlineInputBorder(),
            ),
            onSubmitted: client.connect,
          ),
        ),
        const SizedBox(width: 8),
        FilledButton.tonal(onPressed: () => client.connect(serverField.text), child: const Text('Connect')),
      ],
    );
  }

  List<Widget> _body(StreetState s) {
    if (s.lamps.isEmpty) return [const Text('No lamps on this street.')];
    final lamp = s.lamps.firstWhere((l) => l.id == selectedId, orElse: () => s.lamps.first);
    return [
      GridView.count(
        crossAxisCount: 2,
        shrinkWrap: true,
        physics: const NeverScrollableScrollPhysics(),
        mainAxisSpacing: 8,
        crossAxisSpacing: 8,
        childAspectRatio: 2.4,
        children: [
          _Stat('Street time', s.clock),
          _Stat('Ambient', formatLux(s.lux)),
          _Stat('Lamps on', '${s.lampsOn}/${s.lamps.length}'),
          _Stat('Energy saved', s.alwaysOnKWh > 0 ? '${s.savedPct.toStringAsFixed(1)}%' : '–'),
        ],
      ),
      const SizedBox(height: 12),
      SizedBox(
        height: 236,
        child: ListView(
          scrollDirection: Axis.horizontal,
          children: [
            for (final l in s.lamps)
              StreetLamp(lamp: l, selected: l.id == lamp.id, onTap: () => setState(() => selectedId = l.id)),
          ],
        ),
      ),
      Container(
        height: 30,
        decoration: BoxDecoration(color: const Color(0xFF1F2430), borderRadius: BorderRadius.circular(8)),
      ),
      const SizedBox(height: 12),
      _Panel(
        title: '${lamp.name} · lamp ${lamp.id}',
        children: [
          _Row('Light on sensor', '${lamp.sensorLux.toStringAsFixed(1)} lux'),
          _Row('LDR resistance', formatOhms(lamp.ldrOhms)),
          _Row('Divider node', '${lamp.vNode.toStringAsFixed(3)} V'),
          _Row('Base current', '${lamp.baseCurrentUa.toStringAsFixed(1)} µA'),
          _Row('LED current', '${lamp.currentMa.toStringAsFixed(2)} mA${lamp.saturated ? ' · sat.' : ''}'),
          _Row('Lamp output', '${(lamp.brightness * 100).round()} %'),
          const SizedBox(height: 8),
          SegmentedButton<LampMode>(
            segments: const [
              ButtonSegment(value: LampMode.auto, label: Text('Auto')),
              ButtonSegment(value: LampMode.on, label: Text('ON')),
              ButtonSegment(value: LampMode.off, label: Text('OFF')),
            ],
            selected: {lamp.mode},
            onSelectionChanged: (m) => client.setMode(lamp.id, m.first),
          ),
        ],
      ),
      const SizedBox(height: 12),
      _Panel(
        title: 'Time · ${s.speed.toStringAsFixed(0)} sim-min/s',
        children: [
          Wrap(spacing: 8, runSpacing: 8, children: [
            for (final (label, t) in const [('Dawn', 330.0), ('Noon', 720.0), ('Dusk', 1085.0), ('Midnight', 0.0)])
              OutlinedButton(onPressed: () => client.setClock(time: t), child: Text(label)),
          ]),
          Slider(
            value: s.speed.clamp(0, 120).toDouble(),
            min: 0,
            max: 120,
            divisions: 24,
            label: '${s.speed.round()} min/s',
            onChanged: (v) => client.setClock(speed: v),
          ),
        ],
      ),
      const SizedBox(height: 12),
      _Panel(
        title: 'Switching log',
        children: [
          if (s.events.isEmpty)
            const Text('Waiting for the light to change…', style: TextStyle(color: Color(0xFF94A3B8))),
          for (final e in s.events.take(8))
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 2),
              child: Text.rich(TextSpan(children: [
                TextSpan(text: '${e.at}  ', style: const TextStyle(color: Color(0xFF94A3B8))),
                TextSpan(text: e.message),
              ])),
            ),
        ],
      ),
    ];
  }
}

const _panelColor = Color(0xC70F172A);

class _Stat extends StatelessWidget {
  const _Stat(this.label, this.value);
  final String label;
  final String value;

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.all(10),
        decoration: BoxDecoration(color: _panelColor, borderRadius: BorderRadius.circular(12)),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Text(label, style: const TextStyle(color: Color(0xFF94A3B8), fontSize: 12)),
            Text(value, style: const TextStyle(fontSize: 20, fontWeight: FontWeight.bold)),
          ],
        ),
      );
}

class _Panel extends StatelessWidget {
  const _Panel({required this.title, required this.children});
  final String title;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(color: _panelColor, borderRadius: BorderRadius.circular(14)),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(title, style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 15)),
            const SizedBox(height: 6),
            ...children,
          ],
        ),
      );
}

class _Row extends StatelessWidget {
  const _Row(this.k, this.v);
  final String k;
  final String v;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.symmetric(vertical: 3),
        child: Row(
          children: [
            Text(k, style: const TextStyle(color: Color(0xFFCBD5E1))),
            const Spacer(),
            Text(v, style: const TextStyle(fontFeatures: [FontFeature.tabularFigures()])),
          ],
        ),
      );
}
