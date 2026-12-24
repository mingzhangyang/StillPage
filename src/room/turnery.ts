import * as THREE from 'three';
import type { Rgb } from './joiner';
import { Mould, stem, V, type V3 } from './shapes';

/* Small smooth things: turned on a wheel, or bent from wire and pipe. */

/** `sheen`: how smooth, how much of a metal, and how much light goes through. */
export const FINE = { tint: 3, sheen: 3 };
export type Make = { tint: Rgb; sheen: Rgb };
export const IRON: Make = { tint: [0.03, 0.029, 0.028], sheen: [0.4, 0.2, 0] }, BRASS: Make = { tint: [0.55, 0.36, 0.13], sheen: [0.6, 1, 0] };

/** Turned on a wheel: radius and height from the bottom up, outside and then inside. */
export function turned(m: Mould, line: [number, number][], at: V3, make: Make | ((i: number) => Make), sides = 36, shape?: (p: V3, a: number, i: number) => void): void {
  const first = m.count, of = typeof make === 'function' ? make : () => make;
  const g: V3[][] = line.map(([r, y], i) => Array.from({ length: sides + 1 }, (_, k) => {
    const a = (k / sides) * Math.PI * 2, p = V(Math.cos(a) * r, y, Math.sin(a) * r);
    shape?.(p, a, i);
    return p;
  }));
  g.forEach((row, i) => row.forEach((p, k) => {
    const up = g[Math.min(i + 1, g.length - 1)][k].clone().sub(g[Math.max(0, i - 1)][k]);
    const a = (k / sides) * Math.PI * 2, out = V(Math.cos(a), 0, Math.sin(a));
    // Square to the outline, whichever way that runs.
    const n = out.clone().multiplyScalar(up.y).add(V(0, -up.dot(out), 0));
    m.point(p.clone().add(at), n.lengthSq() ? n.normalize() : V(0, 1, 0), k / sides, i / g.length, of(i) as unknown as Record<string, number[]>);
    if (i && k) { const c = first + i * (sides + 1) + k, b = c - sides - 1; m.quad(b, b - 1, c - 1, c); }
  }));
}
export const pipe = (m: Mould, path: V3[], r: (i: number) => number, make: Make, sides = 10) => stem(m, path, r, sides, 1, 1, () => make as unknown as Record<string, number[]>);
export const bow = (points: V3[], n: number) => new THREE.CatmullRomCurve3(points).getPoints(n);
