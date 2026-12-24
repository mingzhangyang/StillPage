import { abs, clamp, cos, dice, exp, floor, hypot, lerp, max, min, noise, PI, sin, step } from '../room/chance';

/*
 * The lie of the land on the summit, in metres: a terrace of rock and turf round the table, level
 * enough to walk about on, that breaks off in front of the reader; a pavilion on the right, an old
 * pine on the left; and at the back a flight of steps down to a knoll with a cairn on it. All
 * round, the mountain falls away into the clouds. No three.js in here, so that it can be tested.
 */

/** The middle of the terrace, from which the brink is measured. */
export const MIDDLE = { x: 0, z: 3.5 };
/** How far the terrace reaches: degrees clockwise from straight ahead, and metres. */
const BRINK: [number, number][] = [
  [-180, 11.6], [-150, 11.4], [-120, 11.6], [-90, 10.4], [-70, 9.6], [-52, 9.7], [-40, 9.6], [-31, 8.8], [-22, 7], [-12, 6.15],
  [0, 6], [10, 6.1], [15, 7.2], [19, 10.6], [24, 13.6], [31, 15.4], [38, 16.4], [46, 15.4], [58, 13], [75, 11.4], [95, 11], [125, 11.8], [152, 12], [180, 11.6],
];
export function brink(turn: number): number {
  const i = Math.max(1, BRINK.findIndex(([at]) => at >= turn));
  const [[a, from], [b, to]] = [BRINK[i - 1], BRINK[i]];
  return lerp(from, to, step(a, b, turn));
}
/** How far beyond the brink a place is; less than nothing on the terrace. */
export function beyond(x: number, z: number): number {
  const dx = x - MIDDLE.x, dz = z - MIDDLE.z;
  return hypot(dx, dz) - brink((Math.atan2(dx, -dz) * 180) / PI) - 0.45 * noise(x * 0.8, z * 0.8) - 0.2 * noise(x * 2.3, z * 2.3);
}

/** The pavilion: its middle, how far it is turned, half its side between the pillars, and its floor, two steps up. */
export const PAVILION = { x: 6.7, z: -6.1, turn: -0.72, half: 1.5, base: 2.05, floor: 0.42 };
const turned = (cx: number, cz: number, turn: number) => {
  const c = cos(turn), s = sin(turn);
  return {
    to: (x: number, z: number): [number, number] => [(x - cx) * c - (z - cz) * s, (x - cx) * s + (z - cz) * c],
    from: (x: number, z: number): [number, number] => [cx + x * c + z * s, cz - x * s + z * c],
  };
};
/** Between the world and the pavilion's own ground plan: its open front looks towards +z there, to the table. */
export const { to: toPavilion, from: fromPavilion } = turned(PAVILION.x, PAVILION.z, PAVILION.turn);
/** What stands in it, in its own plan: the bookcase at the back, and beside the steps the bell. */
export const CASE = { x: 0.1, z: -1.28, wide: 1.72, deep: 0.3, tall: 1.62, foot: 0.1, rows: 4, row: 0.375 };
export const BELL = { x: 1.62, z: 2.35 };
export const PINE = { x: -4.7, z: -2.75 };

/** The way down from the terrace: steps at the back, on the left, to a knoll. */
export const STAIR = { x: -5.4, z: 12.6, steps: 15, deep: 0.46, high: 0.17, wide: 0.85, turn: 0.5 };
/** Down the stairs, that is along (-sin, cos) of its turn. */
const [DX, DZ] = [-sin(STAIR.turn), cos(STAIR.turn)];
const LONG = STAIR.steps * STAIR.deep;
export const KNOLL = { x: STAIR.x + DX * (LONG + 3.4), z: STAIR.z + DZ * (LONG + 3.4), y: -STAIR.steps * STAIR.high, r: 3.3 };
export const CAIRN = { x: KNOLL.x + 0.9, z: KNOLL.z + 1.2 };
/** How far down the stairs, and how far off their middle. */
export function onStairs(x: number, z: number): { down: number; off: number } {
  const dx = x - STAIR.x, dz = z - STAIR.z;
  return { down: dx * DX + dz * DZ, off: dx * DZ - dz * DX };
}
export const stairAt = (down: number): [number, number, number] => [STAIR.x + DX * down, -STAIR.high * down / STAIR.deep, STAIR.z + DZ * down];

