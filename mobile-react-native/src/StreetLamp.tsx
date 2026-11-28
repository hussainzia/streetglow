import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Lamp } from './types';

interface Props {
  lamp: Lamp;
  selected: boolean;
  onPress: () => void;
}

/** One street lamp: pole, head, glowing bulb and a light cone that scales with LED current. */
export function StreetLamp({ lamp, selected, onPress }: Props) {
  const b = lamp.brightness;
  return (
    <Pressable onPress={onPress} style={styles.wrap} accessibilityRole="button" accessibilityLabel={`${lamp.name}, ${lamp.on ? 'on' : 'off'}`}>
      <View style={[styles.cone, { opacity: b * 0.7 }]} />
      <View style={[styles.halo, { opacity: b * 0.35, transform: [{ scale: 0.5 + b * 0.5 }] }]} />
      <View style={[styles.pole, selected && styles.poleSelected]} />
      <View style={styles.arm} />
      <View style={styles.head} />
      <View style={[styles.bulb, { opacity: 0.15 + 0.85 * b }]} />
      <Text style={styles.name} numberOfLines={1}>{lamp.name}</Text>
      <Text style={[styles.mode, lamp.mode === 'on' && styles.modeOn, lamp.mode === 'off' && styles.modeOff]}>
        {lamp.mode.toUpperCase()}
      </Text>
    </Pressable>
  );
}

const GLOW = '#ffd24d';

const styles = StyleSheet.create({
  wrap: { width: 78, height: 210, alignItems: 'center' },
  pole: { position: 'absolute', left: 30, bottom: 40, width: 6, height: 150, borderRadius: 3, backgroundColor: '#9ca3af' },
  poleSelected: { backgroundColor: '#60a5fa' },
  arm: { position: 'absolute', left: 30, top: 18, width: 30, height: 5, borderRadius: 3, backgroundColor: '#9ca3af' },
  head: { position: 'absolute', left: 44, top: 20, width: 26, height: 12, backgroundColor: '#374151', borderBottomLeftRadius: 13, borderBottomRightRadius: 13 },
  bulb: { position: 'absolute', left: 49, top: 28, width: 16, height: 8, backgroundColor: GLOW, borderBottomLeftRadius: 8, borderBottomRightRadius: 8 },
  halo: { position: 'absolute', left: 39, top: 14, width: 36, height: 36, borderRadius: 18, backgroundColor: GLOW, shadowColor: GLOW, shadowOpacity: 0.9, shadowRadius: 18, shadowOffset: { width: 0, height: 0 } },
  cone: {
    position: 'absolute', left: 57 - 40, top: 34, width: 0, height: 0,
    borderLeftWidth: 40, borderRightWidth: 40, borderBottomWidth: 136,
    borderLeftColor: 'transparent', borderRightColor: 'transparent', borderBottomColor: '#ffd24d2e',
  },
  name: { position: 'absolute', bottom: 18, width: 78, textAlign: 'center', fontSize: 10, color: '#e2e8f0' },
  mode: { position: 'absolute', bottom: 0, fontSize: 9, color: '#e2e8f0', backgroundColor: '#334155', paddingHorizontal: 6, borderRadius: 8, overflow: 'hidden' },
  modeOn: { backgroundColor: '#ca8a04', color: '#111' },
  modeOff: { backgroundColor: '#7f1d1d' },
});
