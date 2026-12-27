import * as THREE from 'three';
import { lerp, noise, PI, sin } from '../room/chance';
import { Mould, V, type V3 } from '../room/shapes';
import { bow, BRASS, FINE, IRON, type Make, pipe, turned } from '../room/turnery';
import { TENT } from './land';
import type { Matters } from './matter';

/*
 * A tent for the night, beside the table: canvas over a ridge pole, pegged down, with its flaps
 * tied back; inside a sleeping bag, a rucksack, and a lantern by which it glows after dark. It is
 * laid out on a plan of its own: x across it, z out of the door.
 */

const { wide: W, long: L, high: H } = TENT;
const FRAME = new THREE.Matrix4().makeRotationY(TENT.turn).setPosition(TENT.x, 0, TENT.z);
/** Where its lantern hangs. */
const HANG = V(0.1, 0.86, 0.3);
const WARM = new THREE.Color(1, 0.55, 0.22);

export function tent({ underCanvas }: Matters) {
  const group = new THREE.Group();
  group.applyMatrix4(FRAME);
  const add = <T extends THREE.Mesh>(mesh: T): T => { mesh.castShadow = mesh.receiveShadow = true; group.add(mesh); return mesh; };

  /* ---------- Canvas ---------- */
  const { canvas, inside, lampAt, glow } = underCanvas();
  const cloth = new Mould({ loose: 1 });
  /** A piece of it through `at`, so many metres along u and v, whose outer side is where `out` points; `loose`: how much the wind makes of it. */
  const piece = (nu: number, nv: number, size: [number, number], out: V3, loose: number, at: (u: number, v: number) => V3) => {
    const here = at(0.5, 0.5), outwards = at(0.52, 0.5).sub(here).cross(at(0.5, 0.52).sub(here)).dot(out) > 0;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      cloth.point(at(i / nu, j / nv), out, (i / nu) * size[0], (j / nv) * size[1], { loose: [loose * sin((PI * i) / nu) * sin((PI * j) / nv)] });
      if (i && j) { const c = cloth.count - 1, b = c - nu - 1; if (outwards) cloth.quad(b - 1, b, c, c - 1); else cloth.quad(b - 1, c - 1, c, b); }
    }
  };
  const slope = Math.hypot(W, H);
  for (const s of [-1, 1]) {
    const out = V((s * H) / slope, W / slope, 0);
    // From the ridge down to the pegs, five on either side; between them the hem lifts a little.
    piece(48, 22, [2 * L, slope], out, 1, (u, v) => {
      const a = u * 2 - 1, loose = sin(2 * PI * u * 2) ** 2;
      const p = V(s * (W * v - 0.03 * loose * v ** 5), lerp(H - 0.03 * (1 - a * a), 0.03 + 0.035 * loose, v), a * (L + 0.07));
      // It sags towards the middle, and is drawn into creases that run up from the pegs.
      return p.addScaledVector(out, -0.055 * sin(PI * v) * (1 - 0.55 * a ** 4) + 0.011 * v * (1 - v) * 4 * noise(u * 11 + s * 5, v * 1.6) + 0.006 * v * v * Math.cos(8 * PI * u) * noise(u * 23, v * 7 + s));
    });
  }
  // The back is closed.
  piece(20, 18, [2 * W, H], V(0, 0, -1), 0.6, (u, v) => V((u * 2 - 1) * W * v, H * (1 - v) + 0.015, -L + 0.045 * sin(PI * v) * sin(PI * u) + 0.01 * noise(u * 6, v * 5)));
  // Each flap is gathered to the side, and tied half-way up.
  const TIE = 0.58;
  const inner = (t: number) => (t < TIE ? 0.5 * W * (t / TIE) ** 1.5 : W * lerp(0.5, 0.64, ((t - TIE) / (1 - TIE)) ** 0.6));
  for (const s of [-1, 1]) piece(40, 34, [W, H], V(0, 0, 1), 0, (u, t) => {
    const from = W * t * 0.985, to = inner(t), kept = from ? (from - to) / from : 1;
    const tight = Math.exp(-(((t - TIE) / 0.09) ** 2)), fold = 0.034 * (1 - kept) ** 1.4 * Math.min(1, t * 3) * (1 - 0.6 * tight);
    return V(s * lerp(from, to, u), H * (1 - t) + 0.02, L - 0.03 + (1 - 0.35 * u) * fold * sin(u * PI * 9 + 0.7 * sin(t * 5)) + 0.03 * tight * u);
  });
  add(new THREE.Mesh(cloth.geometry(true), canvas));

  /* ---------- Poles and pegs ---------- */
  const still = new Mould(FINE), ash: Make = { tint: [0.36, 0.215, 0.09], sheen: [0.3, 0, 0] }, hemp: Make = { tint: [0.42, 0.35, 0.23], sheen: [0.1, 0, 0] };
  /** A round stick, closed at both ends. */
  const stick = (from: V3, to: V3, r: number, sides: number) => pipe(still, [from, from.clone().lerp(to, 0.001), from.clone().lerp(to, 0.5), from.clone().lerp(to, 0.999), to], (i) => (i % 4 ? r : 0.0005), ash, sides);
  for (const z of [L - 0.02, 0.05 - L]) stick(V(0, -0.05, z), V(0, H + 0.085, z), 0.017, 12);
  stick(V(0, H - 0.06, -L), V(0, H - 0.06, L), 0.016, 10);
  const peg = (at: V3, away: V3) => stick(at.clone().addScaledVector(away, 0.035).setY(0.075), at.clone().addScaledVector(away, -0.02).setY(-0.12), 0.011, 7);
  for (const s of [-1, 1]) {
    for (let k = 0; k < 5; k++) {
      const at = V(s * (W + 0.055), 0, (k / 2 - 1) * (L + 0.05));
      peg(at, V(s, 0, 0));
      pipe(still, [V(s * (W - 0.01), 0.035, at.z), V(s * (W + 0.03), 0.05, at.z + 0.008), V(s * (W + 0.075), 0.045, at.z)], () => 0.0032, hemp, 6);
    }
    // The bands that hold the flaps.
    const x = s * W * 0.536, y = H * (1 - TIE) + 0.02;
    pipe(still, Array.from({ length: 17 }, (_, i) => { const a = (i / 16) * PI * 2; return V(x + Math.cos(a) * 0.046, y + 0.012 * Math.cos(a) * s, L - 0.018 + Math.sin(a) * 0.036); }), () => 0.007, hemp, 7);
    // A line at either end keeps the ridge taut.
    const end = V(0.06 * s, 0, s * (L + 0.95)), top = V(0, H + 0.04, s * (L - 0.02));
    peg(end, V(0, 0, s));
    pipe(still, [top, top.clone().lerp(end, 0.5).add(V(0, -0.012, 0)), end.clone().setY(0.055)], () => 0.0034, hemp, 6);
    pipe(still, bow([top.clone().add(V(0.02, 0.012, 0)), top.clone().add(V(0, 0.012, 0.02)), top.clone().add(V(-0.02, 0.012, 0)), top.clone().add(V(0, 0.012, -0.02)), top.clone().add(V(0.02, 0.012, 0))], 12), () => 0.0045, hemp, 6);
  }

  /* ---------- What is in it ---------- */
  const soft = new Mould(FINE), RED: Make = { tint: [0.33, 0.05, 0.03], sheen: [0.22, 0, 0] }, LINEN: Make = { tint: [0.6, 0.52, 0.38], sheen: [0.05, 0, 0] }, MOSS: Make = { tint: [0.105, 0.135, 0.06], sheen: [0.12, 0, 0] };
  const like = (make: Make) => make as unknown as Record<string, number[]>;
  /** Something stuffed that lies on the ground: `half` its width, from z to z, and how high it is at each place. */
  const stuffed = (x0: number, z0: number, z1: number, [nu, nv]: [number, number], half: (t: number) => number, high: (t: number, u: number) => number, make: (t: number) => Make) => {
    for (let b = 0; b <= nv; b++) for (let a = 0; a <= nu; a++) {
      const t = b / nv, u = (a / nu) * 2 - 1, end = Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 14));
      soft.point(V(x0 + u * half(t), 0.04 + high(t, u) * Math.sqrt(Math.max(0, 1 - Math.abs(u) ** 3.2)) * end, lerp(z0, z1, t)), V(0, 1, 0), u, t, like(make(t)));
      if (a && b) { const c = soft.count - 1; soft.quad(c - 1, c, c - nu - 1, c - nu - 2); }
    }
  };
  // A sleeping bag, quilted across, its top turned back; the pillow is near the door, where one sees the stars.
  stuffed(0.36, 0.62, -1.04, [22, 110], (t) => 0.34 - 0.08 * t, (t, u) => (0.13 + 0.03 * sin(PI * t)) * (0.8 + 0.2 * Math.abs(sin(t * PI * 13)) ** 0.5) + (t < 0.15 ? 0.035 : 0) + 0.008 * noise(u * 3, t * 14), (t) => (t < 0.15 ? LINEN : RED));
  stuffed(0.36, 0.98, 0.64, [20, 20], () => 0.24, (t, u) => 0.12 - 0.03 * Math.exp(-((u * u + (2 * t - 1) ** 2) * 5)) + 0.008 * noise(u * 5, t * 5), () => LINEN);
  // A rucksack beside it, with a rolled mat on it, clear of the canvas.
  const pack = new Mould(FINE), boxy = (k: number) => (p: V3, a: number) => { const c = Math.cos(a), s = Math.sin(a), r = (c ** 4 + s ** 4) ** -0.25; p.x *= r; p.z *= r * k; };
  turned(pack, [[0, 0], [0.13, 0], [0.155, 0.025], [0.165, 0.12], [0.165, 0.27], [0.15, 0.37], [0.12, 0.42], [0, 0.44]], V(0, 0, 0), MOSS, 40, boxy(0.68));
  turned(pack, [[0, 0.395], [0.15, 0.39], [0.165, 0.4], [0.163, 0.44], [0.13, 0.475], [0, 0.488]], V(0, 0, 0.012), { tint: [0.08, 0.105, 0.045], sheen: [0.12, 0, 0] }, 40, boxy(0.72));
  turned(pack, [[0, 0.05], [0.095, 0.05], [0.105, 0.07], [0.105, 0.2], [0.09, 0.225], [0, 0.23]], V(0, 0, 0.095), MOSS, 32, boxy(0.5));
  for (const s of [-1, 1]) pipe(pack, bow([V(s * 0.085, 0.46, 0.09), V(s * 0.087, 0.4, 0.135), V(s * 0.085, 0.3, 0.122), V(s * 0.08, 0.235, 0.15)], 14), () => 0.0075, { tint: [0.16, 0.075, 0.03], sheen: [0.3, 0, 0] }, 7);
  pipe(pack, [V(-0.23, 0.535, 0.01), V(-0.228, 0.535, 0.01), V(0, 0.537, 0.01), V(0.228, 0.535, 0.01), V(0.23, 0.535, 0.01)], (i) => (i % 4 ? 0.062 : 0.001), { tint: [0.09, 0.14, 0.17], sheen: [0.1, 0, 0] }, 18);
  for (const s of [-1, 1]) pipe(pack, Array.from({ length: 21 }, (_, i) => { const a = (i / 20) * PI * 2; return V(s * 0.12, 0.535 + Math.cos(a) * 0.064, 0.01 + Math.sin(a) * 0.064); }), () => 0.006, { tint: [0.16, 0.075, 0.03], sheen: [0.3, 0, 0] }, 6);
  soft.add(pack, new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-0.1, 0.35, 0)).scale(V(0.84, 0.84, 0.84)).setPosition(-0.29, 0.045, -0.3));
  // The ground sheet, and a mat under the bag.
  const flat = (x0: number, x1: number, z0: number, z1: number, y: number, make: Make) => {
    const first = still.count;
    for (const [x, z] of [[x0, z0], [x0, z1], [x1, z1], [x1, z0]]) still.point(V(x, y, z), V(0, 1, 0), 0, 0, like(make));
    still.quad(first, first + 1, first + 2, first + 3);
  };
  flat(-W + 0.03, W - 0.03, -L + 0.02, L - 0.05, 0.022, { tint: [0.085, 0.08, 0.06], sheen: [0.15, 0, 0] });
  flat(0, 0.73, -1.1, 1.02, 0.036, { tint: [0.09, 0.14, 0.17], sheen: [0.1, 0, 0] });

  /* ---------- Its lantern ---------- */
  pipe(still, [V(HANG.x, HANG.y + 0.15, HANG.z), V(HANG.x * 0.4, H - 0.1, HANG.z), V(0, H - 0.045, HANG.z)], () => 0.003, hemp, 6);
  turned(still, [[0, 0.15], [0.012, 0.148], [0.016, 0.13], [0.046, 0.108], [0.05, 0.1], [0.046, 0.097], [0, 0.097]], HANG, BRASS, 28);
  turned(still, [[0, -0.01], [0.044, -0.01], [0.048, -0.003], [0.048, 0.014], [0.042, 0.019], [0, 0.019]], HANG, BRASS, 28);
  for (let i = 0; i < 4; i++) { const a = (i / 4) * PI * 2 + 0.4; pipe(still, [V(Math.cos(a) * 0.044, 0.01, Math.sin(a) * 0.044).add(HANG), V(Math.cos(a) * 0.044, 0.1, Math.sin(a) * 0.044).add(HANG)], () => 0.0018, IRON, 5); }
  turned(still, [[0.026, 0.019], [0.034, 0.04], [0.035, 0.062], [0.028, 0.088], [0.022, 0.097]], HANG, { tint: [0.6, 0.57, 0.5], sheen: [0.7, 0, 0] }, 24);
  add(new THREE.Mesh(soft.geometry(true), inside));
  add(new THREE.Mesh(still.geometry(), inside));
  const flame = new THREE.MeshBasicMaterial({ color: WARM, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const globe = new THREE.Mesh(new THREE.SphereGeometry(0.036, 20, 14), flame);
  globe.position.copy(HANG).y += 0.056;
  globe.scale.y = 1.15;
  globe.renderOrder = 7;
  group.add(globe);
  lampAt.value.copy(globe.position).applyMatrix4(FRAME);

  return {
    group,
    /** The lantern, 0 to 1; `brightness`: how bright a flame is to the eye at this hour. */
    burn(on: number, brightness: number): void {
      glow.value.set(WARM.r, WARM.g, WARM.b).multiplyScalar(0.05 * on);
      flame.color.copy(WARM).multiplyScalar(3 * on * brightness);
      globe.visible = on > 0.01;
    },
  };
}
