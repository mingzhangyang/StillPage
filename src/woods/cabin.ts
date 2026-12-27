import * as THREE from 'three';
import { card, CELLS } from '../room/growth';
import { AIR, type Air, plain } from './air';
import { BLOCK, BRIDGE, CABIN, clamp, deckAt, dice, fromCabin, ground, lerp, noise } from './land';
import { Mould, shades, V, type V3 } from './shapes';
import { HEAVEN } from './sky';
import type { Mason, Stone } from './stones';
import { DARK, type Finish, Joiner, PALE, PINE } from './timber';

/*
 * The cabin: logs notched into one another at the corners, on a footing of field stones, under
 * a roof of split shakes, with a chimney at the gable and a porch before the door. All of it is
 * joined piece by piece in the cabin's own frame: x along its front, z out of the door.
 */
const { wide, deep, porch, floor } = CABIN;
export const FRAME = new THREE.Matrix4().makeRotationY(CABIN.turn).setPosition(CABIN.x, 0, CABIN.z);
const at = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z);
/** Boards stand upright: their grain runs along y. */
const UPRIGHT = new THREE.Matrix4().makeRotationZ(Math.PI / 2);
const upright = (x: number, y: number, z: number, ry = 0) => at(x, y, z, 0, ry).multiply(UPRIGHT);

const LOG = 0.13, COURSE = 0.232, COURSES = 11;
const RIDGE = { y: 5.02, z: -0.1 };
/** The eaves over the porch, under which the reader sits. */
export const EAVE = { z: deep + porch + 0.57, y: 2.5 };
/** The roof, from the ridge down: in front it reaches out over the porch, less steeply. */
const FRONT = [RIDGE, { z: 2.3, y: 3.25 }, EAVE], BACK = [RIDGE, { z: -3.05, y: 2.7 }];
const EAVES = wide + 0.62;
const roofAt = (z: number) => {
  const line = z > RIDGE.z ? FRONT : BACK;
  for (let i = 1; i < line.length; i++) if (Math.abs(z - line[0].z) <= Math.abs(line[i].z - line[0].z) || i === line.length - 1) {
    return lerp(line[i - 1].y, line[i].y, (z - line[i - 1].z) / (line[i].z - line[i - 1].z));
  }
  return 0;
};

interface Hole { x: number; y: number; w: number; h: number }
const DOOR: Hole = { x: 0, y: floor, w: 0.94, h: 2.02 };
/** Windows, by the wall they are in: the middle of their lower edge. */
export const PANES: { wall: 'front' | 'left' | 'right'; hole: Hole }[] = [
  { wall: 'front', hole: { x: -2.8, y: floor + 0.82, w: 0.86, h: 0.98 } }, { wall: 'front', hole: { x: 2.43, y: floor + 0.82, w: 0.86, h: 0.98 } },
  { wall: 'left', hole: { x: -0.3, y: floor + 0.86, w: 0.84, h: 0.9 } },
];
/** The bookcase stands on the porch, against the wall, between the door and a window. */
export const CASE = { x: -1.3, z: deep + 0.36, wide: 1.06, row: 0.325, rows: 5, deep: 0.27, foot: 0.09, plank: 0.024 };
/** Where a lantern hangs from the beam over the porch, on the left as seen from the table. */
export const HOOK = V(2.93, 1.98, deep + porch - 0.08);
export const CHIMNEY = { x: wide + 0.42, z: -0.35, top: 5.95 };

