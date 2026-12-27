import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { ground, outAt, reachOf, waterline } from './coast';
import type { Matters } from './matter';
import type { Footing } from './sand';
import { file } from '../files';
import { apart, chance, closed, mark, merge, plank, rod, skin, turned, V } from './shapes';

/* What lies about on the beach: a rowing boat drawn up on the sand, driftwood, rocks, shells, a bottle; and small birds at the water's edge. */

const { smoothstep, clamp } = THREE.MathUtils;

export const BOAT = { x: 10.6, z: -5.4, turn: -0.62 };
export const LOG = { x: 4.9, z: -5.6, turn: 0.32 };
export const footings: Footing[] = [
  { x: BOAT.x, z: BOAT.z, w: 0.7, d: 3, turn: -BOAT.turn, soft: 0.5, dark: 0.75 },
  { x: LOG.x, z: LOG.z, w: 3.4, d: 0.36, turn: -LOG.turn, soft: 0.3, dark: 0.7 },
];
/** Too big to walk through: x, z, radius. */
export const inTheWay: [number, number, number][] = [
  ...[-1.1, 0, 1.1].map((d): [number, number, number] => [BOAT.x + Math.sin(BOAT.turn) * d, BOAT.z + Math.cos(BOAT.turn) * d, 0.95]),
  ...[-1.3, -0.4, 0.5, 1.4].map((d): [number, number, number] => [LOG.x + Math.cos(LOG.turn) * d, LOG.z - Math.sin(LOG.turn) * d, 0.55]),
];

/** Upright on the slope of the sand, turned and sunk in a little. */
const onSand = (x: number, z: number, turn: number, sink: number, heel = 0, scale = 1) => {
  const e = 0.6;
  const up = V(ground(x - e, z) - ground(x + e, z), 2 * e, ground(x, z - e) - ground(x, z + e)).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), up).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, turn, heel, 'YXZ')));
  return new THREE.Matrix4().compose(V(x, ground(x, z) - sink, z), q, V(scale, scale, scale));
};

export async function objects() {
  const models = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  // Embedded images as plain images, not from blob: URLs, which a strict policy blocks.
  models.register((parser) => { parser.textureLoader = new THREE.TextureLoader(parser.options.manager); return { name: 'plain-images' }; });
  return (await models.loadAsync(file('shore/objects.glb'))).scene;
}

/* ---------- The rowing boat: planks lapped over each other on bent ribs ---------- */

