# StreetGlow

**A smart street that switches its own lights.** A Node.js server simulates a street of LDR-controlled lamps through a full day/night cycle and streams it live over WebSockets. A **React Native** app and a **Flutter** app both show the street glowing in real time and let you override any lamp. The server ships as a **Docker** container.

Every lamp isn't just "on when dark". It solves the real circuit from my [automatic street light lab](https://github.com/hussainzia/automatic-street-light-multisim): 12 V → 100 kΩ / LDR divider → 1 kΩ → 2N2222A → LED. Lamps dim through the transistor's active region at dusk, and lamps under trees switch on before lamps in open sky.

![Web dashboard at dusk](docs/dashboard-dusk.png)

<p align="center"><img src="docs/react-native.png" width="300" alt="React Native app" /></p>

## How it fits together

```mermaid
flowchart LR
  subgraph Docker
    S["Node.js server<br/>Express + ws<br/>circuit simulation"]
  end
  S -- "WebSocket /ws<br/>state every 250 ms" --> W["Web dashboard<br/>(served at /)"]
  S -- WebSocket --> R["React Native app<br/>(Expo, TypeScript)"]
  S -- WebSocket --> F["Flutter app<br/>(Dart)"]
  R -- "setMode / setClock" --> S
  F -- "setMode / setClock" --> S
  W -- "setMode / setClock" --> S
```

## Quick start

**1. Run the server (Docker)**

```bash
docker compose up --build
```

Open http://localhost:3000 for the live web dashboard. No Docker? Run `cd server && npm install && npm start` instead.

**2. React Native app (Expo)**

```bash
cd mobile-react-native
npm install
EXPO_PUBLIC_SERVER_URL=http://<your-computer-LAN-IP>:3000 npx expo start
```

Scan the QR code with Expo Go, or press `w` to open it in a browser. You can also type the server address in the app.

**3. Flutter app**

```bash
cd mobile-flutter
flutter create --platforms=android,ios .   # generates the native folders
flutter run --dart-define=SERVER_URL=http://<your-computer-LAN-IP>:3000
```

The default address `http://10.0.2.2:3000` reaches your computer from the Android emulator. For a release Android build, add `<uses-permission android:name="android.permission.INTERNET"/>` to `android/app/src/main/AndroidManifest.xml`.

## The physics behind each lamp

| Stage | Model |
|---|---|
| Daylight | Sun arc from 05:20 to 18:40, peaking at 20 000 lux, with drifting clouds |
| Sensor | Each lamp's LDR sees `ambient × shade` (trees and buildings block some of the sky) |
| LDR | GL5528-style curve: `R = 10 kΩ × (lux / 10)^-0.7` |
| Divider | `V = 12 × R_LDR / (100 kΩ + R_LDR)` |
| Transistor | Thévenin base drive through 1 kΩ, β = 190, `I_C = min(β·I_B, 10.02 mA)` |
| Energy | Each LED stands for a 60 W street lamp. Usage is compared with lamps that never switch off. |

The model matches my Multisim measurements: 0 mA at 5 kΩ, 8.3 mA at 10 kΩ (Multisim gave 8.38 mA), and saturated at 10.02 mA from 15 kΩ up.

## API

| Method | Path | Body | Description |
|---|---|---|---|
| GET | `/api/health` | – | Liveness check |
| GET | `/api/state` | – | Clock, light level, every lamp's circuit readings, energy, event log |
| POST | `/api/lamps/:id/mode` | `{"mode":"auto"\|"on"\|"off"}` | Override a lamp |
| POST | `/api/clock` | `{"time":0-1440, "speed":0-600}` | Jump in time (minutes after midnight) or change speed (sim-minutes per second) |
| WS | `/ws` | `{"type":"setMode","id":3,"mode":"on"}` · `{"type":"setClock","time":720}` | Receives `{"type":"state","data":…}` every 250 ms |

Environment variables: `PORT` (3000), `LAMPS` (8), `SPEED` (12, so one day takes 2 minutes).

## Project layout

```
server/                Node.js simulation, REST + WebSocket API, web dashboard, Dockerfile
  src/sim.js           circuit + daylight model (pure, unit-tested)
  src/server.js        Express + ws server
  public/index.html    live web dashboard
  test/                node:test unit + API tests
mobile-react-native/   Expo (React Native + TypeScript) client
mobile-flutter/        Flutter client (no third-party packages)
docker-compose.yml
.github/workflows/     CI: server tests, Docker smoke test, RN typecheck, Flutter analyze + test
```

## Tests

```bash
cd server && npm test                          # 13 unit + API tests
cd mobile-react-native && npx tsc --noEmit      # typecheck
cd mobile-flutter && flutter test               # model + widget tests
```

## Ideas for next steps

- Add hysteresis (a software Schmitt trigger) so lamps don't flicker at dusk
- Feed real sunrise and sunset times for a city from its latitude
- Connect a real ESP32 + LDR to report live sensor readings into the same API

## License

MIT © Hussain Zia
