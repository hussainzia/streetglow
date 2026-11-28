// StreetGlow simulation core.
// Every lamp is the same circuit as a classic LDR street light:
//   12 V -> R4 (100 kΩ) -> node -> LDR -> GND, node -> R2 (1 kΩ) -> NPN base,
//   collector -> LED + R3 (1 kΩ) -> 12 V.
// The model below solves that circuit for the current light level.

export const CIRCUIT = Object.freeze({
  vcc: 12,          // supply (V)
  rTop: 100_000,    // R4, upper divider resistor (Ω)
  rBase: 1_000,     // R2, base resistor (Ω)
  rLed: 1_000,      // R3, LED series resistor (Ω)
  vbe: 0.65,        // base–emitter turn-on voltage (V)
  vLed: 1.83,       // LED forward voltage (V)
  vceSat: 0.15,     // transistor saturation voltage (V)
  beta: 190,        // current gain of the 2N2222A
  lampWatts: 60,    // real street-lamp power each LED stands in for (W)
});

const MINUTES_PER_DAY = 1440;
const SUNRISE = 6 * 60;
const SUNSET = 18 * 60;
const PEAK_LUX = 20_000;
const NIGHT_LUX = 0.3;
const TWILIGHT = 40; // minutes

/**
 * Ambient light (lux) at a time of day given in minutes after midnight.
 * The light arc starts 40 min before sunrise and ends 40 min after sunset,
 * giving a gradual twilight so lamps with different shade switch at different times.
 */