function rowingBoat({ change, std }: Matters, { teak, foam }: { teak: THREE.Texture; foam: THREE.Texture }): THREE.Group {
  const boat = new THREE.Group();
  const LONG = 3.9, STRAKES = 7;
  const half = (u: number) => 0.014 + 0.67 * (u < 0.42 ? 1 - 0.27 * ((0.42 - u) / 0.42) ** 2 : Math.max(0, 1 - ((u - 0.42) / 0.58) ** 2.3) ** 0.82);
  const keel = (u: number) => 0.4 * Math.max(0, (u - 0.7) / 0.3) ** 2.6 + 0.05 * Math.max(0, (0.25 - u) / 0.25) ** 2;
  const sheer = (u: number) => 0.5 + 0.27 * Math.max(0, (u - 0.3) / 0.7) ** 2 + 0.07 * Math.max(0, (0.3 - u) / 0.3) ** 2;
  /** A place on the hull: u from stern to bow, t from keel to gunwale, s the side. */
  const at = (u: number, t: number, s: number, out = 0) => {
    const a = (t * Math.PI) / 2, w = half(u), k = keel(u), h = sheer(u);
    const p = V(s * w * Math.sin(a) ** 0.72, k + (h - k) * (1 - Math.cos(a)) ** 0.86, -(u - 0.5) * LONG - 0.26 * t * smoothstep(u, 0.72, 1) + 0.09 * t * (1 - smoothstep(u, 0, 0.1)));
    // Outwards, near enough.
    return p.add(V(s * Math.sin(a) ** 0.5 * out, -Math.cos(a) * out, 0));
  };
  const outside: THREE.BufferGeometry[] = [], inside: THREE.BufferGeometry[] = [], wood: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    for (let j = 0; j < STRAKES; j++) {
      const [t0, t1] = [j / STRAKES, (j + 1) / STRAKES];
      const side = (g: THREE.BufferGeometry) => mark(g, 'strake', 2, (i, p) => [j, p.getY(i)]);
      const flip = (u: number) => (s > 0 ? u : 1 - u);
      outside.push(side(skin(56, 2, (u, v) => at(flip(u), t0 + (t1 - t0) * v, s, 0.012 * (1 - v)), (u, v) => [flip(u) * 4, j * 0.31 + v * 0.13])));
      // The lower edge of every plank, that throws the line of shade.
      outside.push(side(skin(56, 1, (u, v) => at(flip(u), t0, s, 0.012 * v - 0.002), (u) => [flip(u) * 4, j * 0.31])));
    }
    inside.push(skin(56, 16, (u, v) => at(s > 0 ? 1 - u : u, v, s, -0.013), (u, v) => [u * 4, v * 0.9]));
    const rail = (u: number, out: number, up: number) => at(u, 1, s, out).add(V(0, up, 0));
    for (const [a, b, c, d] of [[0.02, -0.03, 0.012, 0.012], [0.02, 0.02, -0.028, 0.012], [-0.03, -0.03, 0.012, -0.026]]) wood.push(skin(56, 1, (u, v) => rail(u, a + (b - a) * v, c + (d - c) * v), (u, v) => [u * 4, v * 0.05]));
    for (let i = 0; i < 11; i++) {
      const u = 0.07 + i * 0.077;
      wood.push(skin(3, 16, (a, v) => at(u + (a - 0.5) * 0.007, v * 0.98, s, -0.013 - 0.016 * Math.sin(Math.PI * a) ** 0.3), (a, v) => [v, a * 0.03]));
    }
  }
  // The board across the stern.
  const stern = new THREE.Shape();
  const line = [...Array.from({ length: 17 }, (_, i) => at(0, 1 - i / 16, -1)), ...Array.from({ length: 16 }, (_, i) => at(0, (i + 1) / 16, 1))];
  stern.setFromPoints(line.map((p) => new THREE.Vector2(p.x, p.y)));
  const board = new THREE.ExtrudeGeometry(stern, { depth: 0.026, bevelEnabled: false });
  { const p = board.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + LONG / 2 - 0.012 + 0.09 * smoothstep(p.getY(i), 0.02, 0.56)); board.computeVertexNormals(); }
  outside.push(apart(mark(board, 'strake', 2, (i, p) => [p.getY(i) > 0.44 ? 6 : 3, p.getY(i)])));
  // Stem and keel in one sweep.
  wood.push(rod([...[0, 0.2, 0.4, 0.6, 0.75, 0.86, 0.95].map((u) => at(u, 0, 1).add(V(0, -0.018, 0))), ...[0.35, 0.7, 1].map((t) => at(1, t, 1).setX(0).add(V(0, t === 1 ? 0.04 : 0, -0.012)))], 0.023, 60, 8));
  for (const [u, up, wide] of [[0.14, 0.33, 0.26], [0.45, 0.32, 0.23], [0.75, 0.4, 0.2]]) wood.push(plank([half(u) * 2 * 0.955, 0.022, wide], [0, up, -(u - 0.5) * LONG], [0, 0, 0], 0.005));
  for (let i = -2; i <= 2; i++) wood.push(plank([0.085, 0.012, 2.1], [i * 0.1, 0.062 + Math.abs(i) * 0.012, 0.15], [0, 0, 0], 0.003));

  const iron = std({ color: '#5b5148', roughness: 0.6, metalness: 0.7 });
  const metal = [-1, 1].flatMap((s) => { const p = at(0.55, 1, s); return [new THREE.TorusGeometry(0.036, 0.007, 8, 18, Math.PI * 1.35).rotateZ(Math.PI * 1.32).rotateY(Math.PI / 2).translate(p.x, p.y + 0.055, p.z), new THREE.CylinderGeometry(0.007, 0.007, 0.06, 8).translate(p.x, p.y + 0.01, p.z)]; });
  metal.push(new THREE.TorusGeometry(0.03, 0.006, 8, 20).rotateY(Math.PI / 2).translate(0, 0.62, -LONG / 2 - 0.27));
  // The oars lie across the thwarts.
  for (const [x, turn] of [[0.17, 0.045], [-0.12, -0.03]]) {
    const oar = [rod([V(0, 0, 1.3), V(0, 0, 0), V(0, 0, -0.75)], (t) => (t < 0.06 ? 0.017 : 0.024 - 0.006 * t), 26, 10),
      skin(12, 14, (u, v) => { const a = u * Math.PI * 2, w = 0.018 + 0.052 * Math.sin(Math.PI * Math.min(1, 0.1 + v * 0.72)) ** 0.8; return V(Math.cos(a) * w * (v > 0.97 ? 0.8 : 1), Math.sin(a) * (0.016 - 0.009 * v), -0.72 - v * 0.72); }, (u, v) => [v, u * 0.2])];
    wood.push(...oar.map((g) => g.applyMatrix4(new THREE.Matrix4().compose(V(x, 0.372, 0.1), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.036, turn, 0)), V(1, 1, 1)))));
  }

  const painted = change(new THREE.MeshStandardMaterial({ map: teak, roughness: 0.62, side: THREE.DoubleSide }), {
    name: 'paint', uniforms: { foam: { value: foam } },
    vertex: { common: 'attribute vec2 strake; varying vec2 vStrake;', begin_vertex: 'vStrake = strake;' },
    fragment: {
      common: 'uniform sampler2D foam; varying vec2 vStrake;',
      map_fragment: `#chunk
        vec3 bare = mix(vec3(dot(diffuseColor.rgb, vec3(0.33))), diffuseColor.rgb, 0.45) * vec3(1.05, 0.98, 0.9);
        float worn = texture2D(foam, vMapUv * vec2(0.35, 1.1)).r * 0.65 + texture2D(foam, vMapUv * vec2(1.3, 3.1) + 0.3).r * 0.35;
        vec3 coat = vStrake.x > 5.5 ? vec3(0.055, 0.19, 0.27) : vec3(0.72, 0.70, 0.63);
        coat = mix(vec3(0.24, 0.075, 0.045), coat, smoothstep(0.155, 0.165, vStrake.y));
        coat *= 0.86 + 0.28 * worn;
        diffuseColor.rgb = mix(coat, bare, smoothstep(0.60, 0.68, worn + 0.16 * smoothstep(0.2, 0.0, vStrake.y)));`,
    },
  });
  const grey = weathered({ std }, teak);
  const add = (g: THREE.BufferGeometry[], m: THREE.Material) => { const mesh = new THREE.Mesh(merge(g), m); mesh.castShadow = mesh.receiveShadow = true; boat.add(mesh); };
  add(outside, painted);
  add(wood, grey);
  add(inside, weathered({ std }, teak, 0.3, 'vec3(0.95, 0.86, 0.74)'));
  add(metal, iron);
  return boat;
}

