/*
 * The lie of the land about the cabin, as plain numbers: where the ground rises, where the
 * brook runs and the paths lead, and what stands where. Metres; the reader sits near the
 * origin and looks along -z, the cabin on the left hand and the brook on the right.
 */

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

/* ---------- Lines over the ground ---------- */

type Point = readonly [x: number, z: number, level?: number];
interface Near { far: number; level: number; along: number }

/** A smooth line through some points, asked how far away it is. */
class Line {
  readonly points: { x: number; z: number; level: number; along: number }[] = [];
  readonly length: number;
  private readonly cells = new Map<number, number[]>();
  private readonly reach: number;
  constructor(through: readonly Point[], reach: number, closed = false) {
    this.reach = reach;
    const n = through.length;
    const at = (i: number) => through[closed ? (i + n) % n : clamp(i, 0, n - 1)];
    let along = 0;
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
      const steps = Math.ceil(hypot(c[0] - b[0], c[1] - b[1]) / 0.6);
      for (let k = 0; k < steps + (i === n - 2 && !closed ? 1 : 0); k++) {
        const t = k / steps;
        const [x, z, level] = [0, 1, 2].map((m) => {
          const [p, q, r, s] = [a[m] ?? 0, b[m] ?? 0, c[m] ?? 0, d[m] ?? 0];
          // Water never runs uphill: its level goes straight from point to point.
          return m === 2 ? lerp(q, r, t) : 0.5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - s) * t * t + (3 * q - p - 3 * r + s) * t * t * t);
        });
        const last = this.points.at(-1);
        if (last) along += hypot(x - last.x, z - last.z);
        this.points.push({ x, z, level, along });
      }
    }
    if (closed) {
      const [first] = this.points;
      const last = this.points.at(-1)!;
      this.points.push({ ...first, along: along + hypot(first.x - last.x, first.z - last.z) });
    }
    this.length = this.points.at(-1)!.along;
    // Which stretches are worth looking at, for every 4 m of ground.
    for (let i = 0; i < this.points.length - 1; i++) {
      const p = this.points[i], q = this.points[i + 1];
      for (let cx = floor((min(p.x, q.x) - reach) / 4); cx <= floor((max(p.x, q.x) + reach) / 4); cx++) {
        for (let cz = floor((min(p.z, q.z) - reach) / 4); cz <= floor((max(p.z, q.z) + reach) / 4); cz++) {
          const key = cx * 4096 + cz;
          const cell = this.cells.get(key);
          if (cell) cell.push(i); else this.cells.set(key, [i]);
        }
      }
    }
  }
  near(x: number, z: number): Near {
    let far = this.reach * this.reach;
    let level = 0, along = 0;
    for (const i of this.cells.get(floor(x / 4) * 4096 + floor(z / 4)) ?? []) {
      const p = this.points[i], q = this.points[i + 1];
      const dx = q.x - p.x, dz = q.z - p.z;
      const t = clamp(((x - p.x) * dx + (z - p.z) * dz) / (dx * dx + dz * dz || 1));
      const d = (p.x + dx * t - x) ** 2 + (p.z + dz * t - z) ** 2;
      if (d < far) { far = d; level = lerp(p.level, q.level, t); along = lerp(p.along, q.along, t); }
    }
    return { far: sqrt(far), level, along };
  }
  /** The place so many metres along, and the way it leads there. */
  at(along: number) {
    const i = clamp(this.points.findIndex((p) => p.along > along) - 1, 0, this.points.length - 2);
    const p = this.points[i], q = this.points[i + 1];
    const t = clamp((along - p.along) / (q.along - p.along || 1));
    const l = hypot(q.x - p.x, q.z - p.z) || 1;
    return { x: lerp(p.x, q.x, t), z: lerp(p.z, q.z, t), level: lerp(p.level, q.level, t), dx: (q.x - p.x) / l, dz: (q.z - p.z) / l };
  }
}

/** The brook, downhill, with the level of its water. */
export const brook = new Line([
  [36, -62, 3.9], [30, -51, 3.1], [23, -41.5, 2.3], [16.6, -33, 1.75], [13.2, -27, 1.35], [11.6, -23.8, 0.95], [10.4, -21.4, 0.1], [7.4, -17.4, -0.3],
  [6.3, -13.4, -0.42], [8.6, -9, -0.5], [13, -5.4, -0.62], [17.4, 0, -0.8], [23.5, 5.4, -1.05], [34, 9, -1.4], [52, 14, -2], [80, 24, -3],
], 9);
/** Half the width of the water. */
export const breadth = (along: number) => 1.02 + 0.26 * sin(along * 0.31) + 0.17 * sin(along * 0.83 + 1);

