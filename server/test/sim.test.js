import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ambientLux, ldrResistance, solveCircuit, clockLabel, Street } from '../src/sim.js';

test('lamp circuit is OFF in daylight (LDR 5 kΩ) and saturated in darkness (LDR 100 kΩ)', () => {
  const day = solveCircuit(5_000);
  assert.equal(day.currentMa, 0);
  assert.equal(day.brightness, 0);

  const night = solveCircuit(100_000);
  assert.equal(night.saturated, true);
  assert.ok(Math.abs(night.currentMa - 10.02) < 0.01, `expected ~10 mA, got ${night.currentMa}`);
});

test('dusk (LDR 10 kΩ) puts the transistor in its active region', () => {
  const dusk = solveCircuit(10_000);
  assert.ok(dusk.currentMa > 5 && dusk.currentMa < 10, `got ${dusk.currentMa} mA`);
  assert.equal(dusk.saturated, false);
});

test('ambient light peaks at noon and is dark at midnight', () => {
  assert.ok(ambientLux(12 * 60) > 15_000);
  assert.ok(ambientLux(0) < 1);
  assert.ok(ambientLux(7 * 60) < ambientLux(10 * 60));
});

test('LDR resistance falls as light rises', () => {
  assert.ok(ldrResistance(1) > ldrResistance(10));
  assert.ok(ldrResistance(10) > ldrResistance(1000));
  assert.ok(Math.abs(ldrResistance(10) - 10_000) < 1);
});

test('clock labels wrap around midnight', () => {
  assert.equal(clockLabel(0), '00:00');
  assert.equal(clockLabel(18 * 60 + 5), '18:05');
  assert.equal(clockLabel(1440 + 61), '01:01');
});

test('street lamps are off at noon and on at midnight', () => {
  const street = new Street({ lamps: 4, random: () => 0.5 });
  street.setClock({ time: 12 * 60 });
  assert.equal(street.state().lampsOn, 0);
  street.setClock({ time: 0 });
  assert.equal(street.state().lampsOn, 4);
});

test('manual overrides beat the sensor', () => {
  const street = new Street({ lamps: 2, random: () => 0.5 });
  street.setClock({ time: 12 * 60 });
  const lamp = street.setMode(1, 'on');
  assert.equal(lamp.on, true);
  assert.equal(lamp.brightness, 1);
  street.setClock({ time: 0 });
  assert.equal(street.setMode(2, 'off').on, false);
  assert.throws(() => street.setMode(1, 'disco'), RangeError);
  assert.throws(() => street.setMode(99, 'on'), RangeError);
});

test('a full simulated day saves energy versus always-on lamps and logs switching events', () => {
  const street = new Street({ lamps: 3, time: 0, speed: 60, random: () => 0.5 });
  for (let i = 0; i < 24 * 4; i++) street.tick(0.25); // 24 sim-hours in 15-minute steps
  const { energy, events } = street.state();
  assert.ok(energy.savedPct > 30 && energy.savedPct < 70, `saved ${energy.savedPct}%`);
  assert.ok(events.some((e) => e.message.includes('switched OFF')));
  assert.ok(events.some((e) => e.message.includes('switched ON')));
});