/** Wood that has seen sun and salt: paler and greyer than its picture. */
export const weathered = ({ std }: Pick<Matters, 'std'>, map: THREE.Texture, grey = 0.55, tone = 'vec3(1.32, 1.2, 1.06)') => std({ map, roughness: 0.78, side: THREE.DoubleSide }, {
  name: `weathered ${grey}`, fragment: {
    common: 'uniform vec3 sand, sea;',
    map_fragment: `float grain = dot(diffuseColor.rgb, vec3(0.4, 0.4, 0.2));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(grain), ${grey.toFixed(2)}) * ${tone};`,
    roughnessmap_fragment: 'roughnessFactor += 0.10 - 0.23 * smoothstep(0.08, 0.46, grain);',
    // Warm light from the sand reaches under the slats, cooler light comes from the sea.
    lights_fragment_end: `vec3 facing = normal * mat3(viewMatrix);
      vec3 bounce = sand * (0.40 - 0.30 * facing.y) + sea * max(-facing.z, 0.0);
      reflectedLight.indirectDiffuse += diffuseColor.rgb * bounce;`,
  },
});

/* ---------- Everything together ---------- */

export function things(matters: Matters, scanned: THREE.Object3D, maps: { teak: THREE.Texture; foam: THREE.Texture }) {
  const { change, std } = matters;
  const group = new THREE.Group();
  const shaded = (o: THREE.Object3D) => o.traverse((m) => { if (m instanceof THREE.Mesh) { m.castShadow = m.receiveShadow = true; } });
  scanned.traverse((o) => { if (o instanceof THREE.Mesh) change(o.material, { name: 'aired' }); });
  const take = (name: string) => scanned.getObjectByName(name)!;

  const boat = rowingBoat(matters, maps);
  boat.applyMatrix4(onSand(BOAT.x, BOAT.z, BOAT.turn, 0.035, 0.2));
  group.add(boat);
  // Its painter runs over the sand to a stake.
  boat.updateMatrixWorld();
  const ring = V(0, 0.6, -2.24).applyMatrix4(boat.matrixWorld), stake = V(BOAT.x - 0.5, 0, BOAT.z + 3.4);
  const lying = Array.from({ length: 9 }, (_, i) => { const t = (i + 1) / 10, x = THREE.MathUtils.lerp(ring.x - 0.9, stake.x, t) - 0.5 * Math.sin(t * 9) * (1 - t) - 1.1 * Math.sin(t * Math.PI), z = THREE.MathUtils.lerp(ring.z + 0.2, stake.z, t); return V(x, ground(x, z) + 0.012, z); });
  const rope = std({ color: '#b39a70', roughness: 0.95 });
  const line = new THREE.Mesh(merge([rod([ring, ring.clone().add(V(-0.3, -0.42, 0.05)), ...lying, V(stake.x, ground(stake.x, stake.z) + 0.24, stake.z)], 0.0085, 160, 7),
    ...[0, 1, 2].map((i) => new THREE.TorusGeometry(0.037, 0.0085, 7, 20).rotateX(Math.PI / 2 + 0.1).translate(stake.x, ground(stake.x, stake.z) + 0.24 + i * 0.016, stake.z))]), rope);
  const post = new THREE.Mesh(turned([[0.034, -0.3], [0.032, 0.36], [0.028, 0.385], [0, 0.39]], 14).rotateZ(0.09).translate(stake.x, ground(stake.x, stake.z), stake.z), weathered(matters, maps.teak, 0.7));
  shaded(line); shaded(post);
  group.add(line, post);

  const log = take('dead_tree_trunk_02');
  log.applyMatrix4(onSand(LOG.x, LOG.z, LOG.turn, -0.12, 0, 0.82));
  shaded(log);
  group.add(log);

  /* Rocks at either end of the beach */
  const rock = take('coast_rocks_05').getObjectByProperty('isMesh', true) as THREE.Mesh;
  rock.updateWorldMatrix(true, false);
  const base = rock.matrixWorld.clone();
  const spots: [number, number, number, number][] = [];
  const rocks = (count: number, x0: number, x1: number, out0: number, out1: number, s0: number, s1: number) => {
    for (let i = 0; i < count; i++) { const x = chance(x0, x1); spots.push([x, waterline(x) - chance(out0, out1) * 1.15, chance(s0, s1), chance(0, 6.3)]); }
  };
  rocks(13, -92, -62, -9, 16, 0.9, 2.6);
  rocks(8, -128, -92, -6, 34, 1.8, 4);
  rocks(12, 61, 96, -10, 14, 0.9, 2.7);
  rocks(7, 96, 130, -6, 26, 1.8, 3.8);
  spots.push([-33, waterline(-33) + 4.2, 0.62, 1.2], [-36.2, waterline(-36) + 2.4, 0.95, 4.1], [36, waterline(36) + 2.8, 0.8, 2.2], [38.4, waterline(38) + 0.6, 1.15, 0.4]);
  const stones = new THREE.InstancedMesh(rock.geometry, rock.material, spots.length);
  spots.forEach(([x, z, s, turn], i) => stones.setMatrixAt(i, onSand(x, z, turn, 0.12 * s, 0, s).multiply(base)));
  stones.receiveShadow = true;
  group.add(stones);
  for (const [x, z, s] of spots.slice(-4)) inTheWay.push([x, z, 2 * s + 0.2]);

  /* Shells along the line of the last tide */
  const scallop = closedFan();
  const SHELLS = 210;
  const shells = new THREE.InstancedMesh(scallop, std({ roughness: 0.5, side: THREE.DoubleSide, vertexColors: true }), SHELLS);
  const colours = ['#f1e2cf', '#e8b99a', '#d98f78', '#f6efe4', '#c99a7e', '#e9d3b0', '#a98a86'];
  const m = new THREE.Matrix4(), q = new THREE.Quaternion();
  for (let i = 0; i < SHELLS; i++) {
    const x = chance(-54, 54) * chance(0.25, 1), high = i % 4 ? chance(6.1, 7.7) : chance(1.5, 11);
    const z = waterline(x) + high, s = chance(0.5, 1.15) ** 1.5 * 0.034;
    q.setFromEuler(new THREE.Euler(chance(-0.35, 0.35) + (i % 5 ? 0 : Math.PI), chance(0, 6.3), chance(-0.35, 0.35)));
    shells.setMatrixAt(i, m.compose(V(x, ground(x, z) + (i % 5 ? -0.12 : 0.36) * s, z), q, V(s, s, s)));
    shells.setColorAt(i, new THREE.Color(colours[i % colours.length]));
  }
  shells.castShadow = shells.receiveShadow = true;
  group.add(shells);
  const lambis = take('lambis_shell');
  lambis.applyMatrix4(onSand(1.7, -4.3, 0.7, 0.008, 0, 1.25));
  shaded(lambis);
  group.add(lambis);

  const basket = take('wicker_basket_02'), lantern = take('wooden_lantern_01');
  shaded(basket); shaded(lantern);
  return { group, basket, lantern, ...birds(matters), ...bottle(matters) };
}

