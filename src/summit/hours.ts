import * as THREE from 'three';

/*
 * What the hour does on the summit. The sun rises behind the reader's left shoulder, so that the
 * first light falls on the snow opposite; it passes by on the left and sets over the clouds, left
 * of the mountains. The moon goes the same way by night. When the light reaches each slope is
 * worked out by scripts/summit/range.cpp, which has to know the same way.
 */
const { clamp, degToRad: rad, lerp, smoothstep } = THREE.MathUtils;

const RISES = 6.45, SETS = 17.68, MOONRISE = 18.3, MOONSET = 29.9;
export const towards = (aside: number, high: number) => new THREE.Vector3(Math.sin(rad(aside)) * Math.cos(rad(high)), Math.sin(rad(high)), -Math.cos(rad(aside)) * Math.cos(rad(high)));
/** Where on its way the sun, or the moon, is `t` through its time in the sky; beyond that it goes on sinking. */
const onItsWay = (t: number) => towards(-150 + 110 * clamp(t, -0.12, 1.12), t > 0 && t < 1 ? 44 * Math.sin(Math.PI * t) : -44 * Math.PI * Math.min(-Math.min(t, 1 - t), 0.35));

/** How far the day is gone, from sunrise (0) to sunset (1); likewise the night of the moon. */
export const dayAt = (hour: number) => (((hour % 24) + 24) % 24 - RISES) / (SETS - RISES);
export const nightAt = (hour: number) => {
  const h = ((hour % 24) + 24) % 24;
  return ((h < 12 ? h + 24 : h) - MOONRISE) / (MOONSET - MOONRISE);
};
export const sunAt = (hour: number) => onItsWay(dayAt(hour));
export const moonAt = (hour: number) => onItsWay(nightAt(hour));

export interface Hour {
  /** How much the air is filled with haze. */
  haze: number;
  /** How bright things look to eyes that have got used to the light. */
  exposure: number;
  /** The clouds: how high they stand (metres below the terrace), and how much they swell. */
  level: number;
  swell: number;
  /** Lamplight: the one in the pavilion, and towns under the clouds. */
  lamps: number;
}
const HOURS: [number, Hour][] = [
  [0, { haze: 0.8, exposure: 9.9, level: -168, swell: 0.72, lamps: 1 }],
  [5.2, { haze: 0.9, exposure: 9.9, level: -165, swell: 0.72, lamps: 1 }],
  [5.9, { haze: 1.1, exposure: 6.1, level: -162, swell: 0.76, lamps: 1 }],
  [6.45, { haze: 1.3, exposure: 4.2, level: -160, swell: 0.8, lamps: 0.75 }],
  [6.8, { haze: 1.3, exposure: 2.88, level: -160, swell: 0.82, lamps: 0.4 }],
  [7.6, { haze: 1, exposure: 1.92, level: -164, swell: 0.9, lamps: 0.08 }],
  [9.5, { haze: 0.75, exposure: 1.44, level: -172, swell: 1, lamps: 0 }],
  [13, { haze: 0.7, exposure: 1.32, level: -178, swell: 1.12, lamps: 0 }],
  [15.6, { haze: 0.8, exposure: 1.49, level: -174, swell: 1.05, lamps: 0.03 }],
  [16.8, { haze: 1.1, exposure: 2.11, level: -168, swell: 0.95, lamps: 0.3 }],
  [17.2, { haze: 1.25, exposure: 2.59, level: -166, swell: 0.92, lamps: 0.5 }],
  [17.8, { haze: 1.25, exposure: 4.2, level: -164, swell: 0.86, lamps: 0.85 }],
  [18.4, { haze: 1.05, exposure: 6.3, level: -165, swell: 0.8, lamps: 1 }],
  [19.4, { haze: 0.8, exposure: 9.9, level: -168, swell: 0.74, lamps: 1 }],
  [24, { haze: 0.8, exposure: 9.9, level: -168, swell: 0.72, lamps: 1 }],
];
export function hourAt(hour: number): Hour {
  const h = ((hour % 24) + 24) % 24;
  const i = HOURS.findIndex(([at]) => at > h);
  const [[from, a], [to, b]] = [HOURS[i - 1], HOURS[i]];
  const t = smoothstep(h, from, to), mix = (k: keyof Hour) => lerp(a[k], b[k], t);
  return { haze: mix('haze'), exposure: Math.exp(lerp(Math.log(a.exposure), Math.log(b.exposure), t)), level: mix('level'), swell: mix('swell'), lamps: mix('lamps') };
}
