import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { StreetLamp } from './src/StreetLamp';
import { useStreetGlow } from './src/useStreetGlow';
import { formatLux, formatOhms, skyColor } from './src/sky';
import type { LampMode } from './src/types';

// Point this at the machine running the server, e.g. EXPO_PUBLIC_SERVER_URL=http://192.168.1.20:3000
const DEFAULT_SERVER = process.env.EXPO_PUBLIC_SERVER_URL ?? 'http://localhost:3000';

const JUMPS: [string, number][] = [['Dawn', 330], ['Noon', 720], ['Dusk', 1085], ['Midnight', 0]];
const MODES: [string, LampMode][] = [['Auto (LDR)', 'auto'], ['Force ON', 'on'], ['Force OFF', 'off']];

export default function App() {
  const [server, setServer] = useState(DEFAULT_SERVER);
  const [draft, setDraft] = useState(DEFAULT_SERVER);
  const [selectedId, setSelectedId] = useState(1);
  const { state, status, error, send } = useStreetGlow(server);

  const lamp = useMemo(
    () => state?.lamps.find((l) => l.id === selectedId) ?? state?.lamps[0],
    [state, selectedId],
  );
  const bg = state ? skyColor(state.time) : '#050913';

  return (
    <View style={[styles.root, { backgroundColor: bg }]}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Text style={styles.title}>
            Street<Text style={styles.glow}>Glow</Text>
          </Text>
          <Text style={[styles.status, status === 'live' ? styles.live : styles.offline]}>● {status}</Text>
        </View>

        <View style={styles.serverRow}>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            onSubmitEditing={() => setServer(draft)}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            style={styles.input}
            placeholder="http://192.168.1.20:3000"
            placeholderTextColor="#64748b"
          />
          <Pressable style={styles.btn} onPress={() => setServer(draft)}>
            <Text style={styles.btnText}>Connect</Text>
          </Pressable>
        </View>
        {error && status !== 'live' ? <Text style={styles.error}>{error}</Text> : null}

        {state ? (
          <>
            <View style={styles.stats}>
              <Stat label="Street time" value={state.clock} />
              <Stat label="Ambient" value={formatLux(state.lux)} />
              <Stat label="Lamps on" value={`${state.lampsOn}/${state.lamps.length}`} />
              <Stat label="Energy saved" value={state.energy.alwaysOnKWh > 0 ? `${state.energy.savedPct}%` : '–'} />
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.street}>
              {state.lamps.map((l) => (
                <StreetLamp key={l.id} lamp={l} selected={l.id === lamp?.id} onPress={() => setSelectedId(l.id)} />
              ))}
            </ScrollView>
            <View style={styles.road}>
              <View style={styles.roadLine} />
            </View>

            {lamp ? (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>{lamp.name} · lamp {lamp.id}</Text>
                <Row k="Light on sensor" v={`${lamp.sensorLux} lux`} />
                <Row k="LDR resistance" v={formatOhms(lamp.ldrOhms)} />
                <Row k="Divider node" v={`${lamp.vNode.toFixed(3)} V`} />
                <Row k="Base current" v={`${lamp.baseCurrentUa} µA`} />
                <Row k="LED current" v={`${lamp.currentMa} mA${lamp.saturated ? ' · sat.' : ''}`} />
                <Row k="Lamp output" v={`${Math.round(lamp.brightness * 100)} %`} />
                <View style={styles.btnRow}>
                  {MODES.map(([label, mode]) => (
                    <Pressable
                      key={mode}
                      style={[styles.btn, lamp.mode === mode && styles.btnActive]}
                      onPress={() => send({ type: 'setMode', id: lamp.id, mode })}
                    >
                      <Text style={styles.btnText}>{label}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            ) : null}

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Time · {state.speed} sim-min/s</Text>
              <View style={styles.btnRow}>
                {JUMPS.map(([label, time]) => (
                  <Pressable key={label} style={styles.btn} onPress={() => send({ type: 'setClock', time })}>
                    <Text style={styles.btnText}>{label}</Text>
                  </Pressable>
                ))}
              </View>
              <View style={styles.btnRow}>
                {[0, 2, 12, 60].map((speed) => (
                  <Pressable
                    key={speed}
                    style={[styles.btn, state.speed === speed && styles.btnActive]}
                    onPress={() => send({ type: 'setClock', speed })}
                  >
                    <Text style={styles.btnText}>{speed === 0 ? 'Pause' : `${speed}×`}</Text>
                  </Pressable>
                ))}
              </View>
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Switching log</Text>
              {state.events.length === 0 ? <Text style={styles.muted}>Waiting for the light to change…</Text> : null}
              {state.events.slice(0, 8).map((e, i) => (
                <Text key={`${e.at}-${i}`} style={styles.log}>
                  <Text style={styles.muted}>{e.at}  </Text>
                  {e.message}
                </Text>
              ))}
            </View>
          </>
        ) : (
          <Text style={styles.muted}>Start the server with `docker compose up`, then connect.</Text>
        )}
      </ScrollView>
    </View>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.muted}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowKey}>{k}</Text>
      <Text style={styles.rowVal}>{v}</Text>
    </View>
  );
}

const PANEL = 'rgba(15,23,42,0.78)';

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingTop: 56, paddingHorizontal: 16, paddingBottom: 40, gap: 12 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { color: '#f1f5f9', fontSize: 28, fontWeight: '700' },
  glow: { color: '#ffd24d' },
  status: { fontSize: 13 },
  live: { color: '#4ade80' },
  offline: { color: '#f87171' },
  serverRow: { flexDirection: 'row', gap: 8 },
  input: { flex: 1, backgroundColor: PANEL, color: '#e2e8f0', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
  error: { color: '#fca5a5' },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  stat: { flexBasis: '47%', flexGrow: 1, backgroundColor: PANEL, borderRadius: 12, padding: 10 },
  statValue: { color: '#f8fafc', fontSize: 22, fontWeight: '700', fontVariant: ['tabular-nums'] },
  street: { paddingTop: 8 },
  road: { height: 34, backgroundColor: '#1f2430', borderRadius: 8, marginTop: -6, justifyContent: 'center' },
  roadLine: { marginHorizontal: 10, borderTopWidth: 3, borderStyle: 'dashed', borderColor: '#e5e7eb66' },
  card: { backgroundColor: PANEL, borderRadius: 14, padding: 14, gap: 4 },
  cardTitle: { color: '#e2e8f0', fontWeight: '700', fontSize: 15, marginBottom: 4 },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: '#ffffff22' },
  rowKey: { color: '#cbd5e1' },
  rowVal: { color: '#f8fafc', fontVariant: ['tabular-nums'] },
  btnRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  btn: { backgroundColor: '#1e293b', borderColor: '#334155', borderWidth: 1, borderRadius: 9, paddingHorizontal: 12, paddingVertical: 7 },
  btnActive: { backgroundColor: '#854d0e', borderColor: '#ca8a04' },
  btnText: { color: '#e2e8f0', fontSize: 13 },
  muted: { color: '#94a3b8' },
  log: { color: '#e2e8f0', fontSize: 13, paddingVertical: 2 },
});
