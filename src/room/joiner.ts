import * as THREE from 'three';
import { Mould, stem, V, type V3 } from './shapes';

/* Things made of wood, joined piece by piece: logs, boards and split shakes, each with its own grain. */

export type Rgb = readonly [number, number, number];
export interface Finish {
  tint?: Rgb;
  /** Grey with age; overgrown; and how much light gets there. */
  grey?: number;
  moss?: number;
  shade?: number;
}
export const PINE: Rgb = [0.62, 0.4, 0.21], DARK: Rgb = [0.3, 0.175, 0.095], PALE: Rgb = [0.78, 0.6, 0.38];

const PARTS = { tint: 3, look: 4, shade: 1 };
export class Joiner {
  readonly mould = new Mould(PARTS);
  private seed = 0;
  readonly at = new THREE.Matrix4();
  private more(f: Finish, cut: number, shade = 1): Record<string, number[]> {
    return { tint: [...(f.tint ?? PINE)], look: [(this.seed * 0.618) % 1, f.grey ?? 0.3, f.moss ?? 0, cut], shade: [(f.shade ?? 1) * shade] };
  }
  /** A board with worn edges; its grain runs along `size.x`. `at` is its middle. */
  board(size: V3, at: THREE.Matrix4 | V3, f: Finish = {}, worn = 0.004): this {
    this.seed++;
    const m = new Mould(PARTS);
    const h = [size.x / 2, size.y / 2, size.z / 2];
    const c = Math.min(worn, h[0] * 0.45, h[1] * 0.45, h[2] * 0.45);
    const id: Record<string, number> = {};
    const s = [1, -1];
    for (const x of s) for (const y of s) for (const z of s) for (const axis of [0, 1, 2]) {
      const p = [x, y, z].map((v, i) => v * (h[i] - (i === axis ? 0 : c)));
      const n = [0, 0, 0];
      n[axis] = [x, y, z][axis];
      const uv = axis === 0 ? [0.5 + p[2] * 3, 0.5 + p[1] * 3] : [p[0], axis === 1 ? p[2] : p[1] + 0.37];
      id[`${x}${y}${z}${axis}`] = m.point(V(p[0], p[1], p[2]), V(n[0], n[1], n[2]), uv[0], uv[1], this.more(f, axis === 0 ? 1 : 0));
    }
    const face = (...keys: string[]) => {
      // Turn it the right way out.
      const ids = keys.map((k) => id[k]);
      const p = ids.map((i) => V(m.at[i * 3], m.at[i * 3 + 1], m.at[i * 3 + 2]));
      const out = p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0])).dot(p.reduce((a, b) => a.clone().add(b)));
      if (out < 0) ids.reverse();
      if (ids.length === 4) m.quad(ids[0], ids[1], ids[2], ids[3]); else m.faces.push(ids[0], ids[1], ids[2]);
    };
    for (const a of s) {
      face(`${a}110`, `${a}1-10`, `${a}-1-10`, `${a}-110`);
      face(`1${a}11`, `1${a}-11`, `-1${a}-11`, `-1${a}11`);
      face(`11${a}2`, `1-1${a}2`, `-1-1${a}2`, `-11${a}2`);
      for (const b of s) {
        face(`${a}${b}10`, `${a}${b}-10`, `${a}${b}-11`, `${a}${b}11`);
        face(`${a}1${b}0`, `${a}-1${b}0`, `${a}-1${b}2`, `${a}1${b}2`);
        face(`1${a}${b}1`, `-1${a}${b}1`, `-1${a}${b}2`, `1${a}${b}2`);
        for (const d of s) face(`${a}${b}${d}0`, `${a}${b}${d}1`, `${a}${b}${d}2`);
      }
    }
    const matrix = at instanceof THREE.Matrix4 ? at : new THREE.Matrix4().makeTranslation(at);
    this.mould.add(m, matrix.clone().premultiply(this.at));
    return this;
  }
  /** A round piece from point to point. `hug`: how dark it is above and below, where the next ones lie. */
  log(path: V3[], radius: number | ((i: number) => number), f: Finish = {}, { sides = 12, hug = 0, cap = true, uneven = 0.035 } = {}): this {
    this.seed++;
    const m = new Mould(PARTS);
    const phase = this.seed * 1.7;
    const r = typeof radius === 'number' ? () => radius : radius;
    stem(m, path, (i, a) => r(i) * (1 + uneven * (Math.cos(a * 2 + phase + i * 0.7) + 0.6 * Math.cos(a * 3 - i + phase))), sides, r(0) * 6, 1, () => this.more(f, 0), cap);
    // The grain runs along; turn the picture.
    const wall = path.length * (sides + 1);
    for (let i = 0; i < m.count; i++) {
      if (i < wall) [m.uv[i * 2], m.uv[i * 2 + 1]] = [m.uv[i * 2 + 1], m.uv[i * 2]];
      else m.more.look.data[i * 4 + 3] = 1;
      if (hug) m.more.shade.data[i] *= 1 - hug * Math.abs(m.n[i * 3 + 1]) ** 2.5;
    }
    this.mould.add(m, this.at);
    return this;
  }
  mesh(material: THREE.Material): THREE.Mesh { return new THREE.Mesh(this.mould.geometry(), material); }
}
