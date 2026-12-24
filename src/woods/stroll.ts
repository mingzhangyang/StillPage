import * as THREE from 'three';
import { PAPER_Y } from '../room/furniture';
import type { Grounds } from '../room/walk';
import { footing, MIDDLE, ROAM, standable } from './land';
import { TOP } from './table';

/* Where one can walk in the woods, and how to get there round trees, over the bridge and up the steps. */

const CELL = 0.42;
const WIDE = Math.ceil(ROAM / CELL) * 2 + 3;
const cellOf = (x: number, z: number) => {
  const i = Math.round((x - MIDDLE.x) / CELL + WIDE / 2 - 0.5), j = Math.round((z - MIDDLE.z) / CELL + WIDE / 2 - 0.5);
  return j * WIDE + i;
};
const middleOf = (c: number) => new THREE.Vector2(MIDDLE.x + ((c % WIDE) - WIDE / 2 + 0.5) * CELL, MIDDLE.z + (Math.floor(c / WIDE) - WIDE / 2 + 0.5) * CELL);
/** What is known of the ground so far: 0 nothing, 1 free, 2 not. */
const known = new Uint8Array(WIDE * WIDE);
const free = (c: number) => {
  if (!known[c]) { const p = middleOf(c); known[c] = standable(p.x, p.y) ? 1 : 2; }
  return known[c] === 1;
};

function keepClear(p: THREE.Vector2, from: THREE.Vector2 | null): THREE.Vector2 {
  if (standable(p.x, p.y)) return p;
  if (from) {
    // Along what is in the way, as far as that goes.
    const dx = p.x - from.x, dz = p.y - from.y, long = Math.hypot(dx, dz);
    for (const turn of [0.5, -0.5, 1, -1, 1.45, -1.45]) {
      const c = Math.cos(turn), s = Math.sin(turn), k = Math.max(0.2, c);
      const x = from.x + (dx * c - dz * s) * k, z = from.y + (dx * s + dz * c) * k;
      if (long && standable(x, z)) return p.set(x, z);
    }
    return p.copy(from);
  }
  for (let far = 0.15; far < 14; far += 0.15) {
    const n = Math.ceil((far * Math.PI * 2) / 0.3);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, x = p.x + Math.cos(a) * far, z = p.y + Math.sin(a) * far;
      if (standable(x, z)) return p.set(x, z);
    }
  }
  return p.set(OUT.x, OUT.y);
}

const clear = (a: THREE.Vector2, b: THREE.Vector2) => {
  const n = Math.ceil(a.distanceTo(b) / 0.11);
  for (let i = 1; i < n; i++) if (!standable(a.x + ((b.x - a.x) * i) / n, a.y + ((b.y - a.y) * i) / n)) return false;
  return true;
};

/** The shortest way; if there is none, the way to the nearest place that can be reached. */
function findWay(start: THREE.Vector2, goal: THREE.Vector2): THREE.Vector2[] {
  if (clear(start, goal)) return [goal];
  const cost = new Float32Array(WIDE * WIDE).fill(Infinity), came = new Int32Array(WIDE * WIDE).fill(-1);
  const heap: [number, number][] = [];
  const push = (rank: number, c: number) => {
    let i = heap.push([rank, c]) - 1;
    while (i && heap[(i - 1) >> 1][0] > heap[i][0]) { const up = (i - 1) >> 1; [heap[i], heap[up]] = [heap[up], heap[i]]; i = up; }
  };
  const pop = () => {
    const first = heap[0], last = heap.pop()!;
    if (heap.length) {
      heap[0] = last;
      for (let i = 0; ;) {
        let k = i * 2 + 1;
        if (k >= heap.length) break;
        if (k + 1 < heap.length && heap[k + 1][0] < heap[k][0]) k++;
        if (heap[i][0] <= heap[k][0]) break;
        [heap[i], heap[k]] = [heap[k], heap[i]];
        i = k;
      }
    }
    return first;
  };
  const from = cellOf(start.x, start.y), to = cellOf(goal.x, goal.y);
  const far = (c: number) => Math.hypot((c % WIDE) - (to % WIDE), Math.floor(c / WIDE) - Math.floor(to / WIDE));
  cost[from] = 0;
  push(far(from), from);
  let best = from, near = far(from);
  while (heap.length) {
    const [rank, c] = pop();
    const left = far(c);
    if (rank > cost[c] + left + 1e-3) continue;
    if (left < near) { near = left; best = c; }
    if (c === to) break;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const next = c + dz * WIDE + dx, i = (c % WIDE) + dx;
      if ((!dx && !dz) || i < 0 || i >= WIDE || next < 0 || next >= known.length || !free(next)) continue;
      // Not across the corner of something.
      if (dx && dz && !(free(c + dx) && free(c + dz * WIDE))) continue;
      const price = cost[c] + (dx && dz ? Math.SQRT2 : 1);
      if (price < cost[next] - 1e-4) { cost[next] = price; came[next] = c; push(price + far(next), next); }
    }
  }
  const cells: THREE.Vector2[] = [];
  for (let c = best; c >= 0 && c !== from; c = came[c]) cells.unshift(middleOf(c));
  const points = [start, ...cells, ...(best === to ? [goal] : [])], way: THREE.Vector2[] = [];
  for (let i = 0; i < points.length - 1;) {
    let k = points.length - 1;
    while (k > i + 1 && !clear(points[i], points[k])) k = Math.max(i + 1, k - (k - i > 24 ? 8 : 1));
    way.push(points[k]);
    i = k;
  }
  return way.length ? way : [start.clone()];
}

const READING = THREE.MathUtils.degToRad(-61), DISTANCE = 0.61;
/** Beside the chair, on the side away from the cabin. */
const OUT = new THREE.Vector2(0.98, 0.72);

export const paths: Grounds = {
  seat: new THREE.Vector3(0, TOP + 0.5, 0.6),
  standing: (x, z) => footing(x, z) + 1.52,
  reading: READING, ahead: -0.13, putting: -0.62,
  bend: [THREE.MathUtils.degToRad(-50), THREE.MathUtils.degToRad(-20)], lowest: -0.34, nod: 0,
  eyes: new THREE.Vector3(0, TOP + PAPER_Y + DISTANCE * Math.sin(-READING), DISTANCE * Math.cos(READING)),
  distance: DISTANCE, margin: 1.3,
  out: OUT, beside: true, risen: (x, z) => Math.hypot(x, z - 0.75) > 0.86,
  keepClear, findWay,
};
