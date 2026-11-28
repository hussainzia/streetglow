export type LampMode = 'auto' | 'on' | 'off';

export interface Lamp {
  id: number;
  name: string;
  mode: LampMode;
  shade: number;
  sensorLux: number;
  ldrOhms: number;
  vNode: number;
  baseCurrentUa: number;
  currentMa: number;
  brightness: number;
  saturated: boolean;
  on: boolean;
}

export interface StreetState {
  time: number;
  clock: string;
  isDay: boolean;
  lux: number;
  cloudiness: number;
  lampsOn: number;
  speed: number;
  lamps: Lamp[];
  energy: { usedKWh: number; alwaysOnKWh: number; savedPct: number };
  events: { at: string; message: string }[];
}

export type ClientMessage =
  | { type: 'setMode'; id: number; mode: LampMode }
  | { type: 'setClock'; time?: number; speed?: number };
