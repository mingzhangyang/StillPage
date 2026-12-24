import * as THREE from 'three';
import { AIR, type Air, plain } from './air';
import { TILT } from './ground';
import { brook, dice, ground, LOG, noise, rocks, STONES, STUMP } from './land';
import type { Pictures } from './pictures';
import { Mould, shades, stem, V } from './shapes';

/* Stones under moss, stones in the brook, a fallen trunk and the stump of another. */

/** A boulder: a ball with flat pieces cut off, worn and dented. */
function boulder(seed: number, fine: number): THREE.BufferGeometry {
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

export const ROUGH = /* glsl */`
float hash(vec3 q) { q = fract(q * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float soft(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
/** Light on something rough, that may be wet or mossy. */
vec3 rough(vec3 c, vec3 p, vec3 n, float dark, float wet, float moss) {
  vec3 v = normalize(cameraPosition - p);
  float toSun = max(dot(n, sunWay), 0.0);
  float s = toSun > 0.0 ? sunAt(p, n) : 0.0;
  vec3 l = c * (sunLight * s * toSun + skyOn(p, n) * dark + lampsOn(p, n));
  float edge = pow(1.0 - max(dot(n, v), 0.0), 5.0);
  l += (0.03 + 0.5 * edge) * mix(0.1, 1.0, wet) * (1.0 - moss) * (mix(rimLight, skyLight, 0.5) * openTo(p) * dark + sunLight * s * toSun * mix(0.6, 8.0, wet) * pow(max(dot(n, normalize(v + sunWay)), 0.0), mix(12.0, 70.0, wet)));
  // The tips of moss catch the light from behind.
  return l + vec3(0.12, 0.16, 0.03) * moss * (sunLight * s * 0.3 + skyLight * 0.25 * dark) * pow(1.0 - max(dot(n, v), 0.0), 2.5);
}
const vec3 MOSS = vec3(0.075, 0.1, 0.02);
`;

export interface Stone { x: number; y: number; z: number; size: number; turn: number; form: number; tint: number; moss: number; water: number; floor: number; low: number; stretch?: THREE.Vector3 }
/** Stones, and masonry: `pile` puts together as many as are wanted. */
export function mason(air: Air, pics: Pictures) {
  const stone = plain(air.now, {
    uniforms: { rock: { value: pics.rock }, relief: { value: pics.rockRelief } },
    vertexShader: 'in vec4 look; out vec3 vWorld, vN, vL; flat out vec4 vLook; void main() { vec4 w = instanceMatrix * vec4(position, 1.0); vWorld = w.xyz; vL = position; mat3 m = mat3(instanceMatrix); vN = m * (normal / vec3(dot(m[0], m[0]), dot(m[1], m[1]), dot(m[2], m[2]))); vLook = look; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: /* glsl */`
      in vec3 vWorld, vN, vL; flat in vec4 vLook; layout(location = 0) out vec4 colour;
      uniform sampler2D rock, relief;
      ${AIR}${ROUGH}
      void main() {
        vec3 n = normalize(vN), k = pow(abs(n), vec3(5.0)); k /= k.x + k.y + k.z;
        vec3 q = vWorld * 0.85 + vLook.x * 3.0;
        vec3 c = texture(rock, q.zy).rgb * k.x + texture(rock, q.xz).rgb * k.y + texture(rock, q.xy).rgb * k.z;
        vec3 rx = texture(relief, q.zy).rgb, ry = texture(relief, q.xz).rgb, rz = texture(relief, q.xy).rgb;
        float high = rx.b * k.x + ry.b * k.y + rz.b * k.z;
        vec3 bump = vec3(0.0, rx.g - 0.5, rx.r - 0.5) * k.x + vec3(ry.r - 0.5, 0.0, ry.g - 0.5) * k.y + vec3(rz.r - 0.5, rz.g - 0.5, 0.0) * k.z;
        vec3 m = normalize(n - bump * 2.2);
        c *= mix(vec3(0.8, 0.82, 0.86), vec3(1.1, 1.0, 0.88), vLook.x);
        float spots = soft(vWorld * 5.0) * 0.6 + soft(vWorld * 17.0) * 0.4;
        // vLook: tone, how mossy, height of the water, height of the ground
        float moss = smoothstep(0.42, 0.62, n.y * 0.45 + spots * 0.55 + (high - 0.5) * 0.25 - (1.0 - vLook.y)) * smoothstep(0.05, 0.25, vWorld.y - vLook.z);
        c = mix(c, MOSS * (0.6 + 0.9 * spots), moss);
        float wet = smoothstep(0.16, 0.02, vWorld.y - vLook.z + (spots - 0.5) * 0.12);
        c *= mix(1.0, 0.45, wet);
        float dark = mix(0.5, 1.0, smoothstep(0.15, 0.6, high)) * mix(0.45, 1.0, smoothstep(-0.05, 0.3, vWorld.y - vLook.w));
        colour = vec4(rough(c, vWorld, normalize(mix(m, n, moss * 0.5)), dark, wet, moss), 1.0);
      }`,
  });
  const SHAPES = 5;
  const pile = (all: Stone[], fine: number, tilt = 0.2): THREE.Group => {
    const group = new THREE.Group();
    const roll = dice(all.length);
    for (let form = 0; form < SHAPES; form++) {
      const mine = all.filter((s) => s.form % SHAPES === form);
      if (!mine.length) continue;
      const g = boulder(60 + form, fine);
      const look = new THREE.InstancedBufferAttribute(new Float32Array(mine.length * 4), 4);
      g.setAttribute('look', look);
      const mesh = new THREE.InstancedMesh(g, stone, mine.length);
      mine.forEach((s, i) => {
        const lean = tilt * s.low ** 3;
        const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(roll.between(-lean, lean), s.turn, roll.between(-lean, lean), 'YXZ'));
        const size = V(s.size, s.size * s.low, s.size);
        if (s.stretch) size.multiply(s.stretch);
        mesh.setMatrixAt(i, new THREE.Matrix4().compose(V(s.x, s.y, s.z), q, size));
        look.setXYZW(i, s.tint, s.moss, s.water, s.floor);
      });
      mesh.frustumCulled = false;
      group.add(mesh);
    }
    return group;
  };
  return { stone, pile };
}
export type Mason = ReturnType<typeof mason>;

export function stones(air: Air, pics: Pictures, { pile }: Mason): THREE.Group {
  const group = new THREE.Group();
  const roll = dice(4);
  const all = [
    ...rocks.map((s) => {
      const b = brook.near(s.x, s.z);
      const wet = b.far < 3;
      return { ...s, y: s.y + s.size * (wet ? 0.12 : 0.18), moss: wet ? 0.72 : 0.9 + s.tint * 0.12, water: b.far < 3 ? b.level : -99, floor: ground(s.x, s.z), low: 1 };
    }),
    ...STONES.map((s, i) => ({ x: s.x, z: s.z, y: s.y - 0.2, size: s.r * 1.15, turn: i * 1.9, form: i, tint: 0.4 + i * 0.1, moss: 0.35, water: s.y - 0.1, floor: s.y - 0.4, low: 0.62 })),
  ];
  group.add(shades(pile(all, 7), true, false));

  /* Dead wood. */
  const dead = plain(air.now, {
    uniforms: { bark: { value: pics.bark }, relief: { value: pics.barkRelief } }, side: THREE.DoubleSide,
    vertexShader: 'in float cut; out vec3 vWorld, vN; out vec2 vUv; out float vCut; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; vN = mat3(modelMatrix) * normal; vUv = uv; vCut = cut; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: /* glsl */`
      in vec3 vWorld, vN; in vec2 vUv; in float vCut; layout(location = 0) out vec4 colour;
      uniform mediump sampler2DArray bark, relief;
      ${AIR}${ROUGH}${TILT}
      void main() {
        vec3 n = normalize(gl_FrontFacing ? vN : -vN), c, r;
        float spots = soft(vWorld * 4.0) * 0.55 + soft(vWorld * 15.0) * 0.45;
        if (vCut > 0.5) {
          // Rings, grey with age, and torn by the frost.
          vec2 q = vUv - 0.5; float far = length(q) * 2.0, turn = atan(q.y, q.x);
          float ring = 0.5 + 0.5 * sin((far + 0.04 * soft(vec3(turn * 2.0, far * 3.0, 1.0))) * 95.0);
          float crack = smoothstep(0.75, 0.95, soft(vec3(turn * 9.0, far * 1.5, 7.0))) * smoothstep(0.15, 0.5, far);
          c = mix(vec3(0.24, 0.17, 0.11), vec3(0.36, 0.28, 0.19), ring * 0.6 + spots * 0.4) * (1.0 - 0.75 * crack) * (far > 0.93 ? 0.4 : 1.0);
          r = vec3(0.5, 0.5, 0.5);
        } else {
          c = texture(bark, vec3(vUv, 0.0)).rgb * 0.8; r = texture(relief, vec3(vUv, 0.0)).rgb;
          n = tilted(n, vWorld, vUv, (r.rg - 0.5) * -2.4);
        }
        float moss = smoothstep(0.4, 0.6, n.y * 0.42 + spots * 0.62 + (r.b - 0.5) * 0.3 - vCut * 0.22);
        c = mix(c, MOSS * (0.6 + 0.9 * spots), moss);
        colour = vec4(rough(c, vWorld, n, mix(0.45, 1.0, smoothstep(0.1, 0.6, r.b)), 0.0, moss), 1.0);
      }`,
  });
  const trunk = (path: THREE.Vector3[], radius: (i: number, a: number) => number, cap = true) => {
    const m = new Mould({ cut: 1 });
    const sides = 18;
    stem(m, path, radius, sides, 2, 0.75, () => ({ cut: [0] }), cap);
    if (cap) for (let i = path.length * (sides + 1); i < m.count; i++) m.more.cut.data[i] = 1;
    return m;
  };
  const wave = roll() * 7;
  const along = V(Math.cos(LOG.turn), 0, -Math.sin(LOG.turn));
  const lie = [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1].map((t) => {
    const p = V(LOG.x, 0, LOG.z).addScaledVector(along, t * LOG.half);
    return p.setY(ground(p.x, p.z) + LOG.r * (0.72 - 0.06 * t));
  });
  const log = trunk(lie, (i, a) => LOG.r * (1.06 - 0.028 * i) * (1 + 0.05 * Math.cos(a * 3 + wave + i * 0.4) + 0.03 * Math.cos(a * 7 + i)));
  const g0 = ground(STUMP.x, STUMP.z);
  const hs = [-0.25, 0, 0.1, 0.24, 0.42, 0.5];
  const stump = trunk(hs.map((h) => V(STUMP.x + h * 0.04, g0 + h, STUMP.z)), (i, a) => 0.36 * (1 + Math.exp(-Math.max(0, hs[i]) / 0.16) * (0.4 + 0.4 * Math.cos(a * 5 + 1))) * (1 + 0.04 * Math.cos(a * 3)));
  for (const m of [log, stump]) group.add(shades(new THREE.Mesh(m.geometry(), dead)));
  // Stubs of its limbs.
  for (let i = 0; i < 7; i++) {
    const t = roll.between(0.1, 0.95), foot = lie[0].clone().lerp(lie.at(-1)!, t), a = roll.between(-1.2, 1.2);
    const way = V(0, 1, 0).multiplyScalar(Math.cos(a)).addScaledVector(along.clone().cross(V(0, 1, 0)), Math.sin(a)).addScaledVector(along, 0.4).normalize();
    const long = LOG.r + roll.between(0.06, 0.4);
    group.add(shades(new THREE.Mesh(trunk([foot, foot.clone().addScaledVector(way, long * 0.6), foot.clone().addScaledVector(way, long)], (k) => 0.035 - k * 0.006).geometry(), dead)));
  }
  return group;
}
