import * as THREE from 'three';
import type { Matters } from './matter';
import { apart, chance, closed, mark, merge, skin, turned, V } from './shapes';

/* What lies round the bay: wooded headlands, a lighthouse on the farther one, islands in the haze, sails and gulls. */

const { clamp, lerp, smoothstep } = THREE.MathUtils;

const rnd = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const soft = (x: number, y: number) => {
  const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j;
  const u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
  return lerp(lerp(rnd(i, j), rnd(i + 1, j), u), lerp(rnd(i, j + 1), rnd(i + 1, j + 1), u), v);
};
const rough = (x: number, y: number) => soft(x, y) * 0.5 + soft(x * 2.1 + 7, y * 2.1) * 0.28 + soft(x * 4.3, y * 4.3 + 3) * 0.15 + soft(x * 8.9, y * 8.9) * 0.07;
/** Crowns of trees seen from outside: how high above the hollows between them, 0 to 1. */
function crowns(x: number, y: number): number {
  const i = Math.floor(x), j = Math.floor(y);
  let best = 0;
  for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) {
    const px = i + a + 0.15 + 0.7 * rnd(i + a, j + b), py = j + b + 0.15 + 0.7 * rnd(i + a + 50, j + b);
    const r = 0.62 + 0.36 * rnd(i + a, j + b + 90);
    const d = 1 - ((x - px) ** 2 + (y - py) ** 2) / (r * r);
    if (d > 0) best = Math.max(best, Math.sqrt(d) * (0.62 + 0.38 * rnd(i + a + 9, j + b)));
  }
  return best;
}

/** [x, z, half its width, height] along the back of a ridge. */
type Back = [number, number, number, number];
interface Ridge { back: Back[]; along: number; across: number; tree: number; /** How far up the sea has bared the rock. */ bare: number }

function ridge({ back, along, across, tree, bare }: Ridge): THREE.BufferGeometry {
  const line = new THREE.CatmullRomCurve3(back.map(([x, z]) => V(x, 0, z)), false, 'centripetal');
  const size = new THREE.CatmullRomCurve3(back.map(([, , w, h]) => V(w, h, 0)), false, 'centripetal');
  const look: number[] = [], where: number[] = [];
  const long = line.getLength();
  const g = skin(along, across, (u, v) => {
    const c = line.getPoint(u), way = line.getTangent(u), s = size.getPoint(u);
    const d = v * 2 - 1;
    // It ends round, not cut off.
    const end = Math.sqrt(clamp(Math.min(u, 1 - u) * 14, 0, 1));
    const wide = s.x * (0.82 + 0.36 * rough(u * 9 + 3, d > 0 ? 4 : 11)) * (0.35 + 0.65 * end);
    const x = c.x - way.z * d * wide, z = c.z + way.x * d * wide;
    const lump = rough(x * 0.013 + 5, z * 0.013);
    const rise = (1 - Math.abs(d) ** 2.6) ** 0.8 * end;
    const top = s.y * (0.62 + 0.76 * lump);
    let y = top * rise - 1.6;
    // Measured over the slope and not on the map, or the trees on steep ground were drawn out long.
    const p = u * long, q = Math.sign(d) * (Math.abs(d) * wide + (top - 1.6 - y) * 0.9);
    const rock = 1 - smoothstep(y, bare * (0.5 + lump), bare * (1 + lump) + 1.2);
    const crown = crowns(p / tree, q / tree + 40);
    y += (1 - rock) * tree * 0.62 * crown;
    // Ledges and clefts.
    y += rock * smoothstep(y, -1, 1) * 1.5 * (Math.abs(rough(x * 0.16, z * 0.16) - 0.45) * 5 - 0.4);
    look.push(rock, crown, rnd(Math.floor(p / tree + 0.5), Math.floor(q / tree + 40.5)));
    where.push(p, q);
    return V(x, y, z);
  }, (u, v) => [u, v]);
  g.setAttribute('look', new THREE.Float32BufferAttribute(look, 3));
  g.setAttribute('where', new THREE.Float32BufferAttribute(where, 2));
  return g;
}

export const LIGHTHOUSE = V(300, 13.5, -566);
const HOLD = 9; // seconds the light takes to go round