/** The middle of the glade at the end of the straight path, and how wide it is. */
export const GLADE = { x: -2.5, z: -39, r: 8.5 };
/** Round through the woods, over the bridge to the far bank, and from the porch. */
export const trails = [
  new Line([[0.6, -2.6], [1, -7.5], [0.5, -14], [1.3, -21], [-0.4, -29], [-1.8, -37], [-10, -42], [-19, -37], [-22.5, -27], [-20.5, -15.5], [-15.6, -7.2], [-8.5, -2.6], [-2.4, -0.6]], 4, true),
  new Line([[1, -8.2], [3.4, -11.4], [6.5, -13.9], [10, -16.6], [15.4, -21.4], [18, -26], [15.2, -30.2], [10.6, -33.2], [4.5, -36.4], [-1.5, -37.4]], 4),
  new Line([[-3.9, -8.7], [-2.6, -7.2], [0.9, -6]], 4),
  new Line([[0.4, 1.6], [2.2, 7], [0.5, 14], [-5, 20], [-14, 23]], 4),
];
export const trailAt = (x: number, z: number) => {
  let best = 9;
  for (const t of trails) best = min(best, t.near(x, z).far);
  return best;
};

/* ---------- The cabin and other places that are kept level ---------- */

/** Its middle, how it is turned, and half its width and depth. The porch lies in front of that. */
export const CABIN = { x: -6.7, z: -13.3, turn: 0.35, wide: 3.2, deep: 2.45, porch: 2, floor: 0.52 };
const [cs, sn] = [cos(CABIN.turn), sin(CABIN.turn)];
/** From the world to the ground plan of the cabin: x along its front, z out of its door. */
export const toCabin = (x: number, z: number): [number, number] => {
  const dx = x - CABIN.x, dz = z - CABIN.z;
  return [dx * cs - dz * sn, dx * sn + dz * cs];
};
export const fromCabin = (x: number, z: number): [number, number] => [CABIN.x + x * cs + z * sn, CABIN.z - x * sn + z * cs];

/** The bridge: where it crosses, which way it leads, half its length. */
export const BRIDGE = (() => {
  const { x, z } = brook.at(brook.near(6.4, -13.8).along);
  const l = hypot(3.4, -2.7);
  return { x, z, dx: 3.4 / l, dz: -2.7 / l, half: 2.35, wide: 0.62 };
})();
const onBridge = (x: number, z: number): [number, number] => {
  const dx = x - BRIDGE.x, dz = z - BRIDGE.z;
  return [dx * BRIDGE.dx + dz * BRIDGE.dz, -dx * BRIDGE.dz + dz * BRIDGE.dx];
};
/** Stones to step on, where the path comes back over the brook. */
export const STONES = (() => {
  const at = brook.at(brook.near(14.6, -30.6).along);
  return [-1.5, -0.75, 0, 0.75, 1.5].map((t, i) => ({ x: at.x + 0.83 * -t + (i % 2) * 0.12, z: at.z + 0.55 * t, r: 0.36, y: at.level + 0.1 }));
})();

/** Height of the bare ground. */
export function ground(x: number, z: number): number {
  let h = 1.25 * noise(x / 34 + 3.1, z / 34 + 7.7) + 0.4 * noise(x / 12 + 9, z / 12 + 1) + 0.07 * noise(x / 2.7, z / 2.7);
  // The woods climb towards the glade, and on all sides far off.
  h += 0.075 * max(0, -z - 17) + 0.05 * max(0, hypot(x, z + 16) - 44) + 0.4 * step(8, 22, z);
  const yard = step(15, 5, hypot(x, z + 1.5));
  h = lerp(h, 0.03 * noise(x / 1.9, z / 1.9), yard);
  const [cx, cz] = toCabin(x, z);
  const edge = max(abs(cx) - CABIN.wide, cz - CABIN.deep - CABIN.porch, -cz - CABIN.deep);
  h = lerp(h, 0.06, step(4.5, 0.6, edge));
  h -= 0.05 * step(0.75, 0.25, trailAt(x, z));
  const b = brook.near(x, z);
  if (b.far < 8.9) {
    const w = breadth(b.along) * (1 + 0.16 * noise(x * 0.9, z * 0.9));
    const bank = b.level + 0.05 + 0.3 * (b.far - w) + 0.1 * noise(x * 1.3, z * 1.3);
    const bed = b.level - 0.24 * (1 - (b.far / w) ** 2) - 0.02;
    h = b.far < w ? bed : lerp(bank, h, step(w * 0.6, w + 3.6, b.far));
  }
  return h;
}

