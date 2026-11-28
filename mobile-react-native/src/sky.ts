// Sky colour through the day: [hour, colour]
const STOPS: [number, string][] = [
  [0, '#050a1f'],
  [5.3, '#141a45'],
  [6, '#9a3b5b'],
  [7, '#3aa6e0'],
  [12, '#1c9fe0'],
  [17, '#3aa6e0'],
  [18, '#b4405a'],
  [18.7, '#1e1b4b'],
  [24, '#050a1f'],
];

/** Background colour for a time given in minutes after midnight. */
export function skyColor(minutes: number): string {
  const h = (((minutes % 1440) + 1440) % 1440) / 60;
  let i = STOPS.findIndex(([hour]) => hour > h);
  if (i <= 0) i = 1;
  const [h0, c0] = STOPS[i - 1];
  const [h1, c1] = STOPS[i];
  return mix(c0, c1, (h - h0) / (h1 - h0));
}

function mix(a: string, b: string, f: number): string {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  const out = pa.map((v, i) => Math.round(v + (pb[i] - v) * f).toString(16).padStart(2, '0'));
  return `#${out.join('')}`;
}

export function formatOhms(ohms: number): string {
  if (ohms >= 1_000_000) return `${(ohms / 1_000_000).toFixed(2)} MΩ`;
  if (ohms >= 1_000) return `${(ohms / 1_000).toFixed(1)} kΩ`;
  return `${ohms} Ω`;
}

export function formatLux(lux: number): string {
  return lux >= 1000 ? `${(lux / 1000).toFixed(1)}k lux` : `${lux.toFixed(1)} lux`;
}