export function far(matters: Matters, foam: THREE.Texture, lumps: THREE.Texture) {
  const { change, std, through } = matters;
  const group = new THREE.Group();
  const put = (g: THREE.BufferGeometry | THREE.BufferGeometry[], m: THREE.Material) => {
    const mesh = new THREE.Mesh(Array.isArray(g) ? merge(g) : g, m);
    group.add(mesh);
    return mesh;
  };

  /* ---------- Land ---------- */

  const land = change(new THREE.MeshStandardMaterial({ roughness: 0.95, side: THREE.DoubleSide }), {
    name: 'land', uniforms: { foam: { value: foam }, lumps: { value: lumps } },
    vertex: { common: 'attribute vec3 look; attribute vec2 where; varying vec3 vLook; varying vec3 vOn; varying vec2 vWhere;', begin_vertex: 'vLook = look; vOn = position; vWhere = where;' },
    fragment: {
      common: 'uniform sampler2D foam; uniform sampler2D lumps; varying vec3 vLook; varying vec3 vOn; varying vec2 vWhere;',
      map_fragment: `
        float leaves = texture2D(foam, vWhere * 0.09).r * 0.6 + texture2D(foam, vWhere * 0.31).r * 0.4;
        vec3 wood = mix(vec3(0.022, 0.042, 0.014), vec3(0.098, 0.118, 0.036), smoothstep(0.1, 0.9, vLook.z * 0.5 + leaves * 0.6));
        wood = mix(wood, wood * vec3(1.35, 1.0, 0.8), smoothstep(0.45, 0.75, texture2D(foam, vOn.xz * 0.011).r));
        wood *= mix(0.32, 1.12, smoothstep(0.0, 0.85, vLook.y));
        float layer = texture2D(foam, vec2(vOn.y * 0.11 + 0.04 * vOn.x, (vOn.x + vOn.z) * 0.012)).r;
        vec3 stone = mix(vec3(0.20, 0.155, 0.115), vec3(0.42, 0.35, 0.27), layer * 0.6 + leaves * 0.45);
        // Dark where the tide has just been.
        stone *= mix(0.34, 1.0, smoothstep(0.1, 1.5, vOn.y + leaves * 0.6));
        diffuseColor.rgb = mix(wood, stone, smoothstep(0.35, 0.65, vLook.x + (leaves - 0.5) * 0.5));`,
      // Leaves by the thousand, as lumps in the light.
      normal_fragment_maps: `
        vec2 lump = (texture2D(lumps, vWhere * 0.13).xy + texture2D(lumps, vWhere.yx * 0.37).xy - 1.0) * 2.0;
        normal = normalize(normal + mat3(viewMatrix) * vec3(lump.x, 0.0, -lump.y) * mix(2.4, 1.2, vLook.x));`,
      lights_fragment_end: '#chunk\nreflectedLight.indirectDiffuse *= mix(0.45, 1.0, max(vLook.y, vLook.x));',
    },
  });
  put([
    // The near headland on the left, that shelters the bay.
    ridge({ back: [[-150, 90, 46, 26], [-172, 0, 50, 30], [-176, -80, 44, 27], [-163, -150, 32, 20], [-146, -206, 22, 12], [-134, -238, 11, 5]], along: 420, across: 110, tree: 4.6, bare: 3 }),
    // Behind the dunes.
    ridge({ back: [[-190, 40, 50, 24], [-120, 104, 44, 17], [-40, 128, 42, 13], [50, 122, 42, 14], [130, 88, 46, 19], [190, 20, 52, 27], [205, -60, 46, 24], [240, -130, 40, 18]], along: 460, across: 70, tree: 5.2, bare: -4 }),
    // And the long one across the water on the right.
    ridge({ back: [[230, -110, 50, 22], [360, -190, 80, 42], [520, -300, 95, 62], [560, -420, 80, 50], [470, -500, 60, 32], [370, -540, 42, 20], [300, -566, 26, 13.5], [272, -578, 14, 6]], along: 420, across: 60, tree: 8, bare: 6 }),
  ], land);

  // Islands, each fainter than the last.
  const isle = std({ color: '#3b4a34', roughness: 1 });
  put([
    [-1500, -4600, 900, 130, 1], [-420, -6400, 1300, 210, 2], [-2900, -5200, 1500, 330, 3], [2300, -5600, 1300, 240, 4],
  ].map(([x, z, wide, high, n]) => apart(skin(120, 8, (u, v) => {
    const d = u * 2 - 1, body = (1 - d * d) ** 0.7;
    return V(x + d * wide, -5 + v * high * body * (0.35 + 0.95 * rough(u * 3.2 + n * 5, n) + 0.12 * rough(u * 24, n)), z + 220 * (1 - v));
  }))).map((g) => { g.computeVertexNormals(); return g; }), isle);

  /* ---------- The lighthouse ---------- */

  const at = LIGHTHOUSE.clone().setY(17.5);
  const white = std({ color: '#e9e4d8', roughness: 0.75 }), dark = std({ color: '#26302f', roughness: 0.5, metalness: 0.4 }), roof = std({ color: '#8a3f2c', roughness: 0.8 });
  put([
    turned([[3.4, -6], [3.4, 0], [3.1, 0.2], [2.5, 9], [2.15, 18], [2.6, 18.6], [2.6, 19]], 40),
    skin(1, 1, (u, v) => V(5 + 9 * u, 4.2 * v - 0.4, 3.2)), skin(1, 1, (u, v) => V(14 - 9 * u, 4.2 * v - 0.4, -3.2)), skin(1, 1, (u, v) => V(5, 4.2 * v - 0.4, -3.2 + 6.4 * u)), skin(1, 1, (u, v) => V(14, 4.2 * v - 0.4, 3.2 - 6.4 * u)),
  ].map((g) => g.translate(at.x, at.y, at.z)), white);
  put([turned([[2.9, 19], [2.9, 19.25], [1.5, 19.25], [1.5, 20]], 32), turned([[1.65, 22.4], [1.75, 22.6], [0.9, 23.9], [0.12, 24.5], [0.12, 26], [0, 26]], 32),
    ...Array.from({ length: 10 }, (_, i) => new THREE.CylinderGeometry(0.05, 0.05, 2.5, 5).translate(Math.cos(i * 0.628) * 1.5, 21.2, Math.sin(i * 0.628) * 1.5)),
    ...Array.from({ length: 16 }, (_, i) => new THREE.CylinderGeometry(0.035, 0.035, 1.1, 4).translate(Math.cos(i * 0.3927) * 2.8, 19.8, Math.sin(i * 0.3927) * 2.8)),
    new THREE.TorusGeometry(2.8, 0.05, 5, 32).rotateX(Math.PI / 2).translate(0, 20.35, 0),
  ].map((g) => g.translate(at.x, at.y, at.z)), dark);
  put([skin(1, 1, (u, v) => V(4.6 + 9.8 * u, 3.6 + 2.6 * v, 3.7 - 3.7 * v)), skin(1, 1, (u, v) => V(14.4 - 9.8 * u, 3.6 + 2.6 * v, -3.7 + 3.7 * v))].map((g) => g.translate(at.x, at.y, at.z)), roof);

  const lamp = at.clone().add(V(0, 21.2, 0));
  const lit = { value: 0 }, flash = { value: 0 };
  const additive = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
  // The light goes round; when it points this way, it flares.
  const beams = new THREE.Mesh(merge([0, Math.PI].map((a) => new THREE.CylinderGeometry(9, 0.7, 260, 28, 24, true).translate(0, 130, 0).rotateZ(-Math.PI / 2).rotateY(a))), new THREE.ShaderMaterial({
    ...additive, side: THREE.DoubleSide, uniforms: { lit },
    vertexShader: 'varying float far; varying float edge; void main() { far = length(position) / 260.0; vec4 m = modelViewMatrix * vec4(position, 1.0); edge = abs(dot(normalize(normalMatrix * normal), normalize(m.xyz))); gl_Position = projectionMatrix * m; }',
    fragmentShader: 'uniform float lit; varying float far; varying float edge; void main() { gl_FragColor = vec4(vec3(1.0, 0.9, 0.66) * lit * 0.016 * pow(edge, 1.8) * pow(max(1.0 - far, 0.0), 1.4) / (0.16 + far), 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
  }));
  const flare = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    ...additive, uniforms: { lit, flash },
    vertexShader: 'varying vec2 on; uniform float flash; void main() { on = position.xy; vec4 m = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); m.xy += position.xy * (9.0 + 26.0 * flash); gl_Position = projectionMatrix * m; }',
    fragmentShader: 'varying vec2 on; uniform float lit; uniform float flash; void main() { float r = length(on); float size = 9.0 + 26.0 * flash; float core = exp(-r * r * size * size * 0.35) * 1.6; float halo = max(0.0, 1.0 - r) * exp(-r * 4.5) * (0.03 + 0.55 * flash); gl_FragColor = vec4(vec3(1.0, 0.88, 0.62) * lit * (core + halo), 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
  }));
  beams.position.copy(lamp);
  flare.position.copy(lamp);
  beams.frustumCulled = flare.frustumCulled = false;
  beams.renderOrder = flare.renderOrder = 8;
  group.add(beams, flare);

  /* ---------- Sails ---------- */

  const canvas = (color: string, name: string) => change(new THREE.MeshStandardMaterial({ color, roughness: 0.9, side: THREE.DoubleSide }), { name, fragment: { lights_fragment_end: through('diffuseColor.rgb * vec3(0.62, 0.55, 0.4)') } });
  const cream = canvas('#ece2cd', 'sail'), tan = canvas('#a5573a', 'sail');
  const hullWood = std({ color: '#4a2f1e', roughness: 0.5 }), paint = std({ color: '#e6e0d2', roughness: 0.45 });
  /** A sail between a mast, a boom and a leech that hollows a little; the wind fills it. */
  const cloth = (tack: THREE.Vector3, clew: THREE.Vector3, head: THREE.Vector3, peak: THREE.Vector3, belly: number) => skin(14, 18, (u, v) => {
    const low = tack.clone().lerp(clew, u), high = head.clone().lerp(peak, u);
    const p = low.lerp(high, v);
    p.z += belly * Math.sin(Math.PI * Math.min(u * 1.15, 1) ** 0.8) * Math.sin(Math.PI * (0.12 + 0.8 * v)) ;
    return p;
  });
  const boat = (sails: THREE.Material, scale: number) => {
    const all = new THREE.Group();
    const hull = skin(40, 12, (u, v) => {
      const x = (u - 0.46) * 9.4, w = Math.max(0, 1 - Math.abs((u - 0.42) / (u > 0.42 ? 0.58 : 0.62)) ** 2.4) ** 0.8 * 1.35;
      const a = (v * 2 - 1) * 1.45, sheer = 0.9 + 0.55 * ((u - 0.35) * 1.4) ** 2;
      return V(x + (Math.cos(a) < 0.4 && u > 0.9 ? 0.2 : 0), sheer - (sheer + 0.5) * Math.cos(a) ** 0.7 * Math.min(1, w * 1.6), Math.sin(a) * w);
    });
    const deck = skin(40, 2, (u, v) => { const x = (u - 0.46) * 9.4, w = Math.max(0, 1 - Math.abs((u - 0.42) / (u > 0.42 ? 0.58 : 0.62)) ** 2.4) ** 0.8 * 1.34; return V(x, 0.84 + 0.55 * ((u - 0.35) * 1.4) ** 2, (v * 2 - 1) * w); });
    const mast = [new THREE.CylinderGeometry(0.05, 0.085, 9.6, 8).translate(0.7, 5.4, 0), new THREE.CylinderGeometry(0.045, 0.045, 4.6, 6).rotateZ(Math.PI / 2 - 0.05).translate(-1.6, 1.85, 0.3), new THREE.CylinderGeometry(0.04, 0.04, 2.1, 6).rotateZ(Math.PI / 2 - 0.16).translate(5.2, 1.7, 0), new THREE.BoxGeometry(2.1, 0.45, 1.3).translate(-0.6, 1.2, 0)];
    all.add(new THREE.Mesh(hull, paint), new THREE.Mesh(merge([deck, ...mast.map((g) => g)]), hullWood),
      new THREE.Mesh(merge([cloth(V(0.6, 2.0, 0), V(-3.8, 1.75, 0.9), V(0.65, 8.2, 0), V(-1.7, 9.9, 1.3), 0.65), cloth(V(6.1, 1.95, 0), V(1.1, 1.9, 1.0), V(0.75, 9.1, 0.05), V(0.72, 9.15, 0.06), 0.55)]), sails));
    all.scale.setScalar(scale);
    group.add(all);
    return all;
  };
  const boats = [
    { it: boat(cream, 1.05), x: -58, z: -262, way: 0.35, speed: 0.5, span: 190 },
    { it: boat(tan, 1), x: 95, z: -420, way: Math.PI - 0.2, speed: 0.42, span: 160 },
    { it: boat(cream, 1.2), x: 20, z: -900, way: 0.1, speed: 0.6, span: 500 },
  ];

  /* ---------- Gulls ---------- */

  const body = closed(skin(12, 18, (u, v) => {
    const a = u * Math.PI * 2, r = 0.062 * Math.sin(Math.PI * v ** 0.72) ** 0.8 * (v > 0.8 ? 0.8 + 0.2 * Math.sin((v - 0.8) * 15) : 1);
    return V((v - 0.45) * 0.5, Math.sin(a) * r * 0.95 + 0.012 * Math.cos(v * 4), Math.cos(a) * r);
  }), 12, 18);
  const wing = (s: number) => skin(16, 5, (u, v) => {
    // Swept back beyond the wrist.
    const out = u * 0.66, chord = (0.15 - 0.03 * u - 0.11 * u ** 5) * (1 - 0.4 * u * u);
    return V(0.07 + 0.09 * Math.sin(u * 2.2) - 0.27 * u ** 2.2 - v * chord, 0.028 + 0.012 * Math.sin(v * 3.1) * (1 - u), s * (0.02 + out));
  });
  const tail = skin(4, 2, (u, v) => V(-0.2 - v * 0.13, 0.012, (u - 0.5) * (0.05 + 0.13 * v)));
  const beak = new THREE.ConeGeometry(0.012, 0.055, 7).rotateZ(-Math.PI / 2).translate(0.297, -0.002, 0);
  const wingGeometry = merge([mark(body, 'part', 2, [0, 0]), mark(tail, 'part', 2, [0, 0]), mark(beak, 'part', 2, [0, 2]), ...[-1, 1].map((s) => mark(wing(s), 'part', 2, (_, p) => [Math.abs(p.getZ(_)) / 0.68, 1]))]);
  const GULLS = 9;
  const beats = new THREE.InstancedBufferAttribute(new Float32Array(GULLS * 2), 2);
  wingGeometry.setAttribute('beat', beats);
  const gulls = new THREE.InstancedMesh(wingGeometry, change(new THREE.MeshStandardMaterial({ roughness: 0.8, side: THREE.DoubleSide }), {
    name: 'gull',
    vertex: { common: 'attribute vec2 part; attribute vec2 beat; varying vec2 vPart;', begin_vertex: `vPart = part;
      if (part.y == 1.0) {
        float a = part.x * (0.16 + beat.y * 0.75 * sin(beat.x)) - part.x * part.x * (0.3 - beat.y * 0.5 * sin(beat.x - 1.1));
        transformed.y += sin(a) * 0.66; transformed.z *= cos(a * 0.9);
      }` },
    fragment: { common: 'varying vec2 vPart;', map_fragment: `
      diffuseColor.rgb = vPart.y == 2.0 ? vec3(0.75, 0.4, 0.05) : mix(vec3(0.82), vec3(0.42, 0.45, 0.48), step(0.5, vPart.y) * smoothstep(0.05, 0.2, vPart.x));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.03), step(0.84, vPart.x));`, lights_fragment_end: through('diffuseColor.rgb * 0.35') },
  }), GULLS);
  gulls.frustumCulled = false;
  group.add(gulls);
  const flock = Array.from({ length: GULLS }, (_, i) => ({
    x: chance(-60, 50), z: chance(-95, -26), y: chance(7, 22), r: chance(14, 34), speed: chance(6.5, 9) * (i % 2 ? 1 : -1), from: chance(0, 6.3), rhythm: chance(0, 40), size: chance(0.95, 1.2),
  }));
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ');

  return {
    group,
    /** Night, from 0 to 1, lights the lighthouse; gulls sleep then. */
    set(night: number): void {
      lit.value = night;
      gulls.visible = night < 0.5;
      beams.visible = flare.visible = night > 0.02;
    },
    move(clock: number, eye: THREE.Vector3): void {
      const turn = (clock / HOLD) * Math.PI * 2;
      beams.rotation.y = turn;
      const toEye = Math.atan2(-(eye.z - lamp.z), eye.x - lamp.x);
      flash.value = Math.max(0, Math.cos(2 * (turn - toEye))) ** 60;
      for (const { it, x, z, way, speed, span } of boats) {
        const s = ((clock * speed + span * 0.5) % (span * 2)) - span, k = x < 0 ? 1 : 0.8;
        it.position.set(x + Math.cos(way) * s * 0.6, 0.08 * Math.sin(clock * 0.8 + x) - 0.1, z - Math.sin(way) * s * 0.6);
        it.rotation.set(0.09 + 0.025 * Math.sin(clock * 0.75 + x), way, 0.022 * Math.sin(clock * 0.9 * k + z));
      }
      flock.forEach((g, i) => {
        const a = g.from + (clock * g.speed) / g.r, drift = Math.sin(clock * 0.05 + i) * 14;
        // They beat their wings for a while, then glide.
        const beat = smoothstep(Math.sin(clock * 0.42 + g.rhythm), -0.1, 0.35);
        const way = -a - (g.speed > 0 ? Math.PI / 2 : -Math.PI / 2);
        e.set(-Math.sign(g.speed) * 0.35, way, 0.05 * beat);
        m.compose(V(g.x + drift + Math.cos(a) * g.r, g.y + 1.6 * Math.sin(a * 1.3 + i) + 0.05 * beat * Math.sin(clock * 11 + g.rhythm), g.z + Math.sin(a) * g.r * 0.7), q.setFromEuler(e), V(g.size, g.size, g.size));
        gulls.setMatrixAt(i, m);
        beats.setXY(i, clock * (10.5 + (i % 3)) + g.rhythm, beat);
      });
      gulls.instanceMatrix.needsUpdate = beats.needsUpdate = true;
    },
  };
}
