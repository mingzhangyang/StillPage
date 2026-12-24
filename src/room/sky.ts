/*
 * What the hour does to the light. All numbers are linear light; `sky` and `sun` multiply
 * what light.ts knows about the way through the windows.
 */

type Rgb = [number, number, number];
export interface Sky {
  /** Light of the sky, and what the sun throws back from the floor. */
  sky: Rgb;
  /** The country outside the windows. */
  view: Rgb;
  sun: Rgb;
  /** The lamps of the hall: 0 out … 1 lit. */
  lamps: number;
  /** What falls on the desk from above or from the windows beside it. */
  desk: Rgb;
  /** Air between here and the far wall. */
  haze: Rgb;
  exposure: number;
}

const NIGHT: Sky = { sky: [0.1, 0.17, 0.42], view: [0.012, 0.022, 0.065], sun: [0, 0, 0], lamps: 0.5, desk: [0.3, 0.24, 0.17], haze: [0.005, 0.0032, 0.0026], exposure: 1.4 };
const BLUE: Sky = { sky: [0.62, 0.95, 2.1], view: [0.102, 0.144, 0.381], sun: [0, 0, 0], lamps: 1, desk: [0.52, 0.41, 0.3], haze: [0.0116, 0.0056, 0.003], exposure: 1.4 };
const HOURS: [number, Sky][] = [
  [0, NIGHT],
  [5.2, NIGHT],
  [6, { ...BLUE, lamps: 0.7 }],
  [6.8, { sky: [15, 12.4, 12.6], view: [1.05, 0.86, 0.88], sun: [11, 6.2, 3.8], lamps: 0.25, desk: [0.95, 0.88, 0.84], haze: [0.085, 0.07, 0.07], exposure: 1.4 }],
  [8.2, { sky: [30, 28, 25.5], view: [1.7, 1.75, 1.9], sun: [22, 17.5, 12], lamps: 0, desk: [1.35, 1.3, 1.22], haze: [0.2, 0.185, 0.165], exposure: 1.4 }],
  [9.5, { sky: [36, 34.5, 32], view: [2, 2.2, 2.5], sun: [28, 24, 18.5], lamps: 0, desk: [1.5, 1.47, 1.4], haze: [0.25, 0.24, 0.22], exposure: 1.4 }],
  [15, { sky: [36, 34, 31], view: [2, 2.1, 2.3], sun: [28, 23, 17], lamps: 0, desk: [1.5, 1.45, 1.36], haze: [0.25, 0.235, 0.21], exposure: 1.4 }],
  [17.2, { sky: [19, 11.6, 6.6], view: [1.75, 1.05, 0.52], sun: [38, 17, 5.6], lamps: 0.3, desk: [1.15, 0.85, 0.58], haze: [0.14, 0.08, 0.04], exposure: 1.4 }],
  [18.1, { sky: [3.4, 2.4, 2.6], view: [0.5, 0.32, 0.36], sun: [0, 0, 0], lamps: 0.8, desk: [0.65, 0.5, 0.38], haze: [0.026, 0.015, 0.011], exposure: 1.4 }],
  [18.8, BLUE],
  [20.5, NIGHT],
  [24, NIGHT],
];

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export function skyAt(hour: number): Sky {
  const h = ((hour % 24) + 24) % 24;
  const i = HOURS.findIndex(([at]) => at > h);
  const [[from, a], [to, b]] = [HOURS[i - 1], HOURS[i]];
  const t = (h - from) / (to - from);
  const blend = (k: 'sky' | 'view' | 'sun' | 'desk' | 'haze') => a[k].map((v, n) => mix(v, b[k][n], t)) as Rgb;
  return { sky: blend('sky'), view: blend('view'), sun: blend('sun'), desk: blend('desk'), haze: blend('haze'), lamps: mix(a.lamps, b.lamps, t), exposure: mix(a.exposure, b.exposure, t) };
}

/**
 * The way to the sun, of length 1. It rises beyond the windows on the right and sets beyond
 * those on the left, a little behind them, so that its light never crosses the open book.
 */
export function sunAt(hour: number): Rgb {
  const turn = ((hour - 5.8) / 12.9) * Math.PI;
  const way: Rgb = [Math.cos(turn), 0.6 * Math.max(Math.sin(turn), 0.02), -0.09];
  const length = Math.hypot(...way);
  return way.map((v) => v / length) as Rgb;
}

/** From one hour to another by the shorter way round the clock, `t` from 0 to 1. */
export function between(from: number, to: number, t: number): number {
  const way = ((((to - from) % 24) + 36) % 24) - 12;
  return (from + way * t + 24) % 24;
}