/** Half a scallop shell, a unit across: ribs that end in a wavy edge. */
function closedFan(): THREE.BufferGeometry {
  const colour: number[] = [];
  const g = skin(36, 8, (u, v) => {
    const a = (u - 0.5) * 2.5, rib = Math.cos(u * Math.PI * 2 * 9), r = v * (1 + 0.035 * rib * v);
    const w = 0.72 + 0.28 * (0.5 + 0.5 * rib) - 0.16 * Math.sin(v * 19) ** 2;
    colour.push(w, w * (0.86 + 0.14 * v), w * (0.78 + 0.22 * v));
    return V(Math.sin(a) * r, 0.42 * Math.sin(Math.PI * Math.min(1, 0.08 + 0.75 * v)) * Math.cos(a * 0.75) + 0.03 * rib * v, 0.5 - Math.cos(a) * r);
  });
  g.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3));
  return g;
}

/* ---------- Sanderlings: they run after every wave and flee from the next ---------- */

function birds({ change }: Matters) {
  const leg = (s: number) => [rod([V(0.005, 0.075, s * 0.013), V(-0.004, 0.045, s * 0.013), V(0.004, 0.003, s * 0.013), V(0.022, 0.001, s * 0.013)], 0.0027, 8, 5)].map((g) => mark(g, 'part', 2, [s, 0.075]));
  const round = (sx: number, sy: number, sz: number, x: number, y: number, tone: number) => mark(new THREE.SphereGeometry(1, 16, 12).scale(sx, sy, sz).translate(x, y, 0), 'part', 2, [0, tone]);
  const g = merge([
    mark(closed(skin(14, 16, (u, v) => {
      const a = u * Math.PI * 2, r = 0.036 * Math.sin(Math.PI * v ** 0.8) ** 0.75;
      return V(0.075 - v * 0.17, 0.098 + Math.sin(a) * r * 1.05 - 0.02 * v ** 2, Math.cos(a) * r);
    }), 14, 16), 'part', 2, (i, p) => [0, 1 + smoothstep(p.getY(i), 0.088, 0.112)]),
    round(0.024, 0.0235, 0.021, 0.071, 0.139, 2), round(0.019, 0.017, 0.0195, 0.077, 0.132, 1),
    mark(new THREE.ConeGeometry(0.0042, 0.036, 6).rotateZ(-Math.PI / 2 - 0.18).translate(0.11, 0.133, 0), 'part', 2, [0, 3]),
    ...[-1, 1].map((s) => round(0.0033, 0.0033, 0.0033, 0.081, 0.142, 3).translate(0, 0, s * 0.0195)),
    ...leg(-1), ...leg(1),
  ]);
  const FLOCK = 9;
  const stride = new THREE.InstancedBufferAttribute(new Float32Array(FLOCK * 2), 2);
  g.setAttribute('stride', stride);
  const flock = new THREE.InstancedMesh(g, change(new THREE.MeshStandardMaterial({ roughness: 0.9 }), {
    name: 'sanderling',
    vertex: { common: 'attribute vec2 part; attribute vec2 stride; varying float vTone;', begin_vertex: `
      vTone = part.x != 0.0 ? 3.0 : part.y;
      if (part.x != 0.0) {
        float a = sin(stride.x + (part.x > 0.0 ? 3.1416 : 0.0)) * 0.75 * stride.y, h = position.y - 0.075;
        transformed.x = position.x + h * -sin(a); transformed.y = 0.075 + h * cos(a) - position.x * sin(a);
      } else transformed.y += 0.003 * stride.y * sin(stride.x * 2.0);` },
    fragment: { common: 'varying float vTone;', map_fragment: 'diffuseColor.rgb = vTone > 2.5 ? vec3(0.025) : mix(vec3(0.85, 0.84, 0.8), vec3(0.4, 0.35, 0.3), vTone - 1.0);' },
  }), FLOCK);
  flock.castShadow = true;
  flock.frustumCulled = false;
  const each = Array.from({ length: FLOCK }, (_, i) => ({ x: 0, z: 0, way: 0, gone: 0, pace: 0, dx: (i - FLOCK / 2) * 0.55 + chance(-0.3, 0.3), shy: chance(0.15, 0.9), peck: chance(0, 50), size: chance(0.95, 1.1) }));
  let placed = false;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ');
  let middle = -7.5;
  return {
    flock,
    /** `eye`: whoever walks here; they keep away. */
    scurry(clock: number, dt: number, eye: THREE.Vector3): void {
      const home = -6 + 9 * Math.sin(clock * 0.021 + 3.5);
      const near = eye.x - middle;
      const beside = Math.abs(waterline(middle) + 2 - eye.z) < 7;
      const wish = beside && Math.abs(near) < 9 ? eye.x - Math.sign(near || 1) * 11 : home;
      middle += clamp(wish - middle, -2.4 * dt, 2.4 * dt);
      each.forEach((b, i) => {
        const x = middle + b.dx + 0.6 * Math.sin(clock * 0.13 + b.peck), up = Math.max(reachOf(x, clock + 0.75), reachOf(x, clock + 0.25), 0.4) + b.shy;
        const z = waterline(x) + up;
        if (!placed) { b.x = x; b.z = z; }
        const dx = x - b.x, dz = z - b.z, far = Math.hypot(dx, dz);
        // They stand and peck, then run all at once.
        const want = far > 0.12 ? Math.min(2.3, far * 3.2) : 0;
        b.pace += clamp(want - b.pace, -9 * dt, 9 * dt);
        if (far > 0.001) { const step = Math.min(far, b.pace * dt); b.x += (dx / far) * step; b.z += (dz / far) * step; }
        if (b.pace > 0.15) { const to = Math.atan2(-dz, dx); b.way += Math.atan2(Math.sin(to - b.way), Math.cos(to - b.way)) * Math.min(1, dt * 11); }
        b.gone += b.pace * dt * 46;
        const pecks = b.pace < 0.1 ? Math.max(0, Math.sin(clock * 2.2 + b.peck)) ** 6 * (Math.sin(clock * 9 + b.peck) * 0.5 + 0.5) : 0;
        m.compose(V(b.x, Math.max(ground(b.x, b.z), 0) - 0.001, b.z), q.setFromEuler(e.set(0, b.way, -0.55 * pecks)), V(b.size, b.size, b.size));
        flock.setMatrixAt(i, m);
        stride.setXY(i, b.gone, Math.min(1, b.pace * 1.4));
      });
      placed = true;
      flock.instanceMatrix.needsUpdate = stride.needsUpdate = true;
    },
  };
}