/** Height of what one walks on. */
export function footing(x: number, z: number): number {
  const [along, aside] = onBridge(x, z);
  if (abs(along) < BRIDGE.half + 0.15 && abs(aside) < BRIDGE.wide + 0.1) return deckAt(along);
  const [cx, cz] = toCabin(x, z);
  if (abs(cx) < CABIN.wide + 0.1 && cz > CABIN.deep - 0.1) {
    const out = cz - CABIN.deep - CABIN.porch;
    if (out < 0) return CABIN.floor;
    // Two steps up to the porch, before the door.
    if (abs(cx + 0.2) < 0.85 && out < 0.66) return out < 0.33 ? 0.36 : 0.2;
  }
  for (const s of STONES) if (hypot(x - s.x, z - s.z) < s.r + 0.1) return s.y;
  return ground(x, z);
}
/** The deck of the bridge is a shallow arch from bank to bank. */
const ends = [-1, 1].map((s) => ground(BRIDGE.x + BRIDGE.dx * BRIDGE.half * s, BRIDGE.z + BRIDGE.dz * BRIDGE.half * s) + 0.09);
export const deckAt = (along: number) => {
  const t = clamp(along / BRIDGE.half / 2 + 0.5);
  return lerp(ends[0], ends[1], t) + 0.34 * 4 * t * (1 - t);
};

/* ---------- What stands where ---------- */

export type Kind = 'fir' | 'pine' | 'birch';
export interface Tree { x: number; z: number; y: number; kind: Kind; form: number; size: number; turn: number; tint: number; r: number; lean: number }
export interface Spot { x: number; z: number; y: number; turn: number; size: number; form: number; tint: number }

/** Radius of the trunk at the height of a hand, and of the crown, for a tree of size 1. */
export const GIRTH: Record<Kind, { trunk: number; crown: number; shade: number }> = {
  fir: { trunk: 0.21, crown: 2.7, shade: 0.8 }, pine: { trunk: 0.2, crown: 2.6, shade: 0.45 }, birch: { trunk: 0.13, crown: 2.3, shade: 0.4 },
};
/** The woods reach so far; one can walk not quite to their end. */
export const WOODS = 104;
const MIDDLE = { x: -1, z: -15 };

const tree = (kind: Kind, x: number, z: number, size: number, form: number, turn: number, tint = 0.5, lean = 0): Tree =>
  ({ kind, x, z, y: ground(x, z), size, form, turn, tint, lean, r: GIRTH[kind].trunk * size });

