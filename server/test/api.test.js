import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import WebSocket from 'ws';
import { createStreetGlowServer } from '../src/server.js';
import { Street } from '../src/sim.js';

let base;
let srv;

before(async () => {
  srv = createStreetGlowServer({ street: new Street({ lamps: 4, random: () => 0.5 }), tickMs: 50 });
  await new Promise((resolve) => srv.server.listen(0, resolve));
  base = `http://127.0.0.1:${srv.server.address().port}`;
});

after(() => srv.stop());

test('GET /api/health', async () => {
  const res = await fetch(`${base}/api/health`);
  assert.equal(res.status, 200);
  assert.equal((await res.json()).ok, true);
});

test('GET /api/state returns lamps, clock and energy', async () => {
  const state = await (await fetch(`${base}/api/state`)).json();
  assert.equal(state.lamps.length, 4);
  assert.match(state.clock, /^\d\d:\d\d$/);
  assert.ok('savedPct' in state.energy);
});

test('POST /api/lamps/:id/mode sets an override and rejects bad input', async () => {
  const ok = await fetch(`${base}/api/lamps/2/mode`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mode: 'on' }),
  });
  assert.equal(ok.status, 200);
  assert.equal((await ok.json()).mode, 'on');

  const bad = await fetch(`${base}/api/lamps/2/mode`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mode: 'party' }),
  });
  assert.equal(bad.status, 400);
});

test('POST /api/clock jumps to midnight and lamps turn on', async () => {
  await fetch(`${base}/api/lamps/2/mode`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: 'auto' }),
  });
  const res = await fetch(`${base}/api/clock`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ time: 0, speed: 0 }),
  });
  const state = await res.json();
  assert.equal(state.clock, '00:00');
  assert.equal(state.lampsOn, 4);
});

test('WebSocket streams state and accepts setMode', async () => {
  const ws = new WebSocket(`${base.replace('http', 'ws')}/ws`);
  const first = await nextMessage(ws);
  assert.equal(first.type, 'state');

  ws.send(JSON.stringify({ type: 'setMode', id: 3, mode: 'off' }));
  let msg;
  do msg = await nextMessage(ws);
  while (msg.data.lamps[2].mode !== 'off');
  assert.equal(msg.data.lamps[2].on, false);

  ws.send('not json');
  do msg = await nextMessage(ws);
  while (msg.type !== 'error');
  ws.close();
});

function nextMessage(ws) {
  return new Promise((resolve, reject) => {
    ws.once('message', (raw) => resolve(JSON.parse(raw.toString())));
    ws.once('error', reject);
  });
}
