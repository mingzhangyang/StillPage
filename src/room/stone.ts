import * as THREE from 'three';
import { dice, noise } from './chance';
import { V } from './shapes';

/** A boulder: a ball with flat pieces cut off, worn and dented. */
export function boulder(seed: number, fine: number): THREE.BufferGeometry {
  const roll = dice(seed);
  const cuts = Array.from({ length: 9 }, () => ({ n: V(roll() - 0.5, (roll() - 0.5) * 0.9, roll() - 0.5).normalize(), at: roll.between(0.62, 0.95) }));
  const g = new THREE.IcosahedronGeometry(1, fine);
  const at = g.attributes.position, p = V(0, 0, 0);
  const wide = V(roll.between(0.9, 1.25), roll.between(0.6, 0.85), roll.between(0.8, 1.05));
  for (let i = 0; i < at.count; i++) {
    p.fromBufferAttribute(at, i).normalize();
    let r = 1;
    for (const { n, at: d } of cuts) { const c = p.dot(n); if (c > 0.05) r = Math.min(r, d / c); }
    r = r * 0.92 + 0.08 + 0.07 * noise(p.x * 2.3 + seed, p.y * 2.3 + p.z * 1.7) + 0.03 * noise(p.x * 6 + p.z * 4, p.y * 6 + seed);
    p.multiplyScalar(r).multiply(wide);
    at.setXYZ(i, p.x, p.y, p.z);
  }
  // Smooth over the seams between its faces.
  g.deleteAttribute('uv');
  g.deleteAttribute('normal');
  const seen = new Map<string, number>(), index: number[] = [], points: number[] = [];
  for (let i = 0; i < at.count; i++) {
    const key = [at.getX(i), at.getY(i), at.getZ(i)].map((v) => Math.round(v * 1e4)).join();
    let k = seen.get(key);
    if (k === undefined) { k = points.length / 3; seen.set(key, k); points.push(at.getX(i), at.getY(i), at.getZ(i)); }
    index.push(k);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  out.setIndex(index);
  out.computeVertexNormals();
  return out;
}
