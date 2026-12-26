import * as THREE from 'three';
import { ground } from './coast';
import type { Matters } from './matter';
import type { Footing } from './sand';
import { closed, mark, merge, plank, rod, skin, turned, V } from './shapes';
import { weathered } from './things';

/* Where the reader lies: a lounger with a rest for the book, a table within reach, and a parasol. */

export const LEVEL = ground(0, 0);
/** The book leans on its rest, facing the reader. */
export const TILT = THREE.MathUtils.degToRad(50);
export const BOOK = V(0, LEVEL + 0.72, 0);
export const TABLE = V(-0.82, LEVEL + 0.43, -0.6);
export const POLE = V(0.74, LEVEL, -0.42);
const TOP = 2.86; // of the pole
/** Where the lantern hangs. */
export const LANTERN = V(0.66, LEVEL + 1.46, 0.1);
export const BASKET = V(1.02, ground(1.02, -1.3), -1.3);

export const footings: Footing[] = [
  { x: 0, z: -0.28, w: 0.6, d: 2.3, soft: 0.34, dark: 0.62 },
  { x: TABLE.x, z: TABLE.z, w: 0.6, d: 0.4, soft: 0.22, dark: 0.5 },
  { x: BASKET.x, z: BASKET.z, w: 0.44, d: 0.4, soft: 0.16, dark: 0.75 },
  { x: POLE.x, z: POLE.z, w: 0.1, d: 0.1, soft: 0.12, dark: 0.6 },
  { x: POLE.x - 0.1, z: POLE.z, w: 1.6, d: 1.6, soft: 1.3, dark: 0.13 },
];

interface Maps { teak: THREE.Texture; linen: THREE.Texture }

