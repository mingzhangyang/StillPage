import * as THREE from 'three';
import { PAPER_Y } from './furniture';
import { HALL } from './light';
import type { Grounds } from './walk';

/* The floor of the library: where one can walk, and how to get there. */

const { FLOOR, WALL, FRONT, NAVE, CELL, FIRST, STACKS, BACK } = HALL;
const rad = THREE.MathUtils.degToRad;
const { clamp } = THREE.MathUtils;

type Box = [x0: number, x1: number, z0: number, z1: number];
const FURNITURE: Box[] = [
  [-0.95, 0.95, -0.62, 0.36], // desk
  ...Array.from({ length: STACKS }, (_, i) => [-1, 1].map((s): Box => {
    const z = FIRST - i * CELL;
    return [s > 0 ? NAVE : -WALL, s > 0 ? WALL : -NAVE, z - 0.33, z + 0.33];
  })).flat(),
  [2.9, 3.8, FIRST - 1.5 * CELL - 0.4, FIRST - 1.5 * CELL + 0.45], // armchairs
  [-1, -0.1, BACK, BACK + 1.35],
];

/** Move a point out of the furniture and walls: back to the side it came `from`, or else to the nearest free spot. */
export function keepClear(p: THREE.Vector2, from: THREE.Vector2 | null, r = 0.28): THREE.Vector2 {
  p.x = clamp(p.x, -WALL + 0.35, WALL - 0.35);
  p.y = clamp(p.y, BACK + 0.75, FRONT - 0.3);
  for (const [x0, x1, z0, z1] of FURNITURE) {
    if (p.x <= x0 - r || p.x >= x1 + r || p.y <= z0 - r || p.y >= z1 + r) continue;
    if (!from) {
      const out = [p.x - (x0 - r), x1 + r - p.x, p.y - (z0 - r), z1 + r - p.y];
      const side = out.indexOf(Math.min(...out));
      if (side === 0) p.x = x0 - r;
      else if (side === 1) p.x = x1 + r;
      else if (side === 2) p.y = z0 - r;
      else p.y = z1 + r;
    } else if (from.y >= z1 + r - 0.001) p.y = z1 + r;
    else if (from.y <= z0 - r + 0.001) p.y = z0 - r;
    else if (from.x >= x1 + r - 0.001) p.x = x1 + r;
    else if (from.x <= x0 - r + 0.001) p.x = x0 - r;
    else p.copy(from);
  }
  return p;
}

/* ---------- The way round the furniture: over a grid of 12 cm squares, then pulled straight ---------- */

const GRID = 0.12;
const COLS = Math.floor((WALL * 2) / GRID);
const ROWS = Math.floor((FRONT - BACK) / GRID);
const square = (i: number) => new THREE.Vector2(-WALL + ((i % COLS) + 0.5) * GRID, BACK + (Math.floor(i / COLS) + 0.5) * GRID);
let floor: boolean[] | null = null;

function findWay(start: THREE.Vector2, goal: THREE.Vector2): THREE.Vector2[] {
  const open = (floor ??= Array.from({ length: COLS * ROWS }, (_, i) => {
    const p = square(i);
    return keepClear(p.clone(), null).distanceTo(p) < 0.001;
  }));
  const nearest = (p: THREE.Vector2) => {
    let best = 0;
    let least = Infinity;
    open.forEach((free, i) => {
      if (!free) return;
      const d = square(i).distanceToSquared(p);
      if (d < least) { least = d; best = i; }
    });
    return best;
  };
  const from = nearest(start);
  const to = nearest(goal);
  const came = new Int32Array(open.length).fill(-1);
  const cost = new Float32Array(open.length).fill(Infinity);
  const queue = new Set([from]);
  cost[from] = 0;
  while (queue.size) {
    let at = -1;
    let least = Infinity;
    for (const i of queue) {
      const f = cost[i] + square(i).distanceTo(goal) / GRID;
      if (f < least) { least = f; at = i; }
    }
    if (at === to) break;
    queue.delete(at);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const c = (at % COLS) + dx;
      const r = Math.floor(at / COLS) + dz;
      const next = r * COLS + c;
      if (c < 0 || r < 0 || c >= COLS || r >= ROWS || !open[next]) continue;
      const g = cost[at] + Math.hypot(dx, dz);
      if (g < cost[next] - 1e-4) { cost[next] = g; came[next] = at; queue.add(next); }
    }
  }
  const path = [goal];
  for (let i = to; i !== -1; i = came[i]) path.unshift(square(i));
  path[0] = start;
  const clear = (a: THREE.Vector2, b: THREE.Vector2) => {
    const n = Math.ceil(a.distanceTo(b) / 0.05);
    for (let i = 1; i < n; i++) {
      const p = a.clone().lerp(b, i / n);
      if (keepClear(p.clone(), null, 0.27).distanceTo(p) > 0.001) return false;
    }
    return true;
  };
  const way: THREE.Vector2[] = [];
  for (let i = 0; i < path.length - 1; ) {
    let j = path.length - 1;
    while (j > i + 1 && !clear(path[i], path[j])) j--;
    way.push(path[j]);
    i = j;
  }
  return way;
}

const READING = rad(-61);
/** From the eyes to the page. */
const DISTANCE = 0.61;

export const floorOfHall: Grounds = {
  seat: new THREE.Vector3(0, 0.5, 0.6),
  standing: () => FLOOR + 1.52,
  reading: READING, ahead: -0.32, putting: -0.62,
  bend: [rad(-50), rad(-18)], lowest: -0.45, nod: 0,
  eyes: new THREE.Vector3(0, PAPER_Y + DISTANCE * Math.sin(-READING), DISTANCE * Math.cos(READING)),
  distance: DISTANCE, margin: 1.3,
  // Out from behind the desk.
  out: new THREE.Vector2(0, -1.45), beside: false, risen: (_, z) => z < -0.95,
  keepClear, findWay,
};
