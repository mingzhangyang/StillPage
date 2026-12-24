import * as THREE from 'three';
import { AIR, type Air, plain } from './air';
import { ROUGH } from './stones';
import { Mould, stem, V, type V3 } from './shapes';

/* Things made of wood, joined piece by piece: logs, boards and split shakes, each with its own grain. */

type Rgb = readonly [number, number, number];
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

/** One material for everything wooden. */
export function woodwork(air: Air, planks: THREE.Texture, streaks: THREE.Texture): THREE.ShaderMaterial {
  return plain(air.now, {
    defines: { STILL: '' }, uniforms: { planks: { value: planks }, streaks: { value: streaks } },
    vertexShader: `in vec3 tint; in vec4 look; in float shade; out vec3 vWorld, vN, vTint; out vec2 vUv; out float vShade; flat out vec4 vLook;
      void main() { vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; vN = mat3(modelMatrix) * normal; vUv = uv; vTint = tint; vLook = look; vShade = shade; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`
      in vec3 vWorld, vN, vTint; in vec2 vUv; in float vShade; flat in vec4 vLook; layout(location = 0) out vec4 colour;
      uniform sampler2D planks, streaks;
      ${AIR}${ROUGH}
      void main() {
        vec3 n = normalize(gl_FrontFacing ? vN : -vN), c = vTint * vTint * vec3(0.95, 1.0, 1.08);
        float high, seed = vLook.x;
        float spots = soft(vWorld * 3.1) * 0.6 + soft(vWorld * 13.0) * 0.4;
        if (vLook.w > 0.5) {
          vec2 q = vUv - 0.5; float far = length(q) * 2.0, turn = atan(q.y, q.x);
          float ring = 0.5 + 0.5 * sin((far + 0.05 * soft(vec3(turn * 1.5, far * 3.0, seed * 9.0))) * 70.0);
          float crack = smoothstep(0.72, 0.95, soft(vec3(turn * 7.0, far * 1.2, seed * 31.0))) * smoothstep(0.1, 0.5, far);
          c *= mix(0.8, 1.12, ring) * (1.0 - 0.6 * crack) * 1.05;
          high = 1.0 - crack;
        } else {
          vec2 q = vec2(vUv.x * 0.8 + seed * 17.0, vUv.y * 1.6 + seed * 5.3);
          vec3 w = texture(planks, q).rgb;
          float fine = dot(texture(streaks, q * vec2(0.45, 1.4)).rgb, vec3(2.2));
          float grain1 = dot(w, vec3(0.9));
          c *= clamp(0.35 + 0.75 * grain1, 0.0, 1.4) * mix(0.75, 1.2, fine);
          // Dry cracks along the grain.
          float line = soft(vec3(q.x * 2.2, q.y * 60.0, seed * 7.0));
          float crack = smoothstep(0.86, 0.97, line) * smoothstep(0.4, 0.7, soft(vec3(q * vec2(3.0, 9.0), 3.0)));
          c *= 1.0 - 0.7 * crack * (0.3 + vLook.y);
          high = fine;
          n = normalize(n + (soft(vec3(q.x * 3.0, q.y * 75.0, 1.0)) - 0.5) * 0.25 * cross(n, normalize(dFdx(vWorld) * dFdy(vUv.y) - dFdy(vWorld) * dFdx(vUv.y) + 1e-6)));
        }
        // Rain and sun turn it grey, most where they reach it.
        float grey = vLook.y * smoothstep(0.1, 0.8, spots * 0.7 + 0.35 * (n.y * 0.5 + 0.5) + 0.2);
        c = mix(c, vec3(dot(c, vec3(0.38, 0.4, 0.22))) * vec3(1.06, 1.0, 0.92) * 1.15, grey);
        float moss = vLook.z * smoothstep(0.42, 0.66, spots * 0.75 + n.y * 0.25 + (1.0 - high) * 0.12);
        c = mix(c, MOSS * (0.6 + 0.9 * spots), moss);
        colour = vec4(rough(c, vWorld, n, vShade * mix(0.7, 1.0, clamp(high, 0.0, 1.0)), 0.06, moss), 1.0);
      }`,
  });
}
