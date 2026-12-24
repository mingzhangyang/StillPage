import * as THREE from 'three';
import type { Grounds } from '../room/walk';
import { BASKET, BOOK, LEVEL, POLE, TABLE } from './camp';
import { ground, REACH, waterline } from './coast';
import { trunks } from './palm';
import { inTheWay } from './things';

/* Where one can walk along the bay, and how to get past what stands there. */

/** How far one may wade out, and climb up the dunes, from the waterline. */
const WADE = 2.6;
const CLIMB = 40;
const WIDE = 0.28;

type Round = [x: number, z: number, r: number];
/** All that one cannot walk through. */
export const things: Round[] = [
  ...[-1.35, -0.8, -0.25, 0.35, 0.9].map((z): Round => [0, z, 0.44]),
  [TABLE.x, TABLE.z, 0.4], [POLE.x, POLE.z, 0.08], [BASKET.x, BASKET.z, 0.24], [BASKET.x + 0.3, BASKET.z + 0.15, 0.2],
  ...trunks, ...inTheWay,
];

function keepClear(p: THREE.Vector2, from: THREE.Vector2 | null): THREE.Vector2 {
  // Pushed out of one thing one may end up in the next.
  for (let again = 0; again < 4; again++) {
    p.x = THREE.MathUtils.clamp(p.x, -REACH, REACH);
    p.y = THREE.MathUtils.clamp(p.y, waterline(p.x) - WADE, waterline(p.x) + CLIMB);
    let free = true;
    for (const [x, z, r] of things) {
      const away = Math.hypot(p.x - x, p.y - z), least = r + WIDE;
      if (away >= least - 1e-4) continue;
      free = false;
      if (away < 1e-3) p.x += 0.01;
      const k = least / Math.max(away, 1e-3);
      p.set(x + (p.x - x) * k, z + (p.y - z) * k);
    }
    if (free) return p;
  }
  return from ? p.copy(from) : p;
}

const clear = (a: THREE.Vector2, b: THREE.Vector2) => {
  const dx = b.x - a.x, dz = b.y - a.y, long = dx * dx + dz * dz;
  for (const [x, z, r] of things) {
    const t = long ? THREE.MathUtils.clamp(((x - a.x) * dx + (z - a.y) * dz) / long, 0, 1) : 0;
    if (Math.hypot(a.x + dx * t - x, a.y + dz * t - z) < r + WIDE - 0.02) return false;
  }
  return true;
};

/** Straight on if possible, or else by the shortest way along points round about the things in between. */
function findWay(start: THREE.Vector2, goal: THREE.Vector2): THREE.Vector2[] {
  if (clear(start, goal)) return [goal];
  const middle = start.clone().add(goal).multiplyScalar(0.5), near = start.distanceTo(goal) / 2 + 4;
  const nodes = [start, goal];
  for (const [x, z, r] of things) {
    if (Math.hypot(x - middle.x, z - middle.y) > near + r) continue;
    for (let i = 0; i < 8; i++) {
      const a = (i + 0.5) * (Math.PI / 4), p = new THREE.Vector2(x + Math.cos(a) * (r + WIDE) * 1.13, z + Math.sin(a) * (r + WIDE) * 1.13);
      if (keepClear(p.clone(), null).distanceTo(p) < 0.001) nodes.push(p);
    }
  }
  const cost = nodes.map((_, i) => (i ? Infinity : 0)), came = nodes.map(() => -1), left = new Set(nodes.keys());
  while (left.size) {
    let at = -1;
    for (const i of left) if (at < 0 || cost[i] < cost[at]) at = i;
    if (at === 1 || cost[at] === Infinity) break;
    left.delete(at);
    for (const i of left) {
      const c = cost[at] + nodes[at].distanceTo(nodes[i]);
      if (c < cost[i] && clear(nodes[at], nodes[i])) { cost[i] = c; came[i] = at; }
    }
  }
  if (came[1] < 0) return [start.clone()]; // there is no way: stay
  const way: THREE.Vector2[] = [];
  for (let i = 1; i > 0; i = came[i]) way.unshift(nodes[i]);
  return way;
}

const EYES = new THREE.Vector3(0, 0.195, 0.408);

export const sands: Grounds = {
  seat: new THREE.Vector3(0, LEVEL + 1.08, 0.75),
  // Wading, the water comes up to the knees and no further.
  standing: (x, z) => Math.max(ground(x, z), -0.45) + 1.52,
  // Over the page, the horizon stays in sight.
  reading: -0.5, ahead: -0.045, putting: -0.23,
  bend: [-0.42, -0.24], lowest: -0.22, nod: 0.15,
  eyes: BOOK.clone().add(EYES), distance: EYES.length(), margin: 1.5,
  // Over the side, between the table and the back of the lounger.
  out: new THREE.Vector2(-0.8, 0.42), beside: true, risen: (x) => Math.abs(x) > 0.66,
  keepClear, findWay,
};