/** The first ones are placed by hand, for the view from the table; the others grow where there is room. */
export const trees: Tree[] = (() => {
  const all = [
    tree('pine', 5.1, -6.3, 1.12, 0, 0.4, 0.5, 0.03), tree('birch', 8.9, -13.2, 1, 0, 1.2, 0.35, 0.05), tree('birch', 9.6, -12.4, 0.86, 1, 4, 0.75, -0.08),
    tree('birch', 4.1, -16.9, 0.9, 1, 2.2, 0.9, 0.03), tree('fir', -10.9, -8.3, 1.06, 0, 2), tree('fir', -1.9, -18.6, 1.16, 1, 5), tree('fir', -4.6, -20.8, 0.95, 0, 1),
    tree('birch', -5.8, -4.2, 0.92, 0, 3, 0.6, -0.05), tree('fir', 12.4, -9.7, 1.1, 0, 0.3), tree('fir', 3.6, -21.6, 1.05, 2, 2.9), tree('fir', 7.6, -5, 0.52, 1, 2),
    tree('pine', -4.4, 4.4, 1.05, 1, 1), tree('fir', 5.6, 3.8, 1, 0, 4), tree('birch', 3.7, 6.2, 1.02, 1, 0.8, 0.8), tree('fir', -0.7, 8.6, 1.12, 1, 3.3), tree('pine', -13.8, -17.5, 1.1, 0, 2.4),
    tree('birch', -11.6, -38, 1, 0, 1, 0.95), tree('birch', 6.2, -41, 1.05, 1, 3, 0.7), tree('birch', -8.6, -47.6, 0.95, 0, 5, 0.85),
  ];
  const roll = dice(41);
  const cells = new Map<number, Tree[]>();
  const key = (x: number, z: number) => floor(x / 6) * 4096 + floor(z / 6);
  const put = (t: Tree) => { const k = key(t.x, t.z); const c = cells.get(k); if (c) c.push(t); else cells.set(k, [t]); };
  all.forEach(put);
  for (let i = 0; i < 12000 && all.length < 900; i++) {
    const r = WOODS * roll() ** 0.68, a = roll() * PI * 2;
    const x = MIDDLE.x + r * cos(a), z = MIDDLE.z + r * sin(a);
    const luck = roll();
    const form = floor(roll() * 3), turn = roll() * PI * 2, tint = roll(), lean = (roll() - 0.5) * 0.07;
    const wet = brook.near(x, z).far;
    // Birches keep to the light: the brook, the glade and the yard.
    const light = exp(-(((hypot(x - GLADE.x, z - GLADE.z) - GLADE.r) / 6) ** 2)) + exp(-((wet / 6) ** 2)) * 0.7;
    const group = noise(x / 17 + 40, z / 17);
    const kind: Kind = luck < 0.06 + light * 0.3 + 0.16 * max(0, group) ? 'birch' : luck > 0.86 - 0.35 * max(0, -group) ? 'pine' : 'fir';
    const size = kind === 'fir' ? 0.62 + 0.6 * roll() : kind === 'pine' ? 0.82 + 0.36 * roll() : 0.7 + 0.4 * roll();
    const [cx, cz] = toCabin(x, z);
    const yard = hypot(x + 0.4, z + 3);
    if (yard < 7.2 || hypot(x - GLADE.x, z - GLADE.z) < GLADE.r + 0.5) continue;
    if (abs(cx) < CABIN.wide + 2.3 && abs(cz - 0.8) < CABIN.deep + 3.4) continue;
    if (wet < breadth(0) + 1 || trailAt(x, z) < 1.25 + size * 0.2) continue;
    // Let the morning in, from ahead on the right, and keep the straight path open to the eye.
    const toSun = (x * 0.68 - z * 0.73) / (hypot(x, z) || 1);
    if (toSun > 0.9 && yard < 34 && roll() < 0.62) continue;
    if (abs(x - 0.4) < 2.3 && z < 0 && z > -30) continue;
    const apart = (kind === 'fir' ? 3 : 2.5) * (0.62 + 0.5 * size) * (r > 48 ? 1.3 : 1);
    let free = true;
    for (let i2 = -1; i2 <= 1 && free; i2++) for (let j = -1; j <= 1 && free; j++) {
      for (const t of cells.get(key(x + i2 * 6, z + j * 6)) ?? []) if (hypot(t.x - x, t.z - z) < apart) { free = false; break; }
    }
    if (!free) continue;
    const t = tree(kind, x, z, size, form, turn, tint, lean);
    all.push(t);
    put(t);
  }
  return all;
})();

/** How much of the sky is seen from the ground, 0 to 1, between the trees and beside the cabin. */
export const OPEN = { size: 192, half: 88 };
export const openness: Float32Array = (() => {
  const { size, half } = OPEN;
  const cover = new Float32Array(size * size);
  const cell = (2 * half) / size;
  for (const t of trees) {
    const { crown, shade } = GIRTH[t.kind];
    const r = crown * t.size * 1.9;
    const i0 = max(0, floor((t.x - r * 1.6 + half) / cell)), i1 = min(size - 1, floor((t.x + r * 1.6 + half) / cell));
    const j0 = max(0, floor((t.z - r * 1.6 + half - MIDDLE.z) / cell)), j1 = min(size - 1, floor((t.z + r * 1.6 + half - MIDDLE.z) / cell));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const d = hypot((i + 0.5) * cell - half - t.x, (j + 0.5) * cell - half + MIDDLE.z - t.z);
      cover[j * size + i] += shade * 0.75 * exp(-((d / r) ** 2) * 1.7);
    }
  }
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const x = (i + 0.5) * cell - half, z = (j + 0.5) * cell - half + MIDDLE.z;
    const [cx, cz] = toCabin(x, z);
    const off = max(abs(cx) - CABIN.wide - 0.3, cz - CABIN.deep - CABIN.porch - 0.2, -cz - CABIN.deep - 0.3);
    cover[j * size + i] = exp(-cover[j * size + i]) * (off < 0 ? lerp(0.5, 0.16, clamp(-off / 1.4)) : lerp(0.55, 1, step(0, 3, off)));
  }
  return cover;
})();
export function openAt(x: number, z: number): number {
  const { size, half } = OPEN;
  const i = clamp(floor(((x + half) / (2 * half)) * size), 0, size - 1), j = clamp(floor(((z + half - MIDDLE.z) / (2 * half)) * size), 0, size - 1);
  return openness[j * size + i];
}
export { MIDDLE };

