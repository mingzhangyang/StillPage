import type { Dice } from './chance';
import { Mould, stem, V, type V3 } from './shapes';

/* What grows is put together from cut-outs: twigs, needles, grass and flowers, all on one sheet. */

/** Where things are on public/woods/growth.webp, in pixels: x, y, width, height. */
export const SHEET = 2048;
export type Cell = readonly [number, number, number, number];
const row = (n: number, x: number, y: number, w: number, h: number, step = w): Cell[] => Array.from({ length: n }, (_, i) => [x + i * step, y, w, h]);
export const CELLS = {
  fir: row(4, 0, 0, 512, 512), pine: row(2, 0, 512, 256, 512), birch: row(3, 512, 512, 512, 512), fern: row(5, 0, 1024, 192, 1024),
  grass: [...row(2, 960, 1024, 384, 256), ...row(2, 960, 1280, 384, 256)], sorrel: [[1728, 1024, 256, 256], [1728, 1280, 256, 256], [1728, 1536, 256, 256]] as Cell[],
  buttercup: [[960, 1536, 256, 256]] as Cell[], moss: row(3, 1216, 1536, 170, 256), leaf: row(3, 960, 1792, 256, 256), windflower: [[1728, 1792, 256, 256]] as Cell[],
};
const uvOf = ([x, y, w, h]: Cell, u: number, v: number): [number, number] => [(x + 1.5 + u * (w - 3)) / SHEET, 1 - (y + h - 1.5 - v * (h - 3)) / SHEET];

/** `leaf`: how much light gets in, how far it moves in the wind, and in which rhythm. */
export const LEAF = { leaf: 3 };
export function card(m: Mould, foot: V3, along: V3, across: V3, long: number, wide: number, cell: Cell, leaf: [number, number, number], bow = 0, steps = 1): void {
  const n = across.clone().cross(along).normalize();
  const first = m.count;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const p = foot.clone().addScaledVector(along, long * t).addScaledVector(n, -bow * long * t * t);
    for (const s of [0, 1]) m.point(p.clone().addScaledVector(across, (s - 0.5) * wide), n, ...uvOf(cell, s, t), { leaf: [leaf[0], leaf[1] * (0.4 + 0.6 * t), leaf[2]] });
    if (i) m.quad(first + i * 2 - 2, first + i * 2 - 1, first + i * 2 + 1, first + i * 2);
  }
}

export interface Limb { wood: Mould; leaves: Mould }
export const wooden = () => new Mould(LEAF);
export const thin = (m: Mould, path: V3[], from: number, to: number, sides = 3) => stem(m, path, (i) => from + (to - from) * (i / (path.length - 1)), sides, 1, 2, (i) => ({ leaf: [0.6, i / path.length, 0] }));

/** A limb of pine, 1 long, along +x: a crooked bough with tufts of long needles at its ends. */
export function pineLimb(roll: Dice): Limb {
  const wood = wooden(), leaves = new Mould(LEAF);
  const crook = roll.between(-0.12, 0.12);
  const spine = (t: number) => V(t * 0.86, 0.02 + 0.2 * t * t - 0.05 * Math.sin(t * 5), crook * Math.sin(t * 4));
  thin(wood, [0, 0.2, 0.4, 0.6, 0.8, 1].map(spine), 0.026, 0.008, 4);
  const tuft = (p: V3, way: V3, big: number, light: number) => {
    const n = 6;
    const a0 = roll() * 7;
    const side = V(-way.z, 0, way.x).normalize(), up = side.clone().cross(way);
    for (let i = 0; i < n; i++) {
      const a = a0 + (i / n) * Math.PI * 2;
      const spread = i ? roll.between(0.5, 1.15) : 0;
      const along = way.clone().multiplyScalar(Math.cos(spread)).addScaledVector(side, Math.cos(a) * Math.sin(spread)).addScaledVector(up, Math.sin(a) * Math.sin(spread) + 0.2).normalize();
      const across = V(roll() - 0.5, roll() - 0.5, roll() - 0.5).cross(along).normalize();
      const long = big * roll.between(0.8, 1.15);
      card(leaves, p.clone().addScaledVector(along, -0.02), along, across, long, long * 0.62, roll.pick(CELLS.pine), [light * roll.between(0.75, 1), 0.7, roll()], 0.05);
    }
  };
  const twigs = 9;
  for (let i = 0; i < twigs; i++) {
    const t = 0.3 + (0.7 * i) / (twigs - 1);
    const from = spine(t);
    const side = i % 2 ? 1 : -1;
    const long = roll.between(0.16, 0.3) * (1.25 - t * 0.6);
    const way = V(0.55 + t * 0.4, roll.between(0.1, 0.5), i === twigs - 1 ? 0 : side * roll.between(0.5, 1)).normalize();
    const tip = from.clone().addScaledVector(way, long);
    thin(wood, [from, from.clone().lerp(tip, 0.5).add(V(0, -0.015, 0)), tip], 0.008, 0.004);
    tuft(tip, way.clone().add(V(0, 0.3, 0)).normalize(), roll.between(0.17, 0.23), 0.95);
    tuft(from.clone().lerp(tip, 0.55), way, 0.15, 0.7);
  }
  return { wood, leaves };
}