/* ---------- A bottle the sea has brought ---------- */

function bottle({ std }: Matters) {
  const found = new THREE.Group();
  const glass = turned([[0, 0.012], [0.02, 0.01], [0.031, 0], [0.036, 0.006], [0.037, 0.02], [0.037, 0.15], [0.033, 0.175], [0.018, 0.2], [0.0145, 0.215], [0.0145, 0.255], [0.0175, 0.257], [0.0175, 0.268], [0.0145, 0.27]], 40);
  const shell = new THREE.Mesh(glass, std({ color: '#5fae9b', roughness: 0.06, transparent: true, opacity: 0.38, side: THREE.DoubleSide, depthWrite: false }));
  const cork = new THREE.Mesh(turned([[0, 0.24], [0.0125, 0.24], [0.0145, 0.285], [0.012, 0.29], [0, 0.29]], 20), std({ color: '#a9794c', roughness: 0.95 }));
  const paper = new THREE.Mesh(closed(skin(40, 1, (u, v) => { const a = u * Math.PI * 5, r = 0.013 + 0.007 * u; return V(Math.cos(a) * r, 0.03 + v * 0.135, Math.sin(a) * r); }), 40, 1), std({ color: '#eadbb8', roughness: 0.95, side: THREE.DoubleSide }));
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.0212, 0.0018, 6, 24).rotateX(Math.PI / 2).translate(0, 0.1, 0), std({ color: '#8c2f22', roughness: 0.8 }));
  found.add(shell, cork, paper, band);
  found.traverse((o) => { o.castShadow = o !== shell; o.receiveShadow = true; });
  shell.castShadow = true;
  found.visible = false;
  return {
    bottle: found,
    /** Where the waves have left it, half sunk in the sand. */
    wash(x: number): THREE.Vector3 {
      const z = waterline(x) + 5.4;
      const turn = 0.5 + Math.sin(x * 3);
      found.position.set(x, ground(x, z) + 0.019, z);
      found.quaternion.setFromEuler(new THREE.Euler(0, turn, 0)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, Math.PI / 2 - 0.16)));
      found.visible = true;
      return found.position.clone().add(V(-0.14, 0.02, 0).applyAxisAngle(V(0, 1, 0), turn));
    },
  };
}

/** Land or water, and how far from it. */
export const landAt = (x: number, z: number) => -outAt(x, z);
