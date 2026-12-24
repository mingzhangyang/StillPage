/* Numbers, and chance that turns out the same at every visit. */

export const { hypot, sin, cos, exp, abs, min, max, floor, sqrt, PI } = Math;
export const clamp = (v: number, lo = 0, hi = 1) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const step = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** Numbers that look like chance and are the same at every visit. */
export function dice(seed: number) {
  let s = (seed * 2654435761) >>> 0 || 1;
  const roll = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return Object.assign(roll, {
    between: (a: number, b: number) => a + (b - a) * roll(),
    pick: <T>(from: readonly T[]): T => from[floor(roll() * from.length)],
  });
}
export type Dice = ReturnType<typeof dice>;

const chance = (x: number, y: number) => {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
/** Smooth hills and hollows between -1 and 1. */
export function noise(x: number, y: number): number {
  const i = floor(x), j = floor(y);
  const u = x - i, v = y - j;
  const s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v);
  return lerp(lerp(chance(i, j), chance(i + 1, j), s), lerp(chance(i, j + 1), chance(i + 1, j + 1), s), t) * 2 - 1;
}
