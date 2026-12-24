import * as THREE from 'three';
import { ground } from './coast';
import type { Matters } from './matter';
import { chance, mark, merge, rod, V } from './shapes';

/*
 * Coconut palms and the grass on the dunes, leaflet by leaflet. A frond is a rib that rises from
 * the crown and sinks under its own weight, with some seventy leaflets hanging from either side;
 * all of it sways, the more so the farther it is from the trunk.
 */

const SWAY = `
attribute vec4 sway; // how far it gives, its own rhythm, and which way is out
uniform float clock; uniform float wind;
vec3 swayed(vec3 p) {
  float gust = 0.6 + 0.4 * sin(clock * 0.31 + sway.y * 0.2) * sin(clock * 0.17 + 1.0);
  float a = clock * 1.15 + sway.y, b = clock * 2.7 + sway.y * 1.9 + p.x * 0.8;
  float give = sway.x * wind * gust;
  p.y += give * (0.055 * sin(a) + 0.018 * sin(b));
  p.xz += vec2(-0.05, 0.075) * give * (0.8 + 0.6 * sin(a * 0.73 + 0.6)) + vec2(-sway.w, sway.z) * give * 0.022 * sin(b * 1.31);
  return p;
}`;

/** One frond, its foot at the origin and its rib first going out along +x. */
function frond(rise: number, long: number, detail: number): THREE.BufferGeometry {
  // The rib: it starts at the angle `rise` and bends down, faster towards the tip.
  const ribs: THREE.Vector3[] = [V(0, 0, 0)];
  const ways: THREE.Vector3[] = [];
  const steps = 28;
  const side = chance(-0.22, 0.22);
  const heavy = chance(1.25, 1.75);
  for (let i = 0; i < steps; i++) {
    const t = i / steps;
    const angle = rise - heavy * t ** 1.35 * (0.75 + 0.25 * Math.cos(rise)) - 0.1 * t;
    const way = V(Math.cos(angle), Math.sin(angle), side * t).normalize();
    ways.push(way);
    ribs.push(ribs.at(-1)!.clone().addScaledVector(way, long / steps));
  }
  ways.push(ways.at(-1)!);
  const at = (t: number) => { const f = Math.min(t, 0.9999) * steps, i = Math.floor(f); return ribs[i].clone().lerp(ribs[i + 1], f - i); };
  const p: number[] = [], n: number[] = [], tone: number[] = [], sway: number[] = [], index: number[] = [];
  const beat = chance(0, 6.3);
  const put = (q: THREE.Vector3, m: THREE.Vector3, t: number, l: number, shade: number) => {
    p.push(q.x, q.y, q.z);
    n.push(m.x, m.y, m.z);
    tone.push(shade, l, t);
    sway.push(t ** 1.6 * 4.2 + l * 0.9, beat + t * 1.4, 1, 0);
  };
  // The rib itself, three-sided.
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, r = 0.034 * (1 - t) ** 0.8 + 0.004;
    const out = V(0, 0, 1);
    const up = out.clone().cross(ways[i]).normalize();
    for (const [a, b] of [[-1, 0.3], [1, 0.3], [0, -0.9]]) put(ribs[i].clone().addScaledVector(out, a * r * (1 + 1.6 * Math.max(0, 0.12 - t) * 8)).addScaledVector(up, b * r), out.clone().multiplyScalar(a).addScaledVector(up, b).normalize(), t, 0, -1);
    if (i) for (let k = 0; k < 3; k++) { const a = (i - 1) * 3 + k, b = (i - 1) * 3 + ((k + 1) % 3); index.push(a, a + 3, b, b, a + 3, b + 3); }
  }
  const pairs = Math.round(72 * detail);
  for (let i = 0; i < pairs; i++) for (const s of [-1, 1]) {
    const t = 0.13 + 0.87 * ((i + (s > 0 ? 0.5 : 0) + chance(-0.25, 0.25)) / pairs);
    if (t >= 1 || chance() < 0.025) continue;
    const foot = at(t);
    const way = ways[Math.min(Math.floor(t * steps), steps)];
    const out = V(0, 0, s);
    const up = V(0, 0, 1).cross(way).normalize();
    // Long in the middle, short at both ends; swept forward the more, the nearer the tip.
    const reach = 1.02 * Math.sin(Math.PI * (0.14 + 0.8 * t ** 0.8)) ** 0.75 * chance(0.86, 1.08) * (long / 4.6);
    const wide = (0.029 / Math.sqrt(detail)) * (0.7 + 0.5 * Math.sin(Math.PI * t));
    const sweep = 0.42 + 0.75 * t ** 2.2 + chance(-0.06, 0.06);
    const dir = out.clone().multiplyScalar(Math.cos(sweep)).addScaledVector(way, Math.sin(sweep)).addScaledVector(up, 0.32 - 0.1 * t);
    const hang = chance(0.75, 1.3) * (0.62 + 0.5 * t);
    const shade = chance(0.0, 1);
    const base = p.length / 3;
    const joints = detail > 0.6 ? 4 : 3;
    const q = foot.clone();
    const d = dir.clone().normalize();
    for (let j = 0; j <= joints; j++) {
      const l = j / joints;
      const across = way.clone().addScaledVector(d, -way.dot(d)).normalize();
      const w = wide * (j === 0 ? 0.5 : j === joints ? 0 : 1 - 0.55 * l * l);
      const normal = across.clone().cross(d).multiplyScalar(s).normalize();
      if (normal.y < 0) normal.negate();
      // A little V along the middle: the two halves catch the light one after the other.
      put(q.clone().addScaledVector(across, w), normal.clone().addScaledVector(across, 0.45).normalize(), t, l, shade);
      if (j < joints) put(q.clone().addScaledVector(across, -w), normal.clone().addScaledVector(across, -0.45).normalize(), t, l, shade);
      q.addScaledVector(d, reach / joints);
      d.y -= hang * (0.28 + 0.75 * l) * (1.6 / joints);
      d.normalize();
    }
    for (let j = 0; j < joints - 1; j++) { const a = base + j * 2; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const a = base + (joints - 1) * 2;
    index.push(a, a + 1, a + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  g.setAttribute('tone', new THREE.Float32BufferAttribute(tone, 3));
  g.setAttribute('sway', new THREE.Float32BufferAttribute(sway, 4));
  g.setIndex(index);
  return g;
}

export interface Palm { x: number; z: number; tall: number; /** Where the trunk leans to, in metres. */ lean: [number, number]; detail: number }

/** Where the palms of this bay stand. */
export const PALMS: Palm[] = [
  { x: -5.4, z: -2.6, tall: 7.2, lean: [2.2, -4.2], detail: 1 }, { x: -7.8, z: -0.6, tall: 5.4, lean: [-1.4, -2.2], detail: 1 },
  { x: 8.8, z: 2.4, tall: 8.2, lean: [-1.2, -3.6], detail: 1 }, { x: 11.6, z: 1.4, tall: 6, lean: [2.6, -2.4], detail: 0.55 },
  { x: -25, z: -4, tall: 8, lean: [1, -3], detail: 0.55 }, { x: -28, z: -6, tall: 6, lean: [-2, -3], detail: 0.55 }, { x: 24, z: -3, tall: 7.4, lean: [-1, -4], detail: 0.55 },
  { x: 3, z: 17, tall: 9, lean: [1, -2], detail: 0.55 }, { x: -12, z: 14, tall: 8, lean: [-1, -2], detail: 0.55 }, { x: 13, z: 15, tall: 7, lean: [2, -1], detail: 0.55 },
  { x: -46, z: -14, tall: 7, lean: [2, -4], detail: 0.4 }, { x: -50, z: -12, tall: 8.5, lean: [-1, -3], detail: 0.4 }, { x: 44, z: -10, tall: 8, lean: [-2, -3], detail: 0.4 }, { x: 49, z: -13, tall: 6.4, lean: [1, -3], detail: 0.4 },
];
/** Trunks one cannot walk through: x, z, radius. */
export const trunks = PALMS.map(({ x, z }): [number, number, number] => [x, z, 0.32]);

export function palms({ change, through }: Matters, bark: { map: THREE.Texture; normal: THREE.Texture }, where: Palm[]) {
  const group = new THREE.Group();
  const breeze = { value: 1 };
  const leaves: THREE.BufferGeometry[] = [], trunks: THREE.BufferGeometry[] = [], nuts: THREE.BufferGeometry[] = [];
  for (const { x, z, tall, lean, detail } of where) {
    const y = ground(x, z);
    // It grew towards the light over the water and then straightened up.
    const line = [V(x, y - 0.4, z), V(x + lean[0] * 0.12, y + tall * 0.1, z + lean[1] * 0.12), V(x + lean[0] * 0.5, y + tall * 0.42, z + lean[1] * 0.5), V(x + lean[0] * 0.88, y + tall * 0.78, z + lean[1] * 0.88), V(x + lean[0], y + tall, z + lean[1])];
    const rings = Math.round(tall * 9);
    trunks.push(rod(line, (t) => (0.125 + 0.17 * Math.exp(-t * tall * 1.5) + 0.02 * (1 - t)) * (1 + 0.035 * (((t * rings) % 1) - 0.4)), rings * (detail > 0.6 ? 2 : 1), detail > 0.6 ? 18 : 10, 0.95));
    const top = line.at(-1)!;
    const crown = Math.round(24 * (0.8 + 0.2 * detail));
    for (let i = 0; i < crown; i++) {
      // The youngest stand upright in the middle, the oldest hang down.
      const age = (i + 0.5) / crown;
      const rise = 1.42 - 1.95 * age ** 0.85 + chance(-0.1, 0.1);
      const turn = i * 2.39996 + chance(-0.2, 0.2);
      const g = frond(rise, (3.3 + 1.5 * Math.sin(Math.PI * Math.min(age + 0.25, 1))) * chance(0.92, 1.08) * (tall > 5 ? 1 : 0.8), detail);
      const m = new THREE.Matrix4().makeRotationY(turn).setPosition(top.x + Math.cos(turn) * 0.09, top.y - 0.25 * age, top.z - Math.sin(turn) * 0.09);
      g.applyMatrix4(m);
      const s = g.attributes.sway;
      const old = age > 0.93 ? chance(0.5, 1) : 0;
      for (let k = 0; k < s.count; k++) { s.setZ(k, Math.cos(turn)); s.setW(k, -Math.sin(turn)); }
      mark(g, 'withered', 1, [old]);
      leaves.push(g);
    }
    for (let i = 0; i < 9; i++) {
      const a = i * 2.2 + chance(), r = chance(0.16, 0.27);
      nuts.push(new THREE.SphereGeometry(chance(0.1, 0.125), 14, 10).scale(1, 1.22, 1).translate(top.x + Math.cos(a) * r, top.y - 0.3 - chance(0, 0.22), top.z + Math.sin(a) * r));
    }
  }

  const uniforms = { wind: breeze };
  const leaf = change(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.5 }), {
    name: 'leaf', uniforms,
    vertex: { common: `${SWAY} attribute vec3 tone; attribute float withered; varying vec3 vTone; varying float vOld;`, begin_vertex: 'transformed = swayed(transformed); vTone = tone; vOld = withered;' },
    fragment: {
      common: 'varying vec3 vTone; varying float vOld;',
      map_fragment: `
        vec3 green = mix(vec3(0.052, 0.105, 0.018), vec3(0.115, 0.17, 0.028), vTone.x * 0.7 + 0.3 * vTone.z);
        green = mix(green, vec3(0.3, 0.24, 0.07), smoothstep(0.72, 1.0, vTone.y) * 0.55);
        green = mix(green, vec3(0.27, 0.165, 0.07), vOld);
        if (vTone.x < 0.0) green = vec3(0.24, 0.22, 0.06);
        diffuseColor.rgb = green;`,
      // Seen against the sun they are the brighter side.
      lights_fragment_end: through('diffuseColor.rgb * vec3(2.6, 2.9, 1.1)'),
    },
  });
  const crowns = new THREE.Mesh(merge(leaves), leaf);
  crowns.castShadow = crowns.receiveShadow = true;
  const shade = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });
  shade.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { clock: leafClock, wind: breeze });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${SWAY}`).replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = swayed(transformed);');
  };
  const leafClock = { value: 0 };
  crowns.customDepthMaterial = shade;

  // The rings a fallen frond leaves behind run round the trunk: the picture lies on its side.
  const rough = change(new THREE.MeshStandardMaterial({ map: bark.map, normalMap: bark.normal, normalScale: new THREE.Vector2(3, 3), roughness: 0.95, color: '#cfc6b8' }), {
    name: 'bark', vertex: { uv_vertex: '#chunk\nvMapUv = vMapUv.yx * vec2(1.0, 1.0); vNormalMapUv = vNormalMapUv.yx;' },
  });
  const wood = new THREE.Mesh(merge(trunks), rough);
  const fruit = new THREE.Mesh(merge(nuts), change(new THREE.MeshStandardMaterial({ color: '#6d6a24', roughness: 0.55 }), { name: 'aired' }));
  for (const m of [wood, fruit]) m.castShadow = m.receiveShadow = true;
  group.add(crowns, wood, fruit);
  return { group, move(clock: number) { leafClock.value = clock; } };
}

/** Beach grass on the dunes, in tufts, a stretch of dune at a time. */
export function grass({ change, through }: Matters, count: number, where: () => [number, number] | null) {
  const blades: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 30; i++) {
    const turn = i * 2.4 + chance(), tall = chance(0.34, 0.92), lean = chance(0.15, 0.85), foot = chance(0, 0.16), wide = chance(0.005, 0.0095);
    const p: number[] = [], n: number[] = [], sway: number[] = [], index: number[] = [];
    for (let j = 0; j <= 4; j++) {
      const t = j / 4, out = foot + lean * tall * t ** 2.1, w = wide * (1 - t ** 1.6);
      for (const s of [-1, 1]) {
        p.push(Math.cos(turn) * out - Math.sin(turn) * w * s, tall * (t - 0.34 * lean * t ** 3), Math.sin(turn) * out + Math.cos(turn) * w * s);
        n.push(...V(-Math.sin(turn) * s * 0.6, 0.75, Math.cos(turn) * s * 0.6).normalize().toArray());
        sway.push(t * t * 2.1, turn, Math.cos(turn), Math.sin(turn));
      }
      if (j) { const a = j * 2; index.push(a - 2, a - 1, a, a, a - 1, a + 1); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
    g.setAttribute('sway', new THREE.Float32BufferAttribute(sway, 4));
    g.setIndex(index);
    blades.push(g);
  }
  const tuft = merge(blades);
  const material = change(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.75 }), {
    name: 'grass', uniforms: { wind: { value: 1 } },
    vertex: { common: `${SWAY} varying float vHigh;`, begin_vertex: 'vHigh = position.y; { vec3 root = instanceMatrix[3].xyz; transformed = swayed(transformed + vec3(root.x, 0.0, root.z)) - vec3(root.x, 0.0, root.z); }' },
    fragment: {
      common: 'varying float vHigh;',
      map_fragment: 'diffuseColor.rgb *= mix(vec3(0.17, 0.145, 0.065), vec3(0.205, 0.225, 0.08), smoothstep(0.0, 0.5, vHigh)) * (0.35 + 0.65 * smoothstep(-0.05, 0.3, vHigh));',
      lights_fragment_end: through('diffuseColor.rgb * vec3(1.6, 1.6, 0.9)'),
    },
  });
  const stretches = new Map<number, [number, number][]>();
  for (let n = 0, tries = 0; n < count && tries < count * 14; tries++) {
    const at = where();
    if (!at) continue;
    const key = Math.floor(at[0] / 24) * 10 + Math.floor(at[1] / 30);
    if (!stretches.has(key)) stretches.set(key, []);
    stretches.get(key)!.push(at);
    n++;
  }
  const group = new THREE.Group();
  const m = new THREE.Matrix4(), turn = new THREE.Quaternion();
  for (const spots of stretches.values()) {
    const tufts = new THREE.InstancedMesh(tuft, material, spots.length);
    spots.forEach((at, i) => {
      const s = chance(0.7, 1.5);
      turn.setFromEuler(new THREE.Euler(chance(-0.1, 0.1), chance(0, 6.3), chance(-0.1, 0.1)));
      tufts.setMatrixAt(i, m.compose(V(at[0], ground(...at) - 0.03, at[1]), turn, V(s, s * chance(0.8, 1.15), s)));
      tufts.setColorAt(i, new THREE.Color().setScalar(chance(0.75, 1.25)));
    });
    tufts.receiveShadow = true;
    group.add(tufts);
  }
  return group;
}
