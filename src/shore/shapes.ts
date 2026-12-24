import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/* Small tools to build things with: boards with worn edges, bent rods, cloth and hulls. */

export type Vec3 = [number, number, number];
export const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

let seed = 41;
/** Always the same chances, so that the bay looks the same every day. */
export const chance = (from = 0, to = 1) => { seed = (seed * 16807) % 2147483647; return from + (seed / 2147483647) * (to - from); };

/** A board with rounded edges, its grain along the longest side and never twice from the same place. */
export function plank(size: Vec3, at: Vec3 = [0, 0, 0], turn: Vec3 = [0, 0, 0], round = 0.004): THREE.BufferGeometry {
  const r = Math.min(round, ...size.map((s) => s / 2.2));
  // Two rings of vertices to a corner: the flat faces stay flat, only the edges turn the light.
  const ticks = size.map((s) => [-s / 2, -s / 2 + r, s / 2 - r, s / 2]);
  const p: number[] = [], n: number[] = [], uv: number[] = [], index: number[] = [];
  const order = [0, 1, 2].sort((a, b) => size[b] - size[a]);
  const shift = [chance(), chance()];
  for (let axis = 0; axis < 3; axis++) for (const side of [-1, 1]) {
    const [a, b] = [(axis + 1) % 3, (axis + 2) % 3];
    const base = p.length / 3;
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
      const q = [0, 0, 0];
      q[axis] = (side * size[axis]) / 2;
      q[a] = ticks[a][i];
      q[b] = ticks[b][j];
      // Drawn in to the inner box and out again by the radius, corners become round.
      const inner = q.map((v, k) => THREE.MathUtils.clamp(v, -size[k] / 2 + r, size[k] / 2 - r));
      const d = V(q[0] - inner[0], q[1] - inner[1], q[2] - inner[2]).normalize();
      p.push(inner[0] + d.x * r, inner[1] + d.y * r, inner[2] + d.z * r);
      n.push(d.x, d.y, d.z);
      const [long, wide] = order.filter((k) => k !== axis);
      uv.push(q[long] / 0.9 + shift[0], q[wide] / 0.9 + shift[1]);
    }
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) {
      const k = base + j * 4 + i;
      if (side > 0) index.push(k, k + 1, k + 5, k, k + 5, k + 4);
      else index.push(k, k + 5, k + 1, k, k + 4, k + 5);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  return g.applyMatrix4(new THREE.Matrix4().compose(V(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), V(1, 1, 1)));
}

/** A surface over a net of points; `at` gives the place for u and v from 0 to 1. */
export function skin(cols: number, rows: number, at: (u: number, v: number) => THREE.Vector3, uv: (u: number, v: number) => [number, number] = (u, v) => [u, v]): THREE.BufferGeometry {
  const p: number[] = [], t: number[] = [], index: number[] = [];
  for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) {
    p.push(...at(c / cols, r / rows).toArray());
    t.push(...uv(c / cols, r / rows));
    if (r && c) {
      const i = r * (cols + 1) + c;
      index.push(i - cols - 2, i - cols - 1, i, i - cols - 2, i, i - 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** Even out the light across the seam of a surface that closes on itself. */
export function closed(g: THREE.BufferGeometry, cols: number, rows: number): THREE.BufferGeometry {
  const n = g.attributes.normal;
  for (let r = 0; r <= rows; r++) {
    const a = r * (cols + 1), b = a + cols;
    const m = V(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize();
    n.setXYZ(a, m.x, m.y, m.z);
    n.setXYZ(b, m.x, m.y, m.z);
  }
  return g;
}

/** A round rod along a line of points, `thick` giving its radius on the way from 0 to 1. */
export function rod(points: THREE.Vector3[], thick: number | ((t: number) => number), steps = 24, sides = 10, tile = 0.9): THREE.BufferGeometry {
  const line = new THREE.CatmullRomCurve3(points);
  const frames = line.computeFrenetFrames(steps, false);
  const long = line.getLength();
  const radius = typeof thick === 'number' ? () => thick : thick;
  return closed(skin(sides, steps, (u, v) => {
    const i = Math.round(v * steps);
    const a = u * Math.PI * 2;
    const r = radius(v);
    return line.getPointAt(v).addScaledVector(frames.normals[i], Math.cos(a) * r).addScaledVector(frames.binormals[i], -Math.sin(a) * r);
  }, (u, v) => [(v * long) / tile, u * Math.max(1, Math.round((radius(0.5) * 6.3) / tile))]), sides, steps);
}

/** Turned on a lathe: [radius, height] from the foot upwards. */
export const turned = (profile: [number, number][], sides = 40) => new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), sides);

/** With corners of its own for every triangle. */
export const apart = (g: THREE.BufferGeometry) => (g.index ? g.toNonIndexed() : g);
export const merge = (parts: THREE.BufferGeometry[]): THREE.BufferGeometry => {
  const flat = parts.some((g) => !g.index) ? parts.map(apart) : parts;
  return mergeGeometries(flat)!;
};
export { mergeVertices };

/** Give every vertex the same value of an attribute, to tell parts apart once they are merged. */
export function mark(g: THREE.BufferGeometry, name: string, size: number, value: number[] | ((i: number, p: THREE.BufferAttribute) => number[])): THREE.BufferGeometry {
  const p = g.attributes.position as THREE.BufferAttribute;
  const all = new Float32Array(p.count * size);
  for (let i = 0; i < p.count; i++) all.set(typeof value === 'function' ? value(i, p) : value, i * size);
  g.setAttribute(name, new THREE.BufferAttribute(all, size));
  return g;
}