/** Needles of rock that stand out of the clouds: where, how high at the top, and how thick. */
export const NEEDLES: [x: number, z: number, y: number, r: number][] = [[-58, -96, -31, 13], [-76, -88, -52, 15], [36, -150, -62, 17], [96, -120, -44, 21], [-150, -60, -70, 26], [70, 96, -38, 24]];

/** The slopes below the brink, before anything stands on them. */
function falls(x: number, z: number, out: number): number {
  const steep = 0.82 + 0.22 * noise(x * 0.012 + 3, z * 0.012);
  const rough = min(out * 0.32, 21) * noise(x * 0.028 + 7, z * 0.028) + min(out * 0.3, 8) * noise(x * 0.075, z * 0.075 + 5) + min(out * 0.22, 2.6) * noise(x * 0.24, z * 0.24) + min(out * 0.2, 0.8) * noise(x * 0.7, z * 0.7);
  let y = -6.5 * (1 - exp(-out / 1.5)) - out * steep + rough;
  for (const [nx, nz, top, r] of NEEDLES) {
    const far = hypot(x - nx, z - nz) + 0.28 * r * noise(x * 0.11 + nx, z * 0.11) + 0.12 * r * noise(x * 0.37, z * 0.37 + nz);
    if (far < r * 3.2) y = max(y, top - (max(far - r * 0.16, 0) / r) ** 1.7 * r * 3.1 - 5 * abs(noise(x * 0.19, z * 0.19)));
  }
  return y;
}
/** The rock and the turf, without what has been built on them. */
export function ground(x: number, z: number): number {
  const out = beyond(x, z);
  // Smooth where one sits; a little hump at the back; a lip of rock along the brink.
  const calm = step(1.4, 4.5, hypot(x, z - 0.4));
  const back = step(4, 12, z) * step(-3, 5, x);
  let y = calm * (0.09 * noise(x * 0.42 + 2, z * 0.42) + 0.035 * noise(x * 1.3, z * 1.3)) + 0.75 * back + 0.12 * calm * step(-1.6, -0.3, out) * (0.5 + noise(x * 0.9 + 5, z * 0.9));
  if (out > -0.4) {
    const t = step(-0.4, 0.5, out);
    y = lerp(y, falls(x, z, max(out, 0)), t);
  }
  // Under the pavilion it is level.
  const [px, pz] = toPavilion(x, z);
  y = lerp(y, 0, 1 - step(PAVILION.base - 0.1, PAVILION.base + 0.7, max(abs(px), abs(pz))));
  // The stairs run down a spur, and end on the knoll.
  const { down, off } = onStairs(x, z);
  const spur = clamp(down, -0.6, LONG + 1), side = max(abs(off) - 1.25, 0), past = max(down - LONG - 1, -down - 0.6, 0);
  if (down > -1.5) y = max(y, -STAIR.high * clamp(spur, 0, LONG) / STAIR.deep - 0.13 - 1.25 * side ** 1.25 - past * past * 1.4 + 0.12 * noise(x * 0.9, z * 0.9));
  const far = hypot(x - KNOLL.x, z - KNOLL.z) + 0.5 * noise(x * 0.6, z * 0.6 + 3);
  y = max(y, KNOLL.y + 0.05 * noise(x, z) - 1.35 * max(far - KNOLL.r, 0) ** 1.15);
  return y;
}