/** A great trunk that fell across the glade's edge, long ago. */
export const LOG = { x: -7.4, z: -34.8, turn: 0.5, half: 2.6, r: 0.36 };
export const STUMP = { x: 2.7, z: -26.4 };
/** Where wood is split, beside the cabin. */
export const BLOCK = (() => { const [x, z] = fromCabin(4.9, 2.9); return { x, z, r: 0.27 }; })();

const free = (x: number, z: number, room: number) => {
  const [cx, cz] = toCabin(x, z);
  return trailAt(x, z) > 0.62 + room && !(abs(cx) < CABIN.wide + room + 0.25 && cz < CABIN.deep + CABIN.porch + room + 0.2 && cz > -CABIN.deep - room - 0.25)
    && hypot(x, z - 0.4) > 1.7 + room && (abs(onBridge(x, z)[0]) > BRIDGE.half + 0.2 || abs(onBridge(x, z)[1]) > BRIDGE.wide + room);
};
const scatter = (seed: number, count: number, tries: number, reach: number, fits: (x: number, z: number, roll: Dice) => Partial<Spot> | null): Spot[] => {
  const roll = dice(seed);
  const all: Spot[] = [];
  for (let i = 0; i < tries && all.length < count; i++) {
    const r = reach * sqrt(roll()), a = roll() * PI * 2;
    const x = MIDDLE.x + r * cos(a), z = MIDDLE.z + r * sin(a);
    const base = { turn: roll() * PI * 2, size: roll(), form: floor(roll() * 64), tint: roll() };
    const is = fits(x, z, roll);
    if (is) all.push({ x, z, y: ground(x, z), ...base, ...is });
  }
  return all;
};

/** Stones in and beside the brook, and boulders among the trees. */
export const rocks: Spot[] = [
  ...scatter(7, 110, 9000, 60, (x, z, roll) => {
    const b = brook.near(x, z);
    const w = breadth(b.along);
    if (b.far > w + 1.2 || b.far < w * 0.45 || !free(x, z, 0.1)) return null;
    const falls = exp(-(((b.along - brook.near(10.9, -22.4).along) / 3.2) ** 2));
    if (b.far < w * 0.8 && roll() > 0.25 + falls * 0.7) return null;
    return { size: lerp(0.14, 0.42, roll() ** 1.6) * (1 + falls * 0.8) };
  }),
  // The step the water falls over.
  ...[-1.5, -0.95, -0.35, 0.3, 0.9, 1.5].map((t, i): Spot => {
    const at = brook.at(brook.near(10.9, -22.4).along + (i % 2) * 0.35);
    const x = at.x - at.dz * t, z = at.z + at.dx * t;
    return { x, z, y: at.level - (abs(t) < 1 ? 0.42 : 0.2), turn: i * 2.3, size: abs(t) < 1 ? 0.46 : 0.66, form: i * 5, tint: 0.3 };
  }),
  ...scatter(19, 34, 1500, 62, (x, z, roll) => (free(x, z, 1) && brook.near(x, z).far > 3 && hypot(x, z) > 13 && hypot(x - GLADE.x, z - GLADE.z) > 5 && trees.every((t) => hypot(t.x - x, t.z - z) > 0.9) ? { size: lerp(0.45, 1.25, roll() ** 2) } : null)),
];

/** Ferns stand together, in the half shade. */
export const ferns: Spot[] = scatter(23, 1500, 16000, 62, (x, z, roll) => {
  const lush = noise(x / 6.5 + 11, z / 6.5 - 4) + 0.5 * exp(-((brook.near(x, z).far / 5) ** 2)) + 0.35 * step(4, 1.2, trailAt(x, z)) - 0.9 * step(7, 3, hypot(x - GLADE.x, z - GLADE.z)) - 0.5 * step(6, 3.5, hypot(x, z + 1));
  if (lush < 0.02 + roll() * 0.5 || !free(x, z, 0.35) || brook.near(x, z).far < breadth(0) + 0.55) return null;
  return { size: lerp(0.45, 1.2, roll() ** 1.3) };
});
export const saplings: Spot[] = scatter(29, 120, 3000, 60, (x, z, roll) =>
  (free(x, z, 0.9) && brook.near(x, z).far > 2.4 && hypot(x, z + 1) > 5.6 && hypot(x - GLADE.x, z - GLADE.z) > 6 && trees.every((t) => hypot(t.x - x, t.z - z) > 1.1) ? { size: lerp(0.35, 1.25, roll() ** 1.4) } : null));