export function cabin(air: Air, wood: THREE.Material, { pile }: Mason) {
  const group = new THREE.Group();
  group.applyMatrix4(FRAME);
  group.updateMatrixWorld();
  const roll = dice(5);
  const j = new Joiner();

  /* ---------- Walls ---------- */
  const wall = (name: string, from: V3, to: V3, holes: Hole[], odd: boolean) => {
    const long = from.distanceTo(to), way = to.clone().sub(from).normalize();
    for (let i = 0; i < COURSES; i++) {
      const y = floor + 0.02 + LOG * 0.6 + (i + (odd ? 0.5 : 0)) * COURSE;
      const top = roofAt(from.z === to.z ? from.z : 9) - 0.16;
      if (from.z === to.z && y > top) break;
      const over = 0.24 + roll() * 0.07;
      let pieces: [number, number][] = [[-over, long + over]];
      for (const h of holes) {
        if (y < h.y - 0.02 || y > h.y + h.h + 0.02) continue;
        const a = long / 2 + h.x - h.w / 2, b = a + h.w;
        pieces = pieces.flatMap(([s, e]) => (b < s || a > e ? [[s, e]] : [[s, a], [b, e]]) as [number, number][]).filter(([s, e]) => e - s > 0.05);
      }
      const r = LOG * (0.95 + 0.1 * roll()), f: Finish = { tint: roll() < 0.5 ? PINE : [0.55, 0.345, 0.18], grey: 0.34 + 0.25 * roll(), moss: i < 2 ? 0.5 : 0.08 };
      for (const [s, e] of pieces) {
        const n = Math.max(1, Math.round((e - s) / 1.1));
        j.log(Array.from({ length: n + 1 }, (_, k) => from.clone().addScaledVector(way, s + ((e - s) * k) / n).setY(y + 0.012 * noise(k * 1.3 + i * 3, i + s))), r, f, { hug: 0.72 });
      }
    }
    void name;
  };
  const holesOf = (w: string) => PANES.filter((p) => p.wall === w).map((p) => p.hole);
  wall('front', V(-wide, 0, deep), V(wide, 0, deep), [DOOR, ...holesOf('front')], false);
  wall('back', V(-wide, 0, -deep), V(wide, 0, -deep), [], false);
  wall('left', V(-wide, 0, -deep), V(-wide, 0, deep), holesOf('left').map((h) => ({ ...h })), true);
  wall('right', V(wide, 0, -deep), V(wide, 0, deep), [], true);
  // Gables: shorter and shorter up to the ridge.
  for (const s of [-1, 1]) {
    for (let i = COURSES; ; i++) {
      const y = floor + 0.02 + LOG * 0.6 + (i + 0.5) * COURSE;
      if (y > RIDGE.y - 0.3) break;
      let a = RIDGE.z, b = RIDGE.z;
      while (roofAt(a - 0.05) > y + 0.17 && a > -deep) a -= 0.05;
      while (roofAt(b + 0.05) > y + 0.17 && b < deep) b += 0.05;
      j.log([V(s * wide, y, a), V(s * wide, y, (a + b) / 2), V(s * wide, y, b)], LOG, { tint: PINE, grey: 0.4 + 0.2 * roll() }, { hug: 0.72 });
    }
  }
  // Moss and clay between the logs, seen as a dark board just behind their faces.
  const clay: Finish = { tint: [0.25, 0.215, 0.17], grey: 0.6, shade: 0.5 };
  const wallHigh = COURSE * COURSES + 0.1;
  const lining = (x0: number, x1: number, y0: number, y1: number, place: (x: number, y: number) => THREE.Matrix4) => j.board(V(x1 - x0, y1 - y0, 0.09), place((x0 + x1) / 2, (y0 + y1) / 2), clay);
  const lineWall = (half: number, holes: Hole[], place: (x: number, y: number) => THREE.Matrix4) => {
    const cuts = [...holes].sort((a, b) => a.x - b.x);
    let x = -half;
    for (const h of cuts) {
      lining(x, h.x - h.w / 2, floor, floor + wallHigh, place);
      if (h.y > floor) lining(h.x - h.w / 2, h.x + h.w / 2, floor, h.y, place);
      lining(h.x - h.w / 2, h.x + h.w / 2, h.y + h.h, floor + wallHigh, place);
      x = h.x + h.w / 2;
    }
    lining(x, half, floor, floor + wallHigh, place);
  };
  lineWall(wide, [DOOR, ...holesOf('front')], (x, y) => at(x, y, deep));
  lineWall(wide, [], (x, y) => at(x, y, -deep));
  lineWall(deep, holesOf('left'), (x, y) => at(-wide, y, x, 0, -Math.PI / 2));
  lineWall(deep, [], (x, y) => at(wide, y, x, 0, -Math.PI / 2));

  /* ---------- Roof ---------- */
  // Rafters show under the eaves, and boards lie on them.
  const slope = (line: { z: number; y: number }[], rows: (a: { z: number; y: number }, b: { z: number; y: number }, way: number) => void) => {
    for (let i = 1; i < line.length; i++) rows(line[i - 1], line[i], Math.sign(line[i].z - line[0].z));
  };
  for (const line of [FRONT, BACK]) slope(line, (a, b, way) => {
    const long = Math.hypot(b.z - a.z, b.y - a.y), tilt = Math.atan2(a.y - b.y, Math.abs(b.z - a.z)) * way;
    const mid = (x: number, t: number, off: number) => at(x, lerp(a.y, b.y, t) + off * Math.cos(tilt), lerp(a.z, b.z, t) + off * Math.sin(tilt), tilt, 0, 0);
    for (let x = -EAVES + 0.12; x < EAVES; x += 0.94) j.board(V(long, 0.11, 0.075), mid(x, 0.5, -0.12).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2)), { tint: DARK, grey: 0.3, shade: 0.8 });
    const boards = Math.round(long / 0.19);
    for (let k = 0; k < boards; k++) j.board(V(EAVES * 2 - 0.05, 0.022, 0.185), mid(0, (k + 0.5) / boards, -0.052), { tint: [0.5, 0.32, 0.17], grey: 0.25, shade: 0.85 });
    for (const s of [-1, 1]) j.board(V(long + 0.03, 0.2, 0.032), mid(s * (EAVES + 0.005), 0.5, -0.075).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2)), { tint: DARK, grey: 0.45, moss: 0.25 });
  });
  j.log([V(-EAVES - 0.04, RIDGE.y - 0.16, RIDGE.z), V(0, RIDGE.y - 0.16, RIDGE.z), V(EAVES + 0.04, RIDGE.y - 0.16, RIDGE.z)], 0.09, { tint: DARK, grey: 0.4 });

  // Shakes, split by hand: no two are alike.
  const shake = new Joiner();
  const SHOW = 0.205, LONG = 0.5;
  for (const line of [FRONT, BACK]) slope(line, (a, b, way) => {
    const long = Math.hypot(b.z - a.z, b.y - a.y), tilt = Math.atan2(a.y - b.y, Math.abs(b.z - a.z)) * way;
    const rows = Math.round(long / SHOW);
    const last = b === line.at(-1);
    for (let r = 0; r < rows + (last ? 1 : 0); r++) {
      const end = ((r + 1) / rows) * long + 0.03;
      for (let x = -EAVES - 0.02 + roll() * 0.05; x < EAVES;) {
        const w = Math.min(roll.between(0.09, 0.2), EAVES + 0.03 - x);
        if (w < 0.05) break;
        const e = end + roll.between(-0.018, 0.022), t = (e - LONG / 2) / long;
        const c = at(x + w / 2, lerp(a.y, b.y, t), lerp(a.z, b.z, t), tilt, 0, 0).multiply(at(0, 0.012 + roll() * 0.006, 0, way * 0.05, roll.between(-0.012, 0.012), roll.between(-0.02, 0.02))).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2));
        const damp = clamp(0.35 + 0.6 * noise(x * 0.9 + 5, end * 0.9 + (way > 0 ? 0 : 20) + a.z) + 0.25 * (end / long) * (last ? 1 : 0.4));
        shake.board(V(LONG, 0.013 + roll() * 0.006, w - 0.006), c, { tint: roll() < 0.4 ? [0.36, 0.25, 0.165] : roll() < 0.5 ? [0.44, 0.32, 0.215] : [0.3, 0.22, 0.155], grey: roll.between(0.55, 0.95), moss: damp }, 0.002);
        x += w;
      }
    }
  });
  for (let x = -EAVES; x < EAVES; x += 0.42) for (const s of [-1, 1]) {
    shake.board(V(0.46, 0.02, 0.17), at(x + 0.21, RIDGE.y + 0.045, RIDGE.z + s * 0.062, s * 0.72, 0, roll.between(-0.015, 0.015)), { tint: [0.33, 0.235, 0.16], grey: 0.8, moss: 0.55 }, 0.002);
  }

  /* ---------- Porch ---------- */
  const edge = deep + porch;
  for (let x = -wide - 0.12, i = 0; x < wide + 0.12; x += 0.152, i++) {
    const worn = Math.exp(-((x / 0.7) ** 2));
    j.board(V(porch + 0.16, 0.034, 0.146), at(x + 0.075, floor - 0.017 + roll() * 0.003, deep + porch / 2 + 0.05, 0, Math.PI / 2 + roll.between(-0.003, 0.003)), { tint: i % 3 ? [0.52, 0.36, 0.215] : [0.45, 0.31, 0.185], grey: lerp(0.75, 0.3, worn), moss: 0.1 });
  }
  for (const [x, z, long, ry] of [[0, edge + 0.03, wide * 2 + 0.2, 0], [-wide - 0.05, deep + porch / 2, porch, Math.PI / 2], [wide + 0.05, deep + porch / 2, porch, Math.PI / 2]] as const) j.board(V(long, 0.15, 0.06), at(x, floor - 0.11, z, 0, ry), { tint: DARK, grey: 0.5, moss: 0.35 });
  // The steps lead up between the two in the middle; the table looks out between the last two.
  const posts = [-wide + 0.02, -1.28, 1.28, wide - 0.02];
  const beamY = roofAt(edge - 0.08) - 0.29;
  for (const x of posts) {
    j.log([V(x, floor - 0.02, edge - 0.08), V(x + 0.012, floor + 0.9, edge - 0.085), V(x, beamY, edge - 0.08)], (i) => 0.085 - i * 0.006, { tint: PALE, grey: 0.4 }, { sides: 14, uneven: 0.05 });
    // Braces, cut from crooked boughs.
    for (const s of [-1, 1]) {
      if (Math.abs(x + s * 0.4) > wide) continue;
      j.log([V(x + s * 0.05, beamY - 0.52, edge - 0.08), V(x + s * 0.2, beamY - 0.24, edge - 0.08), V(x + s * 0.46, beamY - 0.04, edge - 0.08)], 0.034, { tint: PALE, grey: 0.4 }, { sides: 8 });
    }
  }
  j.log([-EAVES + 0.1, -1.6, 0.6, EAVES - 0.1].map((x, i) => V(x, beamY + 0.06 + (i % 2) * 0.012, edge - 0.08)), 0.095, { tint: PINE, grey: 0.4 }, { sides: 14 });
  // The rail: a bough above, a bough below, and sticks between them.
  const rail = (a: V3, b: V3) => {
    const long = a.distanceTo(b), n = Math.max(2, Math.round(long / 0.7));
    for (const [y, r] of [[0.86, 0.042], [0.16, 0.032]]) j.log(Array.from({ length: n + 1 }, (_, i) => a.clone().lerp(b, i / n).add(V(0, y + 0.018 * noise(i * 2.1 + long, y * 9), 0.01 * noise(i * 1.7, y)))), r, { tint: PALE, grey: 0.45 }, { sides: 9, uneven: 0.08 });
    const sticks = Math.round(long / 0.135);
    for (let i = 0; i < sticks; i++) {
      const p = a.clone().lerp(b, (i + 0.5 + roll.between(-0.16, 0.16)) / sticks), lean = V(roll.between(-0.03, 0.03), 0, roll.between(-0.012, 0.012));
      j.log([p.clone().add(V(0, 0.15, 0)), p.clone().add(V(0, 0.5, 0)).add(lean), p.clone().add(V(0, 0.86, 0))], (k) => 0.0145 - k * 0.0015, { tint: PALE, grey: 0.5 }, { sides: 6, cap: false });
    }
  };
  const y0 = floor;
  rail(V(posts[0], y0, edge - 0.08), V(posts[1], y0, edge - 0.08));
  rail(V(posts[0], y0, deep + 0.18), V(posts[0], y0, edge - 0.1));
  rail(V(posts[3], y0, deep + 0.18), V(posts[3], y0, edge - 0.1));
  // Two steps of split logs.
  for (const [y, z] of [[0.36, edge + 0.165], [0.2, edge + 0.495]]) {
    for (const k of [-1, 1]) j.board(V(1.66, 0.05, 0.155), at(DOOR.x, y - 0.025, z + k * 0.08), { tint: [0.5, 0.35, 0.21], grey: 0.55, moss: 0.25 }, 0.008);
    for (const s of [-1, 1]) j.board(V(0.3, y + 0.1, 0.07), at(DOOR.x + s * 0.68, (y - 0.05) / 2 - 0.05, z, 0, Math.PI / 2), { tint: DARK, grey: 0.5, moss: 0.4 });
  }

  /* ---------- Door ---------- */
  const PAINT: Finish = { tint: [0.13, 0.245, 0.2], grey: 0.18 };
  const TRIM: Finish = { tint: [0.66, 0.5, 0.32], grey: 0.35 };
  {
    const { x, w, h } = DOOR, z = deep + 0.03;
    for (let i = 0; i < 6; i++) j.board(V(h - 0.03, w / 6 - 0.004, 0.045), upright(x - w / 2 + (i + 0.5) * (w / 6), floor + h / 2, z), { ...PAINT, tint: [0.13 + 0.015 * (i % 3), 0.245, 0.2] }, 0.006);
    for (const s of [-1, 1]) j.board(V(h + 0.1, 0.12, 0.24), upright(x + s * (w / 2 + 0.055), floor + h / 2 + 0.03, deep + 0.02), TRIM, 0.008);
    j.board(V(w + 0.36, 0.13, 0.26), at(x, floor + h + 0.075, deep + 0.03), TRIM, 0.01);
    j.board(V(w + 0.1, 0.03, 0.28), at(x, floor + 0.014, deep + 0.05), { tint: PALE, grey: 0.5 });
  }

  /* ---------- Windows ---------- */
  const glass = new Mould({ room: 3 });
  for (const [n, { wall: side, hole: { x, y, w, h } }] of PANES.entries()) {
    const M = side === 'front' ? at(0, 0, deep) : at(side === 'left' ? -wide : wide, 0, 0, 0, side === 'left' ? -Math.PI / 2 : Math.PI / 2);
    const put = (size: V3, where: THREE.Matrix4, f: Finish, worn = 0.006) => j.board(size, M.clone().multiply(where), f, worn);
    for (const s of [-1, 1]) put(V(h + 0.12, 0.1, 0.24), upright(x + s * (w / 2 + 0.045), y + h / 2, 0.03), TRIM);
    put(V(w + 0.34, 0.11, 0.26), at(x, y + h + 0.055, 0.035), TRIM);
    put(V(w + 0.3, 0.06, 0.32), at(x, y - 0.03, 0.06), TRIM);
    for (const [cx, cy, long, up] of [[x, y + 0.03, w, 0], [x, y + h - 0.03, w, 0], [x, y + h / 2, w, 0], [x - w / 2 + 0.03, y + h / 2, h, 1], [x + w / 2 - 0.03, y + h / 2, h, 1], [x, y + h / 2, h, 1]] as const) {
      const thick = cx === x && cy === y + h / 2 ? 0.026 : 0.05;
      put(V(long - 0.002, thick, 0.04), up ? upright(cx, cy, 0.03) : at(cx, cy, 0.031), { tint: [0.7, 0.62, 0.5], grey: 0.15 }, 0.004);
    }
    const first = glass.count;
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) glass.point(V(x + (u - 0.5) * w, y + v * h, 0.022).applyMatrix4(M), V(0, 0, 1).applyMatrix4(new THREE.Matrix4().extractRotation(M)), (u - 0.5) * w, (v - 0.5) * h, { room: [w, h, n] });
    glass.quad(first, first + 1, first + 2, first + 3);
    // Shutters, each with a hole in the shape of a leaf, or so it looks from afar.
    for (const s of [-1, 1]) {
      if (!n) continue; // between the bookcase and the corner there is no room for them
      const cx = x + s * (w / 2 + 0.11 + w / 4);
      for (let i = 0; i < 3; i++) put(V(h + 0.04, w / 6 - 0.004, 0.024), upright(cx + (i - 1) * (w / 6), y + h / 2, 0.165 + 0.004 * (i % 2)), PAINT);
      for (const k of [-1, 1]) put(V(w / 2 - 0.03, 0.06, 0.018), at(cx, y + h / 2 + k * h * 0.33, 0.187), PAINT);
    }
  }

  /* ---------- Flowers under the windows ---------- */
  const flowers = new Mould({ leaf: 3 });
  for (const { hole: { x, y, w } } of PANES.slice(0, 2)) {
    const z = deep + 0.27;
    j.board(V(w + 0.1, 0.15, 0.022), at(x, y - 0.13, z + 0.085), { ...PAINT, grey: 0.35 }).board(V(w + 0.1, 0.15, 0.022), at(x, y - 0.13, z - 0.085), PAINT).board(V(w + 0.06, 0.02, 0.17), at(x, y - 0.075, z), { tint: [0.07, 0.05, 0.035], grey: 0 });
    for (const s of [-1, 1]) j.board(V(0.17, 0.15, 0.022), at(x + s * (w / 2 + 0.04), y - 0.13, z, 0, Math.PI / 2), PAINT);
    for (let i = 0; i < 150; i++) {
      const kind = i % 3, foot = V(x + (roll() - 0.5) * w, y - 0.07, z + (roll() - 0.5) * 0.12);
      const lean = V(roll.between(-0.5, 0.5), kind ? 1 : roll.between(-0.7, 1), roll.between(-0.2, 0.8)).normalize();
      const across = V(roll() - 0.5, 0, roll() - 0.5).cross(lean).normalize();
      if (kind === 0) card(flowers, foot, lean, across, roll.between(0.12, 0.24), roll.between(0.1, 0.18), roll.pick(CELLS.birch), [0.8, 0.5, roll()], 0.4, 2);
      else {
        const tip = foot.clone().addScaledVector(lean, roll.between(0.06, 0.19)), face = lean.clone().add(V(0, 0.2, 0.7)).normalize();
        const a = V(1, 0, 0).addScaledVector(face, -face.x).normalize(), b = face.clone().cross(a);
        const big = roll.between(0.045, 0.065);
        card(flowers, tip.addScaledVector(b, -big / 2), b, a, big, big, kind === 1 ? CELLS.windflower[0] : CELLS.buttercup[0], [1, 0.5, kind === 1 ? 2 : 0.5]);
      }
    }
  }

  /* ---------- Wood for the stove, and where it is split ---------- */
  const billet = (m: THREE.Matrix4, r: number, long: number, f: Finish) => {
    // A quarter of a trunk: bark outside, pale wood where it was split.
    const s = new Joiner();
    s.at.copy(m);
    const from = V(-long / 2, 0, 0), to = V(long / 2, 0, 0);
    s.log([from, V(0, 0, 0), to], r, f, { sides: 5, uneven: 0.14 });
    j.mould.add(s.mould, new THREE.Matrix4());
  };
  for (let row = 0, y = floor; row < 5; row++) {
    const r = 0.062;
    for (let i = 0; i < 9 - (row % 2); i++) {
      const x = -3.4 + r + i * r * 2 + (row % 2) * r;
      billet(at(x, y + r, deep + 0.38, 0, Math.PI / 2 + roll.between(-0.06, 0.06)).multiply(new THREE.Matrix4().makeRotationX(roll() * 7)), r * roll.between(0.9, 1.08), roll.between(0.36, 0.42), { tint: roll() < 0.6 ? PALE : [0.62, 0.44, 0.27], grey: 0.12, shade: 0.8 });
    }
    y += r * 1.76;
  }
  const [bx, bz] = [BLOCK.x, BLOCK.z];
  const inFrame = FRAME.clone().invert();
  const b0 = V(bx, ground(bx, bz), bz).applyMatrix4(inFrame);
  j.log([-0.05, 0.02, 0.2, 0.45].map((h) => b0.clone().add(V(0, h, 0))), (i) => [0.3, 0.285, 0.265, 0.265][i], { tint: [0.6, 0.43, 0.26], grey: 0.35, moss: 0.2 }, { sides: 18 });
  for (let i = 0; i < 9; i++) {
    const a = roll() * 7, d = roll.between(0.42, 0.95), p = b0.clone().add(V(Math.cos(a) * d, 0, Math.sin(a) * d));
    const w = p.clone().applyMatrix4(FRAME);
    p.y = ground(w.x, w.z) + 0.05;
    billet(at(p.x, p.y, p.z, roll() * 7, roll() * 7, roll.between(-0.12, 0.12)), 0.058, 0.38, { tint: PALE, grey: 0.1 });
  }
  // The hatchet, left where the last blow fell.
  const haft = b0.clone().add(V(0.02, 0.45, 0));
  j.log([haft.clone().add(V(-0.05, 0.05, 0)), haft.clone().add(V(0.1, 0.17, 0.01)), haft.clone().add(V(0.24, 0.31, 0.015)), haft.clone().add(V(0.33, 0.42, 0.02))], (i) => [0.013, 0.014, 0.0135, 0.017][i], { tint: [0.68, 0.48, 0.28], grey: 0.05 }, { sides: 9 });

  /* ---------- The bookcase ---------- */
  const { x: cx, z: cz, wide: cw, row, rows, deep: cd, foot, plank } = CASE;
  const oak: Finish = { tint: [0.47, 0.285, 0.15], grey: 0.12 };
  const high = foot + rows * row + plank;
  for (const s of [-1, 1]) j.board(V(high, cd, plank), upright(cx + s * (cw / 2 + plank / 2), floor + high / 2, cz, Math.PI / 2), oak, 0.004);
  for (let i = 0; i <= rows; i++) j.board(V(cw - 0.001, plank, cd - 0.004), at(cx, floor + foot + i * row - plank / 2, cz), oak, 0.004);
  j.board(V(cw + 0.14, 0.03, cd + 0.09), at(cx, floor + high + 0.014, cz + 0.02), oak, 0.006);
  for (let i = 0; i < 7; i++) j.board(V(high - 0.05, cw / 7 - 0.003, 0.012), upright(cx - cw / 2 + (i + 0.5) * (cw / 7), floor + high / 2, cz - cd / 2 + 0.008), { tint: DARK, grey: 0.1, shade: 0.55 });

  // At the bottom of it a crate of kindling, and a few split logs.
  const box: Finish = { tint: [0.6, 0.42, 0.25], grey: 0.25 }, low = floor + foot;
  for (const s of [-1, 1]) for (const y of [0.035, 0.1, 0.165]) j.board(V(0.44, 0.052, 0.01), at(cx - 0.24, low + y, cz + 0.015 + s * 0.1, 0, 0, roll.between(-0.006, 0.006)), box, 0.003);
  for (const s of [-1, 1]) for (const y of [0.035, 0.1, 0.165]) j.board(V(0.2, 0.052, 0.012), upright(cx - 0.24 + s * 0.215, low + y, cz + 0.015, Math.PI / 2).multiply(new THREE.Matrix4().makeRotationZ(Math.PI / 2)), box, 0.003);
  for (let i = 0; i < 16; i++) {
    const x = cx - 0.42 + i * 0.0235, y = low + 0.09 + roll() * 0.05;
    j.log([V(x, y, cz - 0.07 + roll() * 0.12), V(x + roll.between(-0.05, 0.05), y + roll.between(0.09, 0.15), cz - 0.05 + roll() * 0.13)], roll.between(0.007, 0.012), { tint: roll() < 0.5 ? PALE : PINE, grey: 0.1 }, { sides: 6 });
  }
  for (const [x, y, r] of [[0.12, 0.052, 0.05], [0.23, 0.055, 0.054], [0.345, 0.05, 0.049], [0.45, 0.046, 0.045], [0.175, 0.145, 0.048], [0.29, 0.146, 0.05], [0.395, 0.136, 0.044]]) j.log([V(cx + x, low + y, cz - cd / 2 + 0.02), V(cx + x, low + y, cz + cd / 2 - 0.02)], r, { tint: roll() < 0.4 ? PALE : [0.4, 0.27, 0.16], grey: 0.3 }, { sides: 12, uneven: 0.08 });

  /* ---------- Iron ---------- */
  const irons = new Joiner();
  const iron: Finish = { tint: [0.035, 0.032, 0.03], grey: 0 };
  for (const y of [0.32, 1.66]) irons.board(V(0.62, 0.045, 0.008), at(DOOR.x + DOOR.w / 2 - 0.34, floor + y, deep + 0.057), iron, 0.002);
  irons.log([V(DOOR.x - 0.36, floor + 0.93, deep + 0.05), V(DOOR.x - 0.36, floor + 0.95, deep + 0.1), V(DOOR.x - 0.36, floor + 1.08, deep + 0.1), V(DOOR.x - 0.36, floor + 1.1, deep + 0.05)], 0.008, iron, { sides: 7 });
  irons.log([V(HOOK.x, beamY + 0.03, HOOK.z + 0.02), V(HOOK.x, HOOK.y + 0.29, HOOK.z + 0.02)], 0.005, iron, { sides: 5 });
  irons.board(V(0.13, 0.085, 0.03), at(haft.x - 0.085, haft.y + 0.028, haft.z, 0, 0, 0.75), { tint: [0.16, 0.155, 0.15], grey: 0 }, 0.012);
  irons.log([V(0, 0, 0), V(0, 0.001, 0)].map((p) => p.add(V(CHIMNEY.x, CHIMNEY.top + 0.02, CHIMNEY.z))), 0.13, iron, { sides: 12 });

  const beams = j.mesh(wood);
  group.add(shades(beams), shades(shake.mesh(wood)), irons.mesh(wood));

  /* ---------- Stones under it, and the chimney ---------- */
  const masonry: Stone[] = [];
  const bed = (x: number, y: number, z: number, size: number, along: number, turn: number, low: number) => {
    const p = V(x, y, z).applyMatrix4(FRAME);
    masonry.push({ x: p.x, y: p.y, z: p.z, size, turn: CABIN.turn + turn, form: Math.floor(roll() * 5), tint: roll(), moss: 0.42 + 0.18 * roll() - y * 0.06, water: -99, floor: ground(p.x, p.z) - 0.05, low, stretch: V(along, 1, 0.75) });
  };
  const course = (a: V3, b: V3, turn: number) => {
    const long = a.distanceTo(b);
    for (let r = 0; r < 3; r++) for (let s = 0; s < long;) {
      const w = roll.between(0.26, 0.5), p = a.clone().lerp(b, Math.min(1, (s + w / 2) / long));
      bed(p.x, -0.06 + r * 0.19 + roll() * 0.02, p.z, 0.15, w / 0.3 * 1.06, turn, 0.92);
      s += w;
    }
  };
  course(V(-wide, 0, deep), V(-wide, 0, -deep), Math.PI / 2);
  course(V(-wide, 0, -deep), V(wide, 0, -deep), 0);
  course(V(wide, 0, -deep), V(wide, 0, deep), Math.PI / 2);
  for (const x of [-wide + 0.05, -1.28, 1.28, wide - 0.05]) for (let r = 0; r < 2; r++) bed(x, 0.0 + r * 0.22, edge - 0.1, 0.19, 1.2, roll() * 3, 0.85);
  // Broad at its foot where the hearth is, and drawn in above.
  const half = (y: number) => ({ x: lerp(0.46, 0.31, clamp((y - 1.5) / 1)), z: lerp(0.78, 0.36, clamp((y - 1.5) / 1)) });
  for (let y = 0; y < CHIMNEY.top; y += 0.185) {
    const { x: hx, z: hz } = half(y);
    const round = (hx + hz) * 4;
    for (let s = roll() * 0.2; s < round - 0.1;) {
      const w = roll.between(0.2, 0.36);
      let q = s + w / 2, x = -hx, z = -hz, turn = 0;
      if (q < hx * 2) x += q; else if ((q -= hx * 2) < hz * 2) { x = hx; z += q; turn = Math.PI / 2; } else if ((q -= hz * 2) < hx * 2) { x = hx - q; z = hz; } else { q -= hx * 2; x = -hx; z = hz - q; turn = Math.PI / 2; }
      bed(CHIMNEY.x + x * 0.86, y + roll() * 0.02, CHIMNEY.z + z * 0.86, 0.125, w / 0.25 * 1.1, turn, 0.95);
      s += w;
    }
  }
  const core = new Joiner();
  const mortar: Finish = { tint: [0.2, 0.18, 0.15], grey: 0.8, shade: 0.55 };
  core.board(V(0.8, 1.9, 1.4), at(CHIMNEY.x, 0.7, CHIMNEY.z), mortar).board(V(0.52, CHIMNEY.top - 1.5, 0.62), at(CHIMNEY.x, (CHIMNEY.top + 1.4) / 2, CHIMNEY.z), mortar);
  core.board(V(0.84, 0.07, 0.94), at(CHIMNEY.x, CHIMNEY.top - 0.02, CHIMNEY.z), { tint: [0.3, 0.28, 0.25], grey: 1, moss: 0.4 }, 0.015);
  core.board(V(wide * 2, 0.55, 0.1), at(0, 0.2, deep - 0.05), { ...mortar, shade: 0.2 });
  core.board(V(wide * 2, 0.02, deep * 2), at(0, floor, 0), { ...mortar, shade: 0.2 });
  group.add(shades(core.mesh(wood)));

  /* ---------- Behind the glass ---------- */
  const panes = new THREE.Mesh(glass.geometry(), plain(air.now, {
    uniforms: { burning: { value: 0 } },
    vertexShader: 'in vec3 room; out vec3 vWorld, vN, vRoom, vIn; out vec2 vUv; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; vN = mat3(modelMatrix) * normal; vUv = uv; vRoom = room; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: /* glsl */`
      in vec3 vWorld, vN, vRoom; in vec2 vUv; layout(location = 0) out vec4 colour;
      uniform float burning; ${AIR}${HEAVEN}
      void main() {
        vec3 n = normalize(vN), v = normalize(cameraPosition - vWorld), up = vec3(0, 1, 0), side = cross(up, n);
        // Look past the glass into a room: a wall at the back, boards on the floor, a lamp on a table.
        vec3 d = vec3(dot(-v, side), -v.y, dot(v, n));
        const float DEEP = 2.6;
        vec2 p = vUv + vec2(sign(vRoom.z - 0.5) * 0.4, 0.45);
        vec3 far = vec3(1.7, 1.25, DEEP);
        vec3 t = (sign(d) * far - vec3(p, 0.0)) / (d + vec3(1e-5));
        float hit = min(min(abs(t.x), abs(t.y)), DEEP / max(d.z, 1e-3));
        vec3 at = vec3(p, 0.0) + d * hit;
        float boards = 0.75 + 0.25 * step(0.08, fract(at.x * 5.0)) + 0.1 * soft2(at.xy * vec2(9.0, 40.0));
        vec3 wall = vec3(0.42, 0.25, 0.13) * boards;
        if (at.z > DEEP - 0.01) {
          // Shelves with books and jars, and a picture.
          vec2 q = at.xy - vec2(0.55, -0.1);
          if (abs(q.x) < 0.6 && abs(q.y) < 0.75) {
            float row = fract((q.y + 0.75) / 0.3), book = hash21(vec2(floor(q.x * 17.0), floor((q.y + 0.75) / 0.3)));
            wall = row < 0.08 ? vec3(0.25, 0.13, 0.06) : row < 0.55 + 0.3 * book ? mix(vec3(0.3, 0.07, 0.04), mix(vec3(0.07, 0.13, 0.1), vec3(0.4, 0.28, 0.12), step(0.5, fract(book * 7.0))), step(0.4, fract(book * 3.0))) : vec3(0.05, 0.028, 0.015);
          }
        }
        if (abs(at.y) > 1.24) wall *= at.y > 0.0 ? 0.7 : 0.55;
        vec3 lamp = vec3(-0.55, -0.05, 1.7), to = lamp - at;
        float fire = 0.85 + 0.1 * sin(clock * 7.3) * sin(clock * 3.1) + 0.05 * sin(clock * 13.7);
        vec3 warm = vec3(1.0, 0.56, 0.22) * burning;
        vec3 seen = wall * warm * (2.6 / (0.35 + dot(to, to)) + fire * 1.6 / (0.6 + dot(at - vec3(1.6, -1.0, 0.8), at - vec3(1.6, -1.0, 0.8))));
        // The lamp itself, through its shade.
        vec3 o = lamp - vec3(p, 0.0); float near = length(o - d * dot(o, d));
        seen += warm * (5.0 * smoothstep(0.13, 0.08, near) + 0.5 * exp(-near * 5.0));
        seen += wall * skyOn(vWorld, n) * 0.25;
        // Curtains at either side.
        float cloth = smoothstep(0.32, 0.36, abs(vUv.x) / vRoom.x + 0.05 * (vUv.y / vRoom.y) * (vUv.y / vRoom.y) + 0.006 * sin(vUv.y * 9.0));
        float fold = 0.65 + 0.35 * sin(vUv.x * 95.0 + 1.5 * sin(vUv.y * 3.0));
        vec3 linen = vec3(0.72, 0.6, 0.42) * fold * (skyOn(vWorld, n) * 0.5 + sunLight * sunAt(vWorld, n) * max(dot(n, sunWay), 0.0) * 0.5 + warm * 0.42);
        seen = mix(seen, linen, cloth);
        float wave = soft2(vUv * 5.0 + vRoom.z * 9.0) - 0.5;
        vec3 r = reflect(-v, normalize(n + wave * 0.02));
        vec3 mirror = mirrored(r, 0.6);
        float f = 0.05 + 0.95 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
        colour = vec4(mix(seen, mirror, f), 1.0);
      }`,
  }));
  group.add(panes);

  const stonework = shades(pile(masonry, 3, 0.12), true, true);

  /* ---------- Over the brook ---------- */
  const bridge = new Joiner();
  bridge.at.makeRotationY(-Math.atan2(BRIDGE.dz, BRIDGE.dx)).setPosition(BRIDGE.x, 0, BRIDGE.z);
  const B = BRIDGE.half, W = BRIDGE.wide;
  const span = (n: number, y: number, z: number) => Array.from({ length: n + 1 }, (_, i) => { const t = -B - 0.12 + ((2 * B + 0.24) * i) / n; return V(t, deckAt(t) + y, z); });
  for (const s of [-1, 1]) bridge.log(span(8, -0.12, s * 0.42), 0.095, { tint: [0.45, 0.3, 0.175], grey: 0.6, moss: 0.6 }, { sides: 12 });
  const planks = Math.round((2 * B) / 0.158);
  for (let i = 0; i < planks; i++) {
    const t = -B + ((i + 0.5) * 2 * B) / planks, tilt = Math.atan2(deckAt(t + 0.05) - deckAt(t - 0.05), 0.1);
    bridge.board(V(W * 2 + roll.between(0.02, 0.12), 0.036, 0.148), at(t, deckAt(t) - 0.018, roll.between(-0.02, 0.02), 0, 0, tilt).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2 + roll.between(-0.012, 0.012))), { tint: [0.5, 0.35, 0.215], grey: 0.7, moss: 0.42 }, 0.007);
  }
  for (const s of [-1, 1]) {
    const z = s * (W - 0.03);
    for (const t of [-B + 0.1, -B / 3, B / 3, B - 0.1]) bridge.log([V(t, deckAt(t) - 0.2, z), V(t, deckAt(t) + 0.45, z), V(t, deckAt(t) + 0.9, z + s * 0.03)], 0.042, { tint: PALE, grey: 0.6, moss: 0.25 }, { sides: 9, uneven: 0.07 });
    bridge.log(span(8, 0.84, z + s * 0.01), 0.036, { tint: PALE, grey: 0.6, moss: 0.35 }, { sides: 9, uneven: 0.08 });
    bridge.log(span(8, 0.44, z), 0.026, { tint: PALE, grey: 0.6, moss: 0.2 }, { sides: 7, uneven: 0.08 });
  }

  return {
    group, stonework, bridge: shades(bridge.mesh(wood)), flowers: flowers.geometry(),
    /** Light in the windows, 0 to 1. */
    burn(on: number): void { (panes.material as THREE.ShaderMaterial).uniforms.burning.value = on; },
  };
}
export const toWorld = (x: number, y: number, z: number): V3 => { const [a, b] = fromCabin(x, z); return V(a, y, b); };
