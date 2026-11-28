import 'package:flutter/material.dart';

import 'models.dart';

const glowColor = Color(0xFFFFD24D);

/// Sky colour for a time given in minutes after midnight.
Color skyColor(double minutes) {
  const stops = <(double, Color)>[
    (0.0, Color(0xFF050A1F)),
    (5.3, Color(0xFF141A45)),
    (6.0, Color(0xFF9A3B5B)),
    (7.0, Color(0xFF3AA6E0)),
    (12.0, Color(0xFF1C9FE0)),
    (17.0, Color(0xFF3AA6E0)),
    (18.0, Color(0xFFB4405A)),
    (18.7, Color(0xFF1E1B4B)),
    (24.0, Color(0xFF050A1F)),
  ];
  final h = ((minutes % 1440) + 1440) % 1440 / 60;
  for (var i = 1; i < stops.length; i++) {
    if (stops[i].$1 > h) {
      final (h0, c0) = stops[i - 1];
      final (h1, c1) = stops[i];
      return Color.lerp(c0, c1, (h - h0) / (h1 - h0))!;
    }
  }
  return stops.last.$2;
}

/// One street lamp; the glow and light cone follow the LED current.
class StreetLamp extends StatelessWidget {
  const StreetLamp({super.key, required this.lamp, required this.selected, required this.onTap});

  final Lamp lamp;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final modeColor = switch (lamp.mode) {
      LampMode.on => const Color(0xFFCA8A04),
      LampMode.off => const Color(0xFF7F1D1D),
      LampMode.auto => const Color(0xFF334155),
    };
    return GestureDetector(
      onTap: onTap,
      behavior: HitTestBehavior.opaque,
      child: SizedBox(
        width: 80,
        child: Column(
          children: [
            TweenAnimationBuilder<double>(
              tween: Tween(end: lamp.brightness),
              duration: const Duration(milliseconds: 400),
              builder: (context, b, _) => CustomPaint(
                size: const Size(80, 180),
                painter: _LampPainter(brightness: b, selected: selected),
              ),
            ),
            const SizedBox(height: 6),
            Text(lamp.name,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(fontSize: 10, color: Color(0xFFE2E8F0))),
            const SizedBox(height: 2),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 1),
              decoration: BoxDecoration(color: modeColor, borderRadius: BorderRadius.circular(8)),
              child: Text(lamp.mode.name.toUpperCase(),
                  style: const TextStyle(fontSize: 9, color: Colors.white)),
            ),
          ],
        ),
      ),
    );
  }
}

class _LampPainter extends CustomPainter {
  _LampPainter({required this.brightness, required this.selected});

  final double brightness;
  final bool selected;

  @override
  void paint(Canvas canvas, Size size) {
    const poleX = 30.0;
    const bulb = Offset(57, 30);

    // Light cone on the ground.
    if (brightness > 0.01) {
      final cone = Path()
        ..moveTo(bulb.dx - 6, bulb.dy)
        ..lineTo(bulb.dx + 6, bulb.dy)
        ..lineTo(bulb.dx + 40, size.height)
        ..lineTo(bulb.dx - 40, size.height)
        ..close();
      canvas.drawPath(
        cone,
        Paint()
          ..shader = LinearGradient(
            begin: Alignment.topCenter,
            end: Alignment.bottomCenter,
            colors: [
              glowColor.withAlpha((120 * brightness).round()),
              glowColor.withAlpha(0),
            ],
          ).createShader(Rect.fromLTWH(0, bulb.dy, size.width, size.height - bulb.dy)),
      );
      // Halo around the bulb.
      canvas.drawCircle(
        bulb,
        22,
        Paint()
          ..shader = RadialGradient(colors: [
            glowColor.withAlpha((200 * brightness).round()),
            glowColor.withAlpha(0),
          ]).createShader(Rect.fromCircle(center: bulb, radius: 22)),
      );
    }

    // Pole, arm and head.
    final metal = Paint()..color = selected ? const Color(0xFF60A5FA) : const Color(0xFF9CA3AF);
    canvas.drawRRect(
      RRect.fromRectAndRadius(Rect.fromLTWH(poleX, 18, 6, size.height - 18), const Radius.circular(3)),
      metal,
    );
    canvas.drawRRect(
      RRect.fromRectAndRadius(const Rect.fromLTWH(poleX, 16, 30, 5), const Radius.circular(3)),
      Paint()..color = const Color(0xFF9CA3AF),
    );
    canvas.drawPath(
      Path()
        ..moveTo(44, 19)
        ..lineTo(70, 19)
        ..arcToPoint(const Offset(44, 19), radius: const Radius.circular(13)),
      Paint()..color = const Color(0xFF374151),
    );
    // Bulb.
    canvas.drawOval(
      Rect.fromCenter(center: bulb, width: 16, height: 8),
      Paint()..color = glowColor.withAlpha((40 + 215 * brightness).round()),
    );
  }

  @override
  bool shouldRepaint(_LampPainter old) => old.brightness != brightness || old.selected != selected;
}