/** Young spruces are trees as well, though nobody walks into them. */
export const young: Tree[] = saplings.map(({ x, z, size, turn, tint }) => ({ ...tree('fir', x, z, size, 3, turn, tint), r: 0.05 }));
/** Rings of mushrooms by the stump, the log, and at the feet of a few trees. */
export const mushrooms: Spot[] = (() => {
  const roll = dice(31);
  const about = [[STUMP.x, STUMP.z, 0.75], [LOG.x + 1, LOG.z + 0.7, 0.4], [LOG.x - 1.3, LOG.z + 0.2, 0.5], ...trees.filter((t) => t.kind !== 'pine' && trailAt(t.x, t.z) < 2.8 && hypot(t.x, t.z) < 48).filter((_, i) => i % 4 === 0).map((t) => [t.x, t.z, t.r + 0.3])];
  return about.flatMap(([x, z, r]) => {
    const kind = floor(roll() * 2);
    const from = roll() * PI * 2;
    return Array.from({ length: 4 + floor(roll() * 6) }, (_, i): Spot => {
      const a = from + i * 0.42 + roll() * 0.3, far = r + roll() * 0.28;
      const px = x + cos(a) * far, pz = z + sin(a) * far;
      return { x: px, z: pz, y: ground(px, pz), turn: roll() * 7, size: lerp(0.5, 1.25, roll()), form: kind, tint: roll() };
    });
  });
})();

/* ---------- Where one can go ---------- */

/** Things to walk round: x, z, radius. */
export const posts: [x: number, z: number, r: number][] = [
  ...trees.filter((t) => hypot(t.x - MIDDLE.x, t.z - MIDDLE.z) < 54).map((t): [number, number, number] => [t.x, t.z, t.r + 0.26]),
  ...rocks.filter((s) => s.size > 0.4).map((s): [number, number, number] => [s.x, s.z, s.size * 0.75 + 0.22]),
  [0, -0.1, 0.72], [0, 0.9, 0.6],
  [STUMP.x, STUMP.z, 0.8], [BLOCK.x, BLOCK.z, 0.55],
  ...[-1, -0.6, -0.2, 0.2, 0.6, 1].map((t): [number, number, number] => [LOG.x + cos(LOG.turn) * LOG.half * t, LOG.z - sin(LOG.turn) * LOG.half * t, 0.62]),
];
/** As far as the paths are kept. */
export const ROAM = 45;

/** Whether somebody can stand there. */
export function standable(x: number, z: number): boolean {
  if (hypot(x - MIDDLE.x, z - MIDDLE.z) > ROAM) return false;
  for (const [px, pz, r] of posts) if ((x - px) ** 2 + (z - pz) ** 2 < r * r) return false;
  const [cx, cz] = toCabin(x, z);
  const porch = CABIN.deep + CABIN.porch;
  if (abs(cx) < CABIN.wide + 0.55 && cz > -CABIN.deep - 0.5 && cz < porch + 0.28) {
    // Up on the porch, between its rail and the wall; and through the gap in the rail, before the door.
    // Firewood is stacked on one side of the door, books stand on the other.
    const inside = abs(cx) < CABIN.wide - 0.3 && cz > CABIN.deep + (cx < -1.7 || cx > 1.7 ? 0.85 : 0.34) && cz < porch - 0.26;
    const steps = abs(cx + 0.2) < 0.62 && cz > CABIN.deep + 0.34;
    if (!inside && !steps) return false;
  }
  const [along, aside] = onBridge(x, z);
  if (abs(along) < BRIDGE.half + 0.1) {
    if (abs(aside) < BRIDGE.wide - 0.2) return true;
    if (abs(aside) < BRIDGE.wide + 0.24) return false;
  }
  const b = brook.near(x, z);
  if (b.far < breadth(b.along) + 0.12) return STONES.some((s) => hypot(x - s.x, z - s.z) < 0.62);
  return true;
}
