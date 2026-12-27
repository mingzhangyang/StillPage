import { abs, clamp, cos, dice, exp, floor, hypot, lerp, max, min, noise, PI, sin, step } from '../room/chance';

/*
 * The lie of the land on the summit, in metres: a terrace of rock and turf round the table, level
 * enough to walk about on, that breaks off in front of the reader; a tent and a bell on the right, an old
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

/** The bell on the right, and how far it is turned. */
export const BELL = { x: 6.37, z: -3.27, turn: -0.72 };
/** Where to stand to strike it. */
export const TO_RING: [x: number, z: number] = [BELL.x + 0.12 * cos(BELL.turn) + 1.22 * sin(BELL.turn), BELL.z - 0.12 * sin(BELL.turn) + 1.22 * cos(BELL.turn)];
/** The tent beside the table: its middle, and how far it is turned; half its width and length, and how high its ridge is: about level with the eyes of whoever sits, so that the mountains stay in sight. */
export const TENT = { x: 3.35, z: -2.05, turn: -0.47, wide: 1.05, long: 1.2, high: 1.26 };
const [tc, ts] = [cos(TENT.turn), sin(TENT.turn)];
/** From the world to the plan of the tent: x across it, z out of its door. */
export const toTent = (x: number, z: number): [number, number] => [(x - TENT.x) * tc - (z - TENT.z) * ts, (x - TENT.x) * ts + (z - TENT.z) * tc];
/** Where to stand to look into it. */
export const AT_TENT: [x: number, z: number] = [TENT.x + (TENT.long + 1.3) * ts - 0.45 * tc, TENT.z + (TENT.long + 1.3) * tc + 0.45 * ts];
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
  // Under the bell and the tent it is level.
  y = lerp(y, 0, (1 - step(1.1, 2.4, min(hypot(x - BELL.x, z - BELL.z), hypot(x - TENT.x, z - TENT.z) - 0.6))) * step(-0.3, -1.2, out));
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
  // By hand: along the brink before the table, behind the tent, at the foot of the pine, beyond the bell, on the hump behind.
  for (const [x, z, size, sink] of [
    [-2.75, -2.55, 0.62, 0.35], [-3.5, -3.6, 0.95, 0.4], [-1.95, -2.5, 0.3, 0.3], [3.35, -4.75, 0.42, 0.35], [4.75, -4.3, 0.8, 0.42], [3.95, -4.55, 0.5, 0.35],
    [-6.6, -2.2, 0.85, 0.35], [-7.6, -0.6, 0.6, 0.4], [-5.9, -4.2, 0.7, 0.45], [-7.9, 1.9, 1.15, 0.4], [8.9, 0.4, 0.9, 0.4], [10.1, -1.4, 1.25, 0.45], [9.6, 2.6, 0.6, 0.35],
    [5.6, 11.6, 1.7, 0.4], [7.3, 10.1, 1.15, 0.35], [3.9, 12.9, 1, 0.4], [8.2, 7.6, 0.75, 0.35], [-7.6, 9.2, 0.95, 0.4], [-8.9, 6.6, 0.7, 0.4], [0.6, 13.6, 0.8, 0.4],
  ]) put(x, z, size, sink);
  for (let tries = 0; tries < 400 && all.length < 64; tries++) {
    const a = roll() * PI * 2, far = roll.between(2, 13), x = MIDDLE.x + sin(a) * far, z = MIDDLE.z - cos(a) * far, size = roll.between(0.08, 0.24);
    const { down, off } = onStairs(x, z);
    if (beyond(x, z) > -0.35 || hypot(x, z - 0.4) < 2.6 || hypot(x - BELL.x, z - BELL.z) < 2.2 || hypot(x - TENT.x, z - TENT.z) < 2.6 || (abs(off) < 1.6 && down > -2) || all.some((o) => hypot(o.x - x, o.z - z) < o.size + size + 0.1)) continue;
    put(x, z, size, 0.35, size > 0.17 ? size : 0);
  }
  return all;
})();

/** Where the feet are: on the ground, or on the steps. */
export function footing(x: number, z: number): number {
  const { down, off } = onStairs(x, z);
  if (down > 0 && down < LONG && abs(off) < STAIR.wide + 0.3) return -STAIR.high * down / STAIR.deep;
  return ground(x, z);
}

const WIDE = 0.27;
/** Whether somebody can stand there. */
export function standable(x: number, z: number): boolean {
  // The table and the stool, the pine, the cairn, the bell, the tent, stones.
  if (abs(x) < 0.97 + WIDE && z > -0.56 - WIDE && z < 0.52 + WIDE) return false;
  if (hypot(x, z - 0.8) < 0.3 + WIDE * 0.7 || hypot(x - PINE.x, z - PINE.z) < 0.42 + WIDE || hypot(x - CAIRN.x, z - CAIRN.z) < 0.85 + WIDE) return false;
  if (hypot(x - BELL.x, z - BELL.z) < 0.42 + WIDE) return false;
  const [tx, tz] = toTent(x, z);
  if (abs(tx) < TENT.wide + 0.1 + WIDE && abs(tz) < TENT.long + 0.1 + WIDE) return false;
  // Nor does one walk through the lines that hold its ridge.
  if (abs(tx) < 0.06 + WIDE && abs(tz) < TENT.long + 1 + WIDE) return false;
  for (const o of rocks) if (o.r && hypot(x - o.x, z - o.z) < o.r + WIDE * 0.8) return false;
  const { down, off } = onStairs(x, z);
  if (down > -0.2 && down < LONG + 1 && abs(off) < STAIR.wide - 0.1) return true;
  if (hypot(x - KNOLL.x, z - KNOLL.z) < KNOLL.r - 0.55) return true;
  return beyond(x, z) < -0.7;
}
/** How far from the middle of all this one can get. */
export const ROAM = 27;