/** Stones that lie about: `r` is what one has to keep clear of; those of size 0 are only for the eye. */
export interface Rock { x: number; z: number; size: number; turn: number; form: number; tint: number; sink: number; r: number }
export const rocks: Rock[] = (() => {
  const roll = dice(31), all: Rock[] = [];
  const put = (x: number, z: number, size: number, sink = 0.3, r = size * 0.95) => all.push({ x, z, size, turn: roll() * 7, form: floor(roll() * 5), tint: roll(), sink, r });
  // By hand: along the brink before the table, at the foot of the pine, before the pavilion, on the hump behind.
  for (const [x, z, size, sink] of [
    [-2.75, -2.55, 0.62, 0.35], [-3.5, -3.6, 0.95, 0.4], [-1.95, -2.5, 0.3, 0.3], [2.5, -2.35, 0.42, 0.35], [3.2, -2.95, 0.8, 0.42], [3.95, -4.5, 0.5, 0.35],
    [-6.6, -2.2, 0.85, 0.35], [-7.6, -0.6, 0.6, 0.4], [-5.9, -4.2, 0.7, 0.45], [-7.9, 1.9, 1.15, 0.4], [8.9, 0.4, 0.9, 0.4], [10.1, -1.4, 1.25, 0.45], [9.6, 2.6, 0.6, 0.35],
    [5.6, 11.6, 1.7, 0.4], [7.3, 10.1, 1.15, 0.35], [3.9, 12.9, 1, 0.4], [8.2, 7.6, 0.75, 0.35], [-7.6, 9.2, 0.95, 0.4], [-8.9, 6.6, 0.7, 0.4], [0.6, 13.6, 0.8, 0.4],
  ]) put(x, z, size, sink);
  for (let tries = 0; tries < 400 && all.length < 64; tries++) {
    const a = roll() * PI * 2, far = roll.between(2, 13), x = MIDDLE.x + sin(a) * far, z = MIDDLE.z - cos(a) * far, size = roll.between(0.08, 0.24);
    const [px, pz] = toPavilion(x, z), { down, off } = onStairs(x, z);
    if (beyond(x, z) > -0.35 || hypot(x, z - 0.4) < 2.6 || max(abs(px), abs(pz)) < 2.9 || (abs(off) < 1.6 && down > -2) || all.some((o) => hypot(o.x - x, o.z - z) < o.size + size + 0.1)) continue;
    put(x, z, size, 0.35, size > 0.17 ? size : 0);
  }
  return all;
})();

/** Where the feet are: on the ground, on the steps, or on the floor of the pavilion. */
export function footing(x: number, z: number): number {
  const [px, pz] = toPavilion(x, z), out = max(abs(px), abs(pz));
  if (out < PAVILION.base) return PAVILION.floor;
  if (abs(px) < 0.75 && pz > 0 && pz < PAVILION.base + 0.34) return PAVILION.floor / 2;
  const { down, off } = onStairs(x, z);
  if (down > 0 && down < LONG && abs(off) < STAIR.wide + 0.3) return -STAIR.high * down / STAIR.deep;
  return ground(x, z);
}

const WIDE = 0.27;
/** Whether somebody can stand there. */
export function standable(x: number, z: number): boolean {
  // The table and the stool, the pine, stones, the cairn, the bell.
  if (abs(x) < 0.97 + WIDE && z > -0.56 - WIDE && z < 0.52 + WIDE) return false;
  if (hypot(x, z - 0.8) < 0.3 + WIDE * 0.7 || hypot(x - PINE.x, z - PINE.z) < 0.42 + WIDE || hypot(x - CAIRN.x, z - CAIRN.z) < 0.85 + WIDE) return false;
  const [px, pz] = toPavilion(x, z), out = max(abs(px), abs(pz));
  if (hypot(px - BELL.x, pz - BELL.z) < 0.42 + WIDE) return false;
  if (out < PAVILION.base + WIDE) {
    // In by the front, between the pillars; along the other sides runs a bench.
    if (abs(px) < 0.75 - WIDE * 0.5 && pz > 0) return true;
    return abs(px) < PAVILION.half - 0.42 - WIDE * 0.5 && pz > CASE.z + CASE.deep / 2 + WIDE && pz < PAVILION.half - WIDE * 0.5;
  }
  for (const o of rocks) if (o.r && hypot(x - o.x, z - o.z) < o.r + WIDE * 0.8) return false;
  const { down, off } = onStairs(x, z);
  if (down > -0.2 && down < LONG + 1 && abs(off) < STAIR.wide - 0.1) return true;
  if (hypot(x - KNOLL.x, z - KNOLL.z) < KNOLL.r - 0.55) return true;
  return beyond(x, z) < -0.7;
}
/** How far from the middle of all this one can get. */
export const ROAM = 27;