export function ambientLux(minutes, cloudiness = 0) {
  const t = ((minutes % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  const start = SUNRISE - TWILIGHT;
  const end = SUNSET + TWILIGHT;
  if (t <= start || t >= end) return NIGHT_LUX;
  const s = Math.sin((Math.PI * (t - start)) / (end - start));
  const daylight = PEAK_LUX * Math.pow(s, 2.5) * (1 - 0.7 * cloudiness);
  return Math.max(NIGHT_LUX, daylight);
}

/** LDR resistance (Ω) for a light level, GL5528-style power law (≈10 kΩ at 10 lux). */
export function ldrResistance(lux) {
  const r = 10_000 * Math.pow(Math.max(lux, 0.01) / 10, -0.7);
  return Math.min(Math.max(r, 200), 2_000_000);
}

/** Solve the lamp circuit for a given LDR resistance. */
export function solveCircuit(rLdr, c = CIRCUIT) {
  const vNodeOpen = (c.vcc * rLdr) / (c.rTop + rLdr);              // unloaded divider
  const rTh = (c.rTop * rLdr) / (c.rTop + rLdr) + c.rBase;          // Thévenin + R2
  const ib = Math.max(0, (vNodeOpen - c.vbe) / rTh);                 // base current
  const iSat = (c.vcc - c.vLed - c.vceSat) / c.rLed;                 // LED current when saturated
  const ic = Math.min(c.beta * ib, iSat);
  // Once the base conducts, the junction clamps the node near V_BE (+ the drop across R2).
  const vNode = ib > 0 ? c.vbe + ib * c.rBase : vNodeOpen;
  return {
    vNode: round(vNode, 3),
    baseCurrentUa: round(ib * 1e6, 1),
    currentMa: round(ic * 1e3, 2),
    brightness: round(ic / iSat, 3),
    saturated: ic >= iSat - 1e-9,
  };
}

/** Format minutes after midnight as HH:MM. */
export function clockLabel(minutes) {
  const t = Math.floor(((minutes % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY);
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
}

const LAMP_NAMES = [
  'Harbour Rd', 'Clifton Ave', 'Bridge St', 'Market Ln',
  'Park Row', 'Station Way', 'Garden Cl', 'Sea View',
];

export const MODES = ['auto', 'on', 'off'];

export class Street {
  /**
   * @param {object} opts
   * @param {number} [opts.lamps]   number of lamps
   * @param {number} [opts.time]    start time, minutes after midnight
   * @param {number} [opts.speed]   simulated minutes per real second
   * @param {() => number} [opts.random] RNG, injectable for tests
   */
  constructor({ lamps = 8, time = 17 * 60, speed = 12, random = Math.random } = {}) {
    this.time = time;
    this.speed = speed;
    this.cloudiness = 0;
    this.random = random;
    this.energy = { usedWh: 0, baselineWh: 0 };
    this.events = [];
    // Each lamp's sensor sees a different share of the sky (trees, buildings).
    this.lamps = Array.from({ length: lamps }, (_, i) => ({
      id: i + 1,
      name: LAMP_NAMES[i % LAMP_NAMES.length],
      shade: round(0.35 + 0.65 * random(), 2),
      mode: 'auto',
      on: false,
    }));
    this.snapshot = this.#compute();
  }

  /** Advance the simulation by a real-time interval (seconds). */
  tick(realSeconds) {
    const simMinutes = realSeconds * this.speed;
    this.time = (this.time + simMinutes) % MINUTES_PER_DAY;
    // Slowly drifting clouds.
    this.cloudiness = clamp(this.cloudiness + (this.random() - 0.5) * 0.04, 0, 0.8);
    const before = new Map(this.lamps.map((l) => [l.id, l.on]));
    this.snapshot = this.#compute();
    const hours = simMinutes / 60;
    for (const lamp of this.snapshot.lamps) {
      this.energy.usedWh += CIRCUIT.lampWatts * lamp.brightness * hours;
      this.energy.baselineWh += CIRCUIT.lampWatts * hours; // a lamp that never switches off
      if (before.get(lamp.id) !== lamp.on) {
        this.#log(`${lamp.name} switched ${lamp.on ? 'ON' : 'OFF'}${lamp.mode === 'auto' ? '' : ` (${lamp.mode.toUpperCase()} override)`}`);
      }
    }
    return this.snapshot;
  }

  setMode(id, mode) {
    if (!MODES.includes(mode)) throw new RangeError(`mode must be one of ${MODES.join(', ')}`);
    const lamp = this.lamps.find((l) => l.id === Number(id));
    if (!lamp) throw new RangeError(`no lamp with id ${id}`);
    lamp.mode = mode;
    this.#log(`${lamp.name} set to ${mode.toUpperCase()}`);
    this.snapshot = this.#compute();
    return this.snapshot.lamps.find((l) => l.id === lamp.id);
  }

  setClock({ time, speed } = {}) {
    if (time !== undefined) {
      if (!Number.isFinite(time)) throw new RangeError('time must be a number of minutes');
      this.time = ((time % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
    }
    if (speed !== undefined) {
      if (!Number.isFinite(speed) || speed < 0 || speed > 600) throw new RangeError('speed must be 0–600 sim-minutes per second');
      this.speed = speed;
    }
    this.snapshot = this.#compute();
    return this.state();
  }

  state() {
    const { usedWh, baselineWh } = this.energy;
    return {
      ...this.snapshot,
      speed: this.speed,
      energy: {
        usedKWh: round(usedWh / 1000, 3),
        alwaysOnKWh: round(baselineWh / 1000, 3),
        savedPct: baselineWh > 0 ? round(100 * (1 - usedWh / baselineWh), 1) : 0,
      },
      events: this.events.slice(0, 12),
    };
  }

  #compute() {
    const lux = ambientLux(this.time, this.cloudiness);
    const lamps = this.lamps.map((lamp) => {
      const sensorLux = lux * lamp.shade;
      const rLdr = ldrResistance(sensorLux);
      const circuit = solveCircuit(rLdr);
      let brightness = circuit.brightness;
      if (lamp.mode === 'on') brightness = 1;
      if (lamp.mode === 'off') brightness = 0;
      lamp.on = brightness > 0.05;
      return {
        id: lamp.id,
        name: lamp.name,
        mode: lamp.mode,
        shade: lamp.shade,
        sensorLux: round(sensorLux, 1),
        ldrOhms: Math.round(rLdr),
        ...circuit,
        brightness: round(brightness, 3),
        on: lamp.on,
      };
    });
    return {
      time: round(this.time, 2),
      clock: clockLabel(this.time),
      isDay: this.time > SUNRISE && this.time < SUNSET,
      lux: round(lux, 1),
      cloudiness: round(this.cloudiness, 2),
      lampsOn: lamps.filter((l) => l.on).length,
      lamps,
    };
  }

  #log(message) {
    this.events.unshift({ at: clockLabel(this.time), message });
    this.events.length = Math.min(this.events.length, 50);
  }
}

function round(n, d) {
  const f = 10 ** d;
  return Math.round(n * f) / f;
}

function clamp(n, lo, hi) {
  return Math.min(hi, Math.max(lo, n));
}
