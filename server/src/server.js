import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { WebSocketServer } from 'ws';
import { Street, MODES } from './sim.js';

const here = path.dirname(fileURLToPath(import.meta.url));

/**
 * Build the StreetGlow HTTP + WebSocket server.
 * @param {object} [opts]
 * @param {Street} [opts.street]  simulation instance (injectable for tests)
 * @param {number} [opts.tickMs]  simulation step / broadcast interval
 */
export function createStreetGlowServer({ street = new Street(), tickMs = 250 } = {}) {
  const app = express();
  app.use(express.json({ limit: '10kb' }));
  app.use((req, res, next) => {
    // Mobile apps and the web dashboard may be served from other origins in dev.
    res.set('Access-Control-Allow-Origin', '*');
    res.set('Access-Control-Allow-Headers', 'Content-Type');
    res.set('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
    if (req.method === 'OPTIONS') return res.sendStatus(204);
    next();
  });

  app.get('/api/health', (_req, res) => res.json({ ok: true, uptimeS: Math.round(process.uptime()) }));
  app.get('/api/state', (_req, res) => res.json(street.state()));

  app.post('/api/lamps/:id/mode', (req, res) => {
    try {
      const lamp = street.setMode(req.params.id, req.body?.mode);
      broadcast();
      res.json(lamp);
    } catch (err) {
      res.status(400).json({ error: err.message, modes: MODES });
    }
  });

  app.post('/api/clock', (req, res) => {
    try {
      const state = street.setClock({ time: req.body?.time, speed: req.body?.speed });
      broadcast();
      res.json(state);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  app.use(express.static(path.join(here, '..', 'public')));

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (socket) => {
    socket.send(JSON.stringify({ type: 'state', data: street.state() }));
    socket.on('message', (raw) => {
      let msg;
      try {
        msg = JSON.parse(raw.toString());
      } catch {
        return socket.send(JSON.stringify({ type: 'error', error: 'invalid JSON' }));
      }
      try {
        if (msg.type === 'setMode') street.setMode(msg.id, msg.mode);
        else if (msg.type === 'setClock') street.setClock(msg);
        else throw new Error(`unknown message type "${msg.type}"`);
        broadcast();
      } catch (err) {
        socket.send(JSON.stringify({ type: 'error', error: err.message }));
      }
    });
  });

  function broadcast() {
    const payload = JSON.stringify({ type: 'state', data: street.state() });
    for (const client of wss.clients) if (client.readyState === 1) client.send(payload);
  }

  let last = Date.now();
  const timer = setInterval(() => {
    const now = Date.now();
    street.tick((now - last) / 1000);
    last = now;
    broadcast();
  }, tickMs);
  timer.unref();

  /** Stop ticking, drop WebSocket clients and close the HTTP server. */
  function stop() {
    clearInterval(timer);
    for (const client of wss.clients) client.terminate();
    wss.close();
    return new Promise((resolve) => server.close(() => resolve()));
  }

  return { app, server, wss, street, stop };
}

// Run directly: `node src/server.js`
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const port = Number(process.env.PORT) || 3000;
  const lamps = Number(process.env.LAMPS) || 8;
  const speed = Number(process.env.SPEED) || 12;
  const { server, stop } = createStreetGlowServer({ street: new Street({ lamps, speed }) });
  server.listen(port, () => {
    console.log(`StreetGlow running on http://localhost:${port}  (ws://localhost:${port}/ws)`);
  });
  for (const sig of ['SIGINT', 'SIGTERM']) {
    process.on(sig, () => stop().then(() => process.exit(0)));
  }
}
