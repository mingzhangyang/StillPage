import * as THREE from 'three';

/* Shapes put together point by point. */

export type V3 = THREE.Vector3;
export const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** Points, faces, and whatever else is known at every point. */
export class Mould {
  readonly at: number[] = [];
  readonly n: number[] = [];
  readonly uv: number[] = [];
  readonly faces: number[] = [];
  readonly more: Record<string, { size: number; data: number[] }> = {};
  constructor(more: Record<string, number> = {}) {
    for (const [name, size] of Object.entries(more)) this.more[name] = { size, data: [] };
  }
  get count(): number { return this.at.length / 3; }
  point(p: V3, n: V3, u: number, v: number, more: Record<string, number[]> = {}): number {
    this.at.push(p.x, p.y, p.z);
    this.n.push(n.x, n.y, n.z);
    this.uv.push(u, v);
    for (const [name, values] of Object.entries(more)) this.more[name].data.push(...values);
    return this.count - 1;
  }
  /** Four corners, going round against the clock. */
  quad(a: number, b: number, c: number, d: number): void { this.faces.push(a, b, c, a, c, d); }
  /** Take in another shape, moved to its place. */
  add(other: Mould, matrix: THREE.Matrix4, change?: (more: Record<string, number[]>, p: V3, n: V3) => void): void {
    const first = this.count;
    const turn = new THREE.Matrix3().getNormalMatrix(matrix);
    const p = V(0, 0, 0), n = V(0, 0, 0);
    for (let i = 0; i < other.count; i++) {
      p.fromArray(other.at, i * 3).applyMatrix4(matrix);
      n.fromArray(other.n, i * 3).applyMatrix3(turn).normalize();
      const more: Record<string, number[]> = {};
      for (const [name, { size, data }] of Object.entries(other.more)) more[name] = data.slice(i * size, (i + 1) * size);
      change?.(more, p, n);
      this.point(p, n, other.uv[i * 2], other.uv[i * 2 + 1], more);
    }
    for (const f of other.faces) this.faces.push(f + first);
  }
  geometry(smooth = false): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.at, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    for (const [name, { size, data }] of Object.entries(this.more)) g.setAttribute(name, new THREE.Float32BufferAttribute(data, size));
    g.setIndex(this.faces);
    if (smooth) g.computeVertexNormals();
    return g;
  }
}

/** A round stem through `path`, with its own thickness at every point. `lobes` may push the wall in and out. */
export function stem(mould: Mould, path: V3[], radius: (i: number, turn: number) => number, sides: number, around: number, perMetre: number, more?: (i: number) => Record<string, number[]>, cap = false): void {
  const first = mould.count;
  let long = 0;
  const side = V(0, 0, 0), out = V(0, 0, 0), along = V(0, 0, 0);
  const across = Math.abs(path[1].clone().sub(path[0]).normalize().y) > 0.8 ? V(1, 0, 0) : V(0, 1, 0);
  path.forEach((p, i) => {
    along.copy(path[Math.min(i + 1, path.length - 1)]).sub(path[Math.max(i - 1, 0)]).normalize();
    side.copy(across).addScaledVector(along, -across.dot(along)).normalize();
    across.copy(side);
    const other = along.clone().cross(side);
    if (i) long += p.distanceTo(path[i - 1]);
    for (let k = 0; k <= sides; k++) {
      const a = (k / sides) * Math.PI * 2;
      out.copy(side).multiplyScalar(Math.cos(a)).addScaledVector(other, Math.sin(a));
      const r = radius(i, a);
      mould.point(p.clone().addScaledVector(out, r), out, (k / sides) * around, long * perMetre, more?.(i));
      if (i && k) {
        const c = first + i * (sides + 1) + k, b = c - sides - 1;
        mould.quad(b - 1, b, c, c - 1);
      }
    }
  });
  if (!cap) return;
  for (const [i, s] of [[0, -1], [path.length - 1, 1]]) {
    along.copy(path[i]).sub(path[i ? i - 1 : 1]).normalize();
    const hub = mould.point(path[i], along, 0.5, 0.5, more?.(i));
    const rim: number[] = [];
    for (let k = 0; k <= sides; k++) {
      const from = first + i * (sides + 1) + k;
      const a = (k / sides) * Math.PI * 2;
      rim.push(mould.point(V(mould.at[from * 3], mould.at[from * 3 + 1], mould.at[from * 3 + 2]), along, 0.5 + Math.cos(a) * 0.5, 0.5 + Math.sin(a) * 0.5, more?.(i)));
    }
    for (let k = 0; k < sides; k++) if (s > 0) mould.faces.push(hub, rim[k], rim[k + 1]); else mould.faces.push(hub, rim[k + 1], rim[k]);
  }
}

/** Let a thing throw shadows: fine ones near by, coarse ones far off. */
export function shades<T extends THREE.Object3D>(o: T, fine = true, coarse = true): T {
  o.traverse((m) => {
    if (!(m instanceof THREE.Mesh)) return;
    m.castShadow = true;
    if (fine) m.layers.enable(1);
    if (coarse) m.layers.enable(2);
  });
  return o;
}