export function camp(matters: Matters, { teak, linen }: Maps, clock: THREE.IUniform<number>) {
  const { change, std, through } = matters;
  const group = new THREE.Group();
  const wood = weathered(matters, teak, 0.42, 'vec3(1.5, 1.34, 1.1)');
  const brass = std({ color: '#c8a055', metalness: 1, roughness: 0.32 });
  const add = (g: THREE.BufferGeometry | THREE.BufferGeometry[], m: THREE.Material, shadow = true) => {
    const mesh = new THREE.Mesh(Array.isArray(g) ? merge(g) : g, m);
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  const y = LEVEL;

  /* ---------- The lounger ---------- */

  const SEAT = 0.3, FOOT = -1.62, HIP = 0.62, WIDE = 0.66;
  const boards: THREE.BufferGeometry[] = [];
  const bolts: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    boards.push(plank([0.034, 0.08, 2.5], [s * (WIDE / 2 - 0.017), y + SEAT - 0.05, (FOOT + 0.88) / 2], [0, 0, 0], 0.007));
    for (const [z, lean] of [[FOOT + 0.24, 0.1], [0.62, -0.1]]) {
      boards.push(plank([0.042, SEAT + 0.05, 0.062], [s * (WIDE / 2 - 0.05), y + SEAT / 2 - 0.06, z], [lean, 0, 0], 0.008));
      bolts.push(new THREE.CylinderGeometry(0.009, 0.009, 0.006, 16).rotateZ(Math.PI / 2).translate(s * (WIDE / 2 + 0.001), y + SEAT - 0.045, z));
    }
    // Rails of the raised back.
    boards.push(plank([0.03, 0.055, 0.92], [s * (WIDE / 2 - 0.06), y + SEAT + 0.29, HIP + 0.29], [-0.86, 0, 0], 0.007));
    // Broad arms, for a glass or a hand.
    boards.push(plank([0.088, 0.02, 0.56], [s * (WIDE / 2 + 0.018), y + 0.56, 0.36], [0, 0, 0], 0.009));
    for (const z of [0.14, 0.58]) boards.push(plank([0.03, 0.28, 0.045], [s * (WIDE / 2 + 0.012), y + 0.41, z], [0, 0, 0], 0.006));
  }
  for (let z = FOOT + 0.05; z < HIP; z += 0.088) boards.push(plank([WIDE - 0.07, 0.017, 0.062], [0, y + SEAT - 0.014, z], [0, 0, 0], 0.005));
  for (let i = 0; i < 9; i++) { const l = i * 0.1 + 0.02; boards.push(plank([WIDE - 0.14, 0.016, 0.065], [0, y + SEAT + 0.02 + l * 0.757, HIP + l * 0.652], [-0.86, 0, 0], 0.005)); }
  boards.push(plank([WIDE + 0.004, 0.06, 0.03], [0, y + SEAT - 0.05, FOOT - 0.005], [0, 0, 0], 0.008));

  /* The mattress: five filled parts with seams between them, rising with the back */
  const spine = new THREE.CatmullRomCurve3([V(0, SEAT, FOOT + 0.015), V(0, SEAT, -1), V(0, SEAT, -0.4), V(0, SEAT, 0.2), V(0, SEAT + 0.02, HIP - 0.06), V(0, SEAT + 0.24, HIP + 0.22), V(0, SEAT + 0.62, HIP + 0.56)], false, 'catmullrom', 0.3);
  const PARTS = 6, half = WIDE / 2 - 0.045;
  const cushion = closed(skin(52, 200, (u, v) => {
    const at = spine.getPointAt(v), way = spine.getTangentAt(v), up = V(1, 0, 0).cross(way).negate().normalize();
    if (up.y < 0) up.negate();
    const a = u * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    const part = Math.abs(Math.sin(v * PARTS * Math.PI));
    const end = Math.min(1, Math.min(v, 1 - v) * 55) ** 0.5;
    const full = (0.4 + 0.6 * part ** 0.42) * (0.25 + 0.75 * end);
    const wide = half * (0.985 + 0.015 * part ** 0.5) * (0.965 + 0.035 * end);
    const x = Math.sign(c) * Math.abs(c) ** 0.32 * wide;
    // Buttons pull it in at three places on every seam.
    const pull = Math.exp(-((Math.abs(Math.abs(x) - 0.17) / 0.035) ** 2)) + Math.exp(-((x / 0.035) ** 2));
    const high = 0.043 + Math.sign(s) * Math.abs(s) ** 0.55 * 0.042 * full * (1 - 0.35 * pull * (1 - part) ** 2);
    const crease = 0.0016 * Math.sin(x * 61 + v * 170) * Math.sin(v * 410 + x * 23) * part;
    return V(x, y, 0).add(at).addScaledVector(up, high + (s > 0 ? crease : 0));
  }, (u, v) => [v * 9, u * 5]), 52, 200);
  mark(cushion, 'across', 1, (i, p) => [p.getX(i)]);
  const cloth = (name: string, paint: string, common = '', more: Record<string, string> = {}, vertex: Record<string, string> = {}, uniforms = {}) =>
    change(new THREE.MeshStandardMaterial({ normalMap: linen, normalScale: new THREE.Vector2(1.6, 1.6), roughness: 0.96, side: THREE.DoubleSide }), {
      name, uniforms, vertex, fragment: { common, map_fragment: paint, ...more },
    });
  const LINEN = 'vec3(0.78, 0.70, 0.57)', NAVY = 'vec3(0.045, 0.085, 0.15)';
  add(cushion, cloth('mattress', `
    float line = abs(vAcross);
    float stripe = smoothstep(0.0012, 0.0, abs(line - 0.205) - 0.011) + smoothstep(0.0012, 0.0, abs(line - 0.232) - 0.0035) + smoothstep(0.0012, 0.0, abs(line - 0.178) - 0.0035);
    diffuseColor.rgb = mix(${LINEN}, ${NAVY}, clamp(stripe, 0.0, 1.0) * 0.88);`, 'varying float vAcross;', {}, { common: 'attribute float across; varying float vAcross;', begin_vertex: 'vAcross = across;' }));

  /* ---------- The rest for the book ---------- */

  const leaning = new THREE.Matrix4().makeRotationX(TILT).setPosition(BOOK);
  const onRest = (g: THREE.BufferGeometry) => g.applyMatrix4(leaning);
  for (const x of [-0.215, 0.215]) boards.push(onRest(plank([0.032, 0.012, 0.35], [x, -0.0062, -0.005], [0, 0, 0], 0.004)));
  for (let i = 0; i < 6; i++) boards.push(onRest(plank([0.5, 0.009, 0.044], [0, -0.0168, -0.152 + i * 0.058], [0, 0, 0], 0.003)));
  boards.push(onRest(plank([0.52, 0.044, 0.014], [0, 0.0065, 0.163], [0, 0, 0], 0.005)));
  for (const s of [-1, 1]) {
    // Two legs a side stand on the arms and cross under the board.
    boards.push(plank([0.02, 0.42, 0.03], [s * 0.272, y + 0.665, 0.012], [0.62, 0, 0], 0.005), plank([0.02, 0.36, 0.03], [s * 0.272, y + 0.64, 0.01], [-0.5, 0, 0], 0.005));
    boards.push(plank([0.02, 0.022, 0.36], [s * 0.272, y + 0.488, 0.02], [0, 0, 0], 0.005));
    boards.push(plank([0.09, 0.02, 0.03], [s * 0.318, y + 0.492, 0.15], [0, 0, 0], 0.005), plank([0.09, 0.02, 0.03], [s * 0.318, y + 0.492, -0.1], [0, 0, 0], 0.005));
    bolts.push(new THREE.CylinderGeometry(0.008, 0.008, 0.024, 16).rotateZ(Math.PI / 2).translate(s * 0.272, y + 0.652, 0.008));
  }
  boards.push(plank([0.56, 0.018, 0.018], [0, y + 0.77, -0.105], [0, 0, 0], 0.006));

  /* ---------- The table ---------- */

  const t = TABLE;
  for (let i = 0; i < 6; i++) boards.push(plank([0.64, 0.016, 0.066], [t.x, t.y - 0.008, t.z + (i - 2.5) * 0.071], [0, 0, 0], 0.005));
  for (const s of [-1, 1]) {
    boards.push(plank([0.04, 0.03, 0.4], [t.x + s * 0.26, t.y - 0.031, t.z], [0, 0, 0], 0.005));
    for (const e of [-1, 1]) boards.push(plank([0.03, 0.46, 0.03], [t.x + s * 0.26, t.y - 0.24, t.z + e * 0.13], [e * 0.16, 0, 0], 0.006));
    boards.push(plank([0.02, 0.028, 0.32], [t.x + s * 0.26, t.y - 0.3, t.z], [0, 0, 0], 0.005));
  }
  boards.push(plank([0.5, 0.028, 0.02], [t.x, t.y - 0.3, t.z], [0, 0, 0], 0.005));

  /* A glass of water with a slice of lemon */
  const glass = V(t.x + 0.24, t.y, t.z - 0.06);
  const clearGlass = std({ color: '#ffffff', roughness: 0.03, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false });
  add(turned([[0, 0.004], [0.028, 0.004], [0.031, 0.002], [0.033, 0.006], [0.0365, 0.13], [0.0375, 0.132], [0.0385, 0.13], [0.035, 0.004], [0.03, 0], [0, 0]], 48).translate(glass.x, glass.y, glass.z), clearGlass, false);
  add(turned([[0, 0.009], [0.0315, 0.009], [0.0345, 0.092], [0, 0.0925]], 48).translate(glass.x, glass.y, glass.z), std({ color: '#cfe6e4', roughness: 0.02, transparent: true, opacity: 0.2, depthWrite: false }), false);
  const slice = new THREE.CylinderGeometry(0.024, 0.024, 0.005, 32);
  add(slice.rotateX(1.2).rotateY(0.7).translate(glass.x + 0.004, glass.y + 0.088, glass.z + 0.004), change(new THREE.MeshStandardMaterial({ roughness: 0.45 }), {
    name: 'lemon', vertex: { common: 'varying vec2 vIn;', begin_vertex: 'vIn = uv;' },
    fragment: { common: 'varying vec2 vIn;', map_fragment: `
      vec2 c = (vIn - 0.5) * 2.0; float r = length(c), a = atan(c.y, c.x);
      float wall = smoothstep(0.05, 0.0, abs(fract(a * 1.4324) - 0.5) - 0.44);
      diffuseColor.rgb = r > 0.93 ? vec3(0.8, 0.55, 0.04) : mix(vec3(0.85, 0.82, 0.6), vec3(0.82, 0.68, 0.16), smoothstep(0.84, 0.78, r) * smoothstep(0.08, 0.14, r) * wall);` },
  }), false);

  /* ---------- The parasol ---------- */

  const R = 1.52, RIBS = 8, hub = V(POLE.x - 0.09, y + TOP, POLE.z + 0.09);
  const tilt = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-0.05, 0, 0.05)).setPosition(hub);
  /** Height of the cloth below the hub, along a rib. */
  const fall = (r: number) => -0.12 * r - 0.23 * r ** 1.9;
  const canopy = (inset: number) => (u: number, v: number) => {
    const a = u * Math.PI * 2, step = (Math.PI * 2) / RIBS;
    const off = (a / step - Math.floor(a / step) - 0.5) * 2; // -1 … 1 from rib to rib
    const chord = Math.cos(step / 2) / Math.cos((off * step) / 2);
    const between = 1 - off * off;
    const r = v * R * (1 - (1 - chord) * v) * (1 - 0.018 * between * v ** 4);
    return V(Math.cos(a) * r, fall(v) - inset - 0.035 * between * Math.sin(Math.PI * Math.min(v, 0.93)) * v, Math.sin(a) * r);
  };
  const top = canopy(0);
  const cover = closed(skin(RIBS * 10, 26, top, (u, v) => [u * 34 * v, v * 6]), RIBS * 10, 26);
  mark(cover, 'hem', 2, (i) => [Math.floor(i / (RIBS * 10 + 1)) / 26, 0]);
  const valance = skin(RIBS * 24, 5, (u, v) => {
    const p = top(u, 1), a = u * RIBS * 4 * Math.PI;
    return p.add(V(0, -v * (0.1 + 0.045 * Math.abs(Math.sin(a)) ** 0.7), 0)).multiply(V(1 + 0.012 * v, 1, 1 + 0.012 * v));
  }, (u, v) => [u * 34, 6 + v * 0.5]);
  mark(valance, 'hem', 2, (i) => [1, Math.floor(i / (RIBS * 24 + 1)) / 5]);
  const parasol = cloth('parasol', `
    float band = vHem.y > 0.0 ? smoothstep(0.6, 0.64, vHem.y) * smoothstep(0.9, 0.86, vHem.y) : smoothstep(0.008, 0.0, abs(vHem.x - 0.86) - 0.016) + smoothstep(0.006, 0.0, abs(vHem.x - 0.91) - 0.006);
    diffuseColor.rgb = mix(vec3(0.83, 0.765, 0.65), ${NAVY}, clamp(band, 0.0, 1.0) * 0.85);`,
  'varying vec2 vHem;', { lights_fragment_end: through('diffuseColor.rgb * vec3(0.5, 0.43, 0.3)') },
  { common: 'attribute vec2 hem; varying vec2 vHem; uniform float clock;', begin_vertex: `vHem = hem;
    transformed.y += 0.006 * hem.x * hem.x * sin(clock * 1.7 + position.x * 2.0);
    transformed.xz += normalize(position.xz + 0.0001) * hem.y * (0.014 * sin(clock * 2.6 + atan(position.z, position.x) * 7.0) + 0.012 * sin(clock * 4.1 + position.x * 9.0));` }, { clock });
  for (const g of [cover, valance]) g.applyMatrix4(tilt);
  add([cover, valance], parasol);
  const sticks: THREE.BufferGeometry[] = [];
  for (let i = 0; i < RIBS; i++) {
    const u = i / RIBS + 0.00001;
    const line = [0.03, 0.3, 0.55, 0.8, 1.004].map((v) => canopy(0.012)(u, v));
    sticks.push(rod(line, 0.0058, 14, 7).applyMatrix4(tilt));
    sticks.push(rod([V(Math.cos(u * 6.28318) * 0.035, -0.62, Math.sin(u * 6.28318) * 0.035), line[2]], 0.0052, 3, 7).applyMatrix4(tilt));
  }
  const foot = V(POLE.x, y - 0.35, POLE.z), tip = V(0, 0.09, 0).applyMatrix4(tilt);
  boards.push(rod([foot, foot.clone().lerp(tip, 0.5), tip], 0.019, 8, 16));
  for (const [h, r, tall] of [[-0.64, 0.034, 0.06], [-0.02, 0.036, 0.045]]) bolts.push(turned([[0.0195, -tall / 2], [r, -tall / 2], [r * 0.88, 0], [r, tall / 2], [0.0195, tall / 2]], 24).translate(0, h, 0).applyMatrix4(tilt));
  bolts.push(new THREE.SphereGeometry(0.024, 20, 14).translate(0, 0.1, 0).applyMatrix4(tilt));
  // An arm for the lantern.
  const holds = foot.clone().lerp(tip, (LANTERN.y + 0.29 - foot.y) / (tip.y - foot.y));
  const hook = V(LANTERN.x, LANTERN.y + 0.315, LANTERN.z), reach = hook.clone().sub(holds).setY(0).normalize();
  bolts.push(rod([holds, holds.clone().lerp(hook, 0.5).add(V(0, 0.075, 0)), hook.clone().addScaledVector(reach, -0.012).add(V(0, 0.022, 0)), hook.clone().addScaledVector(reach, 0.012).add(V(0, 0.008, 0)), hook.clone().addScaledVector(reach, 0.006).add(V(0, -0.012, 0)), hook.clone().addScaledVector(reach, -0.012).add(V(0, -0.006, 0))], 0.0045, 48, 9));
  bolts.push(turned([[0.0195, -0.02], [0.026, -0.02], [0.026, 0.02], [0.0195, 0.02]], 20).translate(holds.x, holds.y, holds.z));

  add(boards, wood);
  add(sticks, wood);
  add(bolts, brass);

  /* ---------- A straw hat, left at the foot of the lounger ---------- */

  const hat = closed(skin(72, 64, (u, v) => {
    const a = u * Math.PI * 2;
    // From the middle of the crown out to the brim.
    const s = v * 0.36;
    let r: number, h: number;
    if (s < 0.075) { r = s; h = 0.105 - 0.014 * Math.exp(-((s / 0.04) ** 2)); }
    else if (s < 0.185) { const k = (s - 0.075) / 0.11; r = 0.075 + 0.028 * Math.sin((k * Math.PI) / 2) + 0.004 * k; h = 0.105 - 0.1 * k ** 1.35; }
    else { const k = (s - 0.185) / 0.175; r = 0.107 + 0.112 * k; h = 0.005 - 0.012 * Math.sin(k * Math.PI) + 0.022 * k ** 2 * (1 + 1.1 * Math.sin(a * 2 + 0.6) + 0.35 * Math.sin(a * 3)); }
    return V(Math.cos(a) * r * 1.0, h + 0.0012 * Math.sin(s * 900), Math.sin(a) * r * 1.13);
  }, (u, v) => [u, v]), 72, 64);
  const hatAt = new THREE.Matrix4().compose(V(0.13, y + SEAT + 0.094, -1.3), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.06, 0.7, -0.05)), V(1, 1, 1));
  add(hat.applyMatrix4(hatAt), change(new THREE.MeshStandardMaterial({ roughness: 0.85, side: THREE.DoubleSide }), {
    name: 'straw', vertex: { common: 'varying vec2 vIn;', begin_vertex: 'vIn = uv;' },
    fragment: {
      common: 'varying vec2 vIn;',
      map_fragment: `
        // Plaited straw, sewn in a spiral.
        float row = vIn.y * 46.0 + vIn.x, plait = sin(vIn.x * 6.2832 * floor(8.0 + vIn.y * 110.0) + floor(row) * 1.7);
        float seam = smoothstep(0.0, 0.16, fract(row)) * smoothstep(1.0, 0.84, fract(row));
        diffuseColor.rgb = vec3(0.66, 0.50, 0.27) * (0.72 + 0.28 * seam) * (0.9 + 0.12 * plait);
        float ribbon = smoothstep(0.405, 0.41, vIn.y) * smoothstep(0.515, 0.51, vIn.y);
        diffuseColor.rgb = mix(diffuseColor.rgb, ${NAVY}, ribbon);`,
    },
  }));

  /* ---------- Sandals, one a little askew ---------- */

  const soles: THREE.BufferGeometry[] = [], straps: THREE.BufferGeometry[] = [];
  for (const [side, x, z, turn] of [[-1, -0.56, 0.02, 0.18], [1, -0.43, -0.07, -0.05]]) {
    const outline = new THREE.Shape();
    const edge = [[0.0, 0.13], [0.03, 0.118], [0.046, 0.08], [0.044, 0.03], [0.034, -0.03], [0.034, -0.085], [0.02, -0.122], [0, -0.13], [-0.022, -0.12], [-0.034, -0.085], [-0.03, -0.03], [-0.038, 0.03], [-0.036, 0.085], [-0.02, 0.122]];
    outline.setFromPoints(new THREE.SplineCurve([...edge, edge[0]].map(([a, b]) => new THREE.Vector2(a * side, b))).getPoints(64));
    const place = new THREE.Matrix4().makeRotationY(turn).setPosition(x, ground(x, z) + 0.012, z);
    soles.push(new THREE.ExtrudeGeometry(outline, { depth: 0.012, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 3, curveSegments: 24 }).rotateX(-Math.PI / 2).applyMatrix4(place));
    for (const [z0, lean] of [[-0.055, 0.9], [-0.03, -0.75]]) straps.push(skin(20, 3, (u, v) => {
      const a = u * Math.PI;
      return V(-Math.cos(a) * 0.041, 0.012 + Math.sin(a) * 0.043, z0 + (v - 0.5) * 0.022 + Math.cos(a) * 0.024 * lean);
    }).applyMatrix4(place));
  }
  const leather = std({ color: '#7a4a28', roughness: 0.65, side: THREE.DoubleSide });
  add(soles.map((g) => { g.deleteAttribute('uv'); return g; }), leather);
  add(straps, leather);

  return { group, surface: wood };
}
