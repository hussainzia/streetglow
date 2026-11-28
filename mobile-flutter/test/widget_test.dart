import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:streetglow_flutter/src/models.dart';
import 'package:streetglow_flutter/src/street_lamp.dart';

void main() {
  testWidgets('StreetLamp shows its name and mode and reacts to taps', (tester) async {
    var taps = 0;
    const lamp = Lamp(
      id: 3, name: 'Bridge St', mode: LampMode.off, shade: 0.8, sensorLux: 2,
      ldrOhms: 30000, vNode: 0.73, baseCurrentUa: 80, currentMa: 0,
      brightness: 0, saturated: false, on: false,
    );
    await tester.pumpWidget(MaterialApp(
      home: Scaffold(body: Center(child: StreetLamp(lamp: lamp, selected: true, onTap: () => taps++))),
    ));
    expect(find.text('Bridge St'), findsOneWidget);
    expect(find.text('OFF'), findsOneWidget);
    await tester.tap(find.byType(StreetLamp));
    expect(taps, 1);
  });

  test('sky is dark at midnight and bright at noon', () {
    final midnight = skyColor(0).computeLuminance();
    final noon = skyColor(720).computeLuminance();
    expect(noon, greaterThan(midnight));
  });
}
