import * as THREE from 'three';
import { PI } from '../room/chance';
import { type Finish, Joiner } from '../room/joiner';
import { Mould, stem, V, type V3 } from '../room/shapes';
import { bow, FINE, IRON, type Make, pipe, turned } from '../room/turnery';
import { BELL, CASE, PAVILION } from './land';
import type { Matters } from './matter';

/*
 * The pavilion: four pillars under a roof of grey tiles that turns up at its corners, with a bench
 * along either side, a bookcase at the back, and a lantern. Chimes hang from the corners, and
 * beside the steps there is a bronze bell in a frame of its own. Everything is laid out on the
 * pavilion's own plan, whose open front is +z.
 */

export const FRAME = new THREE.Matrix4().makeRotationY(PAVILION.turn).setPosition(PAVILION.x, 0, PAVILION.z);
const { half: HALF, floor: FLOOR } = PAVILION;
const BEAM = FLOOR + 2.28, EAVE = FLOOR + 2.42, WIDE = 2.42, RISE = 1.5;
export const LANTERN = V(0, FLOOR + 1.98, 0.12);
/** The middle of the bell's mouth. */
export const MOUTH = V(BELL.x, 0.92, BELL.z);
const BRONZE: Make = { tint: [0.17, 0.15, 0.085], sheen: [0.5, 0.75, 0] }, WORN: Make = { tint: [0.4, 0.27, 0.11], sheen: [0.62, 0.95, 0] };

/** The roof over one of its four sides: `u` from hip to hip (-1 to 1), `s` from the top (0) to the eaves (1). */
function roof(u: number, s: number, lift = 0): V3 {
  const out = 1 + 0.085 * Math.abs(u) ** 5 * s ** 3, r = WIDE * s * out, down = 1 - s;
  return V(u * r, EAVE + RISE * (0.26 * down + 0.74 * Math.abs(down) ** 1.8 * Math.sign(down)) + 0.46 * Math.abs(u) ** 5 * Math.max(s, 0) ** 4 + lift, r);
}

export function pavilion({ timber, smooth, rock }: Matters) {
  const group = new THREE.Group();
  group.applyMatrix4(FRAME);
  const quarter = (k: number) => new THREE.Matrix4().makeRotationY((k * PI) / 2);
  const at = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z);
  const add = (mesh: THREE.Mesh, to: THREE.Object3D = group) => { mesh.castShadow = mesh.receiveShadow = true; to.add(mesh); return mesh; };

  /* ---------- Tiles ---------- */
  const pan = new Mould(), rib = new Mould(), [NU, NS] = [40, 26];
  for (let v = 0; v <= NS; v++) for (let u = 0; u <= NU; u++) {
    const a = (u / NU) * 2 - 1, s = 0.03 + (0.97 * v) / NS, p = roof(a, s);
    pan.point(p, V(0, 1, 0), p.x, p.z);
    if (u && v) { const c = pan.count - 1; pan.quad(c - NU - 2, c - 1, c, c - NU - 1); }
  }
  const TILE = 0.205;
  for (let k = -11; k <= 11; k++) {
    const x = k * TILE, from = Math.max(0.05, Math.abs(x) / WIDE + 0.012);
    if (from > 0.985) continue;
    // Every tile lies over the end of the one below it.
    const n = Math.max(1, Math.round((1 - from) * WIDE * 1.18 / 0.24)), path: V3[] = [], thick: number[] = [];
    for (let i = 0; i < n; i++) for (const t of [0.02, 0.985]) {
      const s = from + ((1.012 - from) * (i + t)) / n;
      let u = Math.min(1, Math.abs(x) / (WIDE * s));
      u /= 1 + 0.085 * u ** 5 * s ** 3;
      path.push(roof(Math.sign(x) * u, s, 0.012));
      thick.push(t < 0.5 ? 0.047 : 0.053);
    }
    stem(rib, path, (i) => thick[i], 9, 1, 1, undefined, true);
  }
  const shell = new Mould(), hip = new Mould();
  for (let k = 0; k < 4; k++) {
    shell.add(rib, quarter(k));
    const line = [0.05, 0.2, 0.35, 0.5, 0.62, 0.74, 0.85, 0.94, 1].map((s) => roof(1, s, 0.07));
    line.push(roof(1, 1.035, 0.13), roof(1, 1.06, 0.24));
    const ridge = new THREE.CatmullRomCurve3(line).getPoints(40), one = new Mould();
    stem(one, ridge, (i, a) => (0.06 + 0.02 * Math.abs(Math.sin(a))) * (i > 34 ? 1 - (i - 34) * 0.09 : 1) * (i % 4 ? 1 : 1.07), 10, 1, 1, undefined, true);
    hip.add(one, quarter(k));
  }
  const pans = new Mould();
  for (let k = 0; k < 4; k++) pans.add(pan, quarter(k));
  const tiles = (name: string, more: string) => rock(name, `smoothstep(0.55, 0.95, f.y) * (n1 * 1.25 - 0.62) ${more}`, 'vec3(0.34, 0.375, 0.42)', { fragment: { map_fragment: 'c *= 0.72 + 0.5 * hash1(floor(vWorld * 4.3)); c = mix(c, vec3(0.13, 0.145, 0.15), 0.35);' } });
  const bed = tiles('pans', '+ 0.12');
  // No light comes through from either side.
  bed.shadowSide = THREE.DoubleSide;
  add(new THREE.Mesh(pans.geometry(true), bed));
  add(new THREE.Mesh(shell.geometry(), tiles('ribs', '- 0.05')));
  add(new THREE.Mesh(hip.geometry(), tiles('hips', '- 0.1')));

  /* ---------- Timber ---------- */
  const j = new Joiner(), red: Finish = { tint: [0.39, 0.142, 0.094], grey: 0.16 }, brown: Finish = { tint: [0.4, 0.25, 0.155], grey: 0.25 }, dim: Finish = { ...brown, shade: 0.42 };
  for (const x of [-1, 1]) for (const z of [-1, 1]) j.log([V(x * HALF, FLOOR + 0.06, z * HALF), V(x * HALF, FLOOR + 1.2, z * HALF), V(x * HALF, BEAM + 0.16, z * HALF)], (i) => 0.102 - i * 0.004, red, { sides: 18, uneven: 0.012 });
  for (let k = 0; k < 4; k++) {
    j.at.copy(quarter(k));
    j.board(V(HALF * 2 + 0.44, 0.17, 0.085), V(0, BEAM, HALF), red, 0.01);
    j.board(V(HALF * 2 + 0.36, 0.09, 0.15), V(0, BEAM + 0.135, HALF), { ...brown, shade: 0.7 }, 0.01);
    // A frieze of thin bars under the beam, and brackets in the corners.
    const low = BEAM - 0.36, inner = HALF - 0.1;
    if (k !== 2) {
      j.board(V(inner * 2, 0.032, 0.034), V(0, low, HALF), red, 0.003);
      for (let i = 0; i <= 12; i++) j.board(V(0.245, 0.02, 0.024), at((i / 12 - 0.5) * (inner * 2 - 0.05), low + 0.137, HALF, 0, 0, PI / 2), red, 0.002);
      for (const y of [0.085, 0.185]) for (let i = 0; i < 12; i++) if ((i + (y > 0.1 ? 1 : 0)) % 2) j.board(V((inner * 2) / 12 - 0.02, 0.018, 0.022), V(((i + 0.5) / 12 - 0.5) * (inner * 2 - 0.05), low + y, HALF), red, 0.002);
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) j.board(V(0.3 - i * 0.068, 0.05, 0.03), V(s * (inner - (0.3 - i * 0.068) / 2), low - 0.03 - i * 0.05, HALF), red, 0.006);
    }
    // Boards under the tiles, laid from side to side, and the rafters that carry them.
    const COURSES = 22, ACROSS = 16, under = new Mould({ tint: 3, look: 4, shade: 1 });
    for (let n = 0; n < COURSES; n++) for (let i = 0; i <= ACROSS; i++) {
      const u = (i / ACROSS) * 2 - 1, wood = { tint: [...brown.tint!], look: [(n * 0.618 + k * 0.29) % 1, 0.25, 0, 0], shade: [0.42 + 0.13 * (((n * 7 + k) % 5) / 4)] };
      const [a, b] = [0, 1].map((t) => { const p = roof(u, 0.05 + (0.945 * (n + t)) / COURSES, -0.07); return under.point(p, V(0, -0.8, -0.6), p.x, p.z + n * 0.13, wood); });
      if (i) under.quad(a, b, b - 2, a - 2);
    }
    j.mould.add(under, j.at);
    for (let i = -7; i <= 7; i++) {
      const x = i * 0.3, from = Math.max(0.16, Math.abs(x) / WIDE + 0.03);
      if (from > 0.95) continue;
      j.log(Array.from({ length: 7 }, (_, n) => { const s = from + ((0.975 - from) * n) / 6, u = Math.sign(x) * Math.min(0.99, Math.abs(x) / (WIDE * s)); return roof(u, s, -0.115); }), 0.032, { ...brown, shade: 0.5 }, { sides: 7 });
    }
    j.log([0.1, 0.4, 0.7, 0.9, 1.01].map((s) => roof(1, s, -0.14)), 0.06, { ...red, shade: 0.55 }, { sides: 9 });
    j.board(V(WIDE * 2 - 0.3, 0.06, 0.03), V(0, EAVE - 0.075, WIDE - 0.02), { ...red, shade: 0.8 }, 0.004);
  }
  j.at.identity();
  // Under the roof: a square of beams laid over the corners, with a post for the tip of the roof.
  for (const [y, r] of [[BEAM + 0.3, 1.02], [BEAM + 0.62, 0.62]]) for (let k = 0; k < 4; k++) j.board(V(r * 2 + 0.12, 0.1, 0.09), at(Math.sin((k * PI) / 2) * r, y, Math.cos((k * PI) / 2) * r, 0, (k * PI) / 2), dim, 0.006);
  for (const ry of [PI / 4, -PI / 4]) j.board(V(HALF * 2.8, 0.13, 0.1), at(0, BEAM + 0.19, 0, 0, ry), dim, 0.006);
  j.log([V(0, BEAM + 0.1, 0), V(0, EAVE + RISE - 0.12, 0)], 0.07, dim);
  // Benches down both sides, with a back to lean on.
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) j.board(V(HALF * 2 - 0.24, 0.036, 0.122), at(s * (HALF - 0.36 + i * 0.128), FLOOR + 0.44, 0, 0, PI / 2), brown, 0.007);
    for (const z of [-1.1, -0.37, 0.37, 1.1]) j.board(V(0.36, 0.42, 0.05), V(s * (HALF - 0.23), FLOOR + 0.21, z), { ...brown, shade: 0.6 }, 0.006);
    for (let i = 0; i < 17; i++) { const z = (i / 16 - 0.5) * (HALF * 2 - 0.34); j.log([V(s * (HALF - 0.02), FLOOR + 0.45, z), V(s * (HALF + 0.09), FLOOR + 0.6, z), V(s * (HALF + 0.12), FLOOR + 0.75, z), V(s * (HALF + 0.1), FLOOR + 0.88, z)], 0.0125, red, { sides: 7 }); }
    j.log([V(s * (HALF + 0.1), FLOOR + 0.9, -HALF + 0.05), V(s * (HALF + 0.105), FLOOR + 0.9, 0), V(s * (HALF + 0.1), FLOOR + 0.9, HALF - 0.05)], 0.028, red, { sides: 10 });
    // A low rail on either side of the entrance.
    j.board(V(0.62, 0.06, 0.09), V(s * 1.1, FLOOR + 0.47, HALF), red, 0.006);
    for (let i = 0; i < 5; i++) j.board(V(0.42, 0.024, 0.03), at(s * (0.86 + i * 0.12), FLOOR + 0.24, HALF, 0, 0, PI / 2), red, 0.003);
  }

  /* ---------- The bookcase ---------- */
  const elm: Finish = { tint: [0.5, 0.31, 0.17], grey: 0.1 }, { x: cx, z: cz, wide: cw, deep: cd, tall, foot, rows, row } = CASE;
  const high = foot + rows * row, upright = (x: number, y: number, z: number) => at(x, y, z, 0, 0, PI / 2);
  for (const s of [-1, 1]) j.board(V(tall, 0.032, cd), upright(cx + s * (cw / 2 + 0.016), FLOOR + tall / 2, cz), elm, 0.003);
  for (let r = 0; r <= rows; r++) j.board(V(cw, 0.026, cd - 0.012), V(cx, FLOOR + foot + r * row - 0.013, cz + 0.004), { ...elm, shade: r === rows ? 1 : 0.72 }, 0.002);
  for (let i = 0; i < 9; i++) j.board(V(high - 0.06, cw / 9 - 0.002, 0.012), at(cx - cw / 2 + ((i + 0.5) * cw) / 9, FLOOR + high / 2 + 0.03, cz - cd / 2 + 0.008, 0, 0, PI / 2), { tint: [0.4, 0.24, 0.13], grey: 0.1, shade: 0.4 }, 0.002);
  // Behind the boards, one that lets no light through between them.
  j.board(V(cw, tall - 0.04, 0.008), V(cx, FLOOR + tall / 2 + 0.02, cz - cd / 2), { tint: [0.4, 0.24, 0.13], grey: 0.2, shade: 0.3 }, 0.001);
  j.board(V(cw + 0.17, 0.034, cd + 0.07), V(cx, FLOOR + tall + 0.017, cz + 0.012), elm, 0.008);
  j.board(V(cw, foot - 0.035, 0.022), V(cx, FLOOR + (foot - 0.026) / 2, cz + cd / 2 - 0.03), elm, 0.002);

  /* ---------- The bell ---------- */
  const [bx, bz] = [BELL.x, BELL.z], side = 0.46;
  for (const s of [-1, 1]) {
    j.log([V(bx + s * (side + 0.05), -0.2, bz), V(bx + s * side, 0.9, bz), V(bx + s * (side - 0.03), 1.86, bz)], (i) => 0.058 - i * 0.003, red, { sides: 14, uneven: 0.02 });
    for (const t of [-1, 1]) j.log([V(bx + s * (side + 0.045), 0.46, bz), V(bx + s * (side + 0.05), -0.06, bz + t * 0.36)], 0.028, red, { sides: 9 });
  }
  j.log([V(bx - side - 0.2, 1.72, bz), V(bx, 1.735, bz), V(bx + side + 0.2, 1.72, bz)], 0.052, red, { sides: 12 });
  j.board(V(side * 2 - 0.04, 0.06, 0.04), V(bx, 0.42, bz), red, 0.005);
  for (const s of [-1, 1]) j.board(V(side * 2 + 0.62, 0.028, 0.23), at(bx, 1.93, bz + s * 0.095, s * 0.5), { ...brown, grey: 0.5, moss: 0.3 }, 0.004);
  j.log([V(bx - side - 0.32, 1.985, bz), V(bx + side + 0.32, 1.985, bz)], 0.022, brown, { sides: 8 });
  add(j.mesh(timber));

  const metal = smooth('metal'), bell = new THREE.Group(), cast = new Mould(FINE), O = V(0, 0, 0);
  // Down from where it hangs: shoulders, three bands, a lip that has been rubbed bright.
  turned(cast, [[0.19, 0.012], [0.2, 0], [0.218, 0.003], [0.221, 0.02], [0.213, 0.045], [0.205, 0.07], [0.209, 0.076], [0.209, 0.086], [0.203, 0.092], [0.198, 0.17], [0.2025, 0.176], [0.2025, 0.186], [0.197, 0.192], [0.192, 0.3], [0.196, 0.306], [0.196, 0.316], [0.19, 0.322], [0.182, 0.4], [0.168, 0.447], [0.14, 0.482], [0.09, 0.502], [0.035, 0.51], [0, 0.511]], O, (i) => (i < 4 ? WORN : BRONZE), 48);
  turned(cast, [[0.19, 0.012], [0.178, 0.1], [0.172, 0.3], [0.15, 0.42], [0, 0.46]], O, { tint: [0.05, 0.045, 0.03], sheen: [0.3, 0.5, 0] }, 40);
  for (let k = 0; k < 4; k++) for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) {
    const turn = (k * PI) / 2 + (a - 1) * 0.3 + PI / 4, y = 0.338 + b * 0.028, r = 0.188 - b * 0.0035;
    pipe(cast, [V(Math.cos(turn) * r, y, Math.sin(turn) * r), V(Math.cos(turn) * (r + 0.013), y + 0.001, Math.sin(turn) * (r + 0.013)), V(Math.cos(turn) * (r + 0.015), y + 0.001, Math.sin(turn) * (r + 0.015))], (i) => [0.0085, 0.0065, 0.0001][i], BRONZE, 8);
  }
  for (const s of [-1, 1]) turned(cast, [[0, 0.004], [0.036, 0.004], [0.04, 0], [0.036, -0.002]], O, WORN, 24, (p) => { const [x, y, z] = [p.x, p.y, p.z]; p.set(x, 0.125 + z, s * (0.203 + y)); });
  pipe(cast, bow([V(-0.045, 0.505, 0), V(-0.05, 0.56, 0), V(0, 0.6, 0), V(0.05, 0.56, 0), V(0.045, 0.505, 0)], 16), () => 0.013, BRONZE, 9);
  cast.at.forEach((_, i) => { if (i % 3 === 1) cast.at[i] -= 0.72; });
  add(new THREE.Mesh(cast.geometry(), metal), bell);
  const shackle = new Mould(FINE);
  pipe(shackle, bow([V(0, 0.062, 0.05), V(0, 0, 0.056), V(0, -0.115, 0.03), V(0, -0.135, 0), V(0, -0.115, -0.03), V(0, 0, -0.056), V(0, 0.062, -0.05), V(0, 0.075, 0), V(0, 0.062, 0.05)], 30), () => 0.008, IRON, 8);
  add(new THREE.Mesh(shackle.geometry(), metal), bell);
  bell.position.set(bx, MOUTH.y + 0.72, bz);
  // A short beam on two ropes to strike it with.
  const striker = new THREE.Group(), beam = new Joiner(), REACH = 0.71, REST = 0.36;
  beam.log([V(0, 0, 0.42), V(0, 0, 0)], 0.036, { tint: [0.6, 0.44, 0.27], grey: 0.4 }, { sides: 14 });
  add(beam.mesh(timber), striker);
  const ropes = [-1, 1].map((s) => {
    const rope = new Mould(FINE);
    pipe(rope, [V(0, 0, 0), V(0, 0.5, 0), V(0, 1, 0)], () => 0.0055, { tint: [0.34, 0.27, 0.17], sheen: [0.05, 0, 0] }, 7);
    const mesh = add(new THREE.Mesh(rope.geometry(), metal));
    return { mesh, along: 0.21 + s * 0.13 };
  });
  add(new THREE.Mesh((() => { const arm = new Joiner(); for (const s of [-1, 1]) arm.board(V(0.62, 0.045, 0.04), at(bx + s * 0.05, 1.79, bz + 0.33, 0, PI / 2), red, 0.004); return arm.mould.geometry(); })(), timber));
  group.add(bell, striker);

  /* ---------- Chimes ---------- */
  const chimes = [0, 1, 2, 3].map((k) => {
    const hung = new THREE.Group(), m = new Mould(FINE);
    turned(m, [[0.05, -0.2], [0.052, -0.197], [0.047, -0.165], [0.04, -0.12], [0.028, -0.09], [0, -0.082]], O, BRONZE, 24);
    pipe(m, [V(0, 0.02, 0), V(0, -0.09, 0)], () => 0.0028, IRON, 5);
    pipe(m, [V(0, -0.1, 0), V(0, -0.29, 0)], () => 0.0016, IRON, 5);
    turned(m, [[0, -0.01], [0.013, 0], [0, 0.01]], V(0, -0.185, 0), IRON, 10);
    // The leaf that catches the wind.
    for (const s of [1, -1]) { const first = m.count; for (const [x, y] of [[0, -0.28], [-0.03, -0.32], [-0.022, -0.36], [0, -0.375], [0.022, -0.36], [0.03, -0.32]]) m.point(V(x, y, 0), V(0, 0, s), 0, 0, { tint: [0.3, 0.2, 0.08], sheen: [0.5, 0.9, 0] }); for (let i = 1; i < 5; i++) if (s > 0) m.faces.push(first, first + i, first + i + 1); else m.faces.push(first, first + i + 1, first + i); }
    hung.position.copy(roof(1, 1.02, -0.06).applyMatrix4(quarter(k)));
    add(new THREE.Mesh(m.geometry(), metal), hung);
    group.add(hung);
    return hung;
  });

  /* ---------- The lantern ---------- */
  const paper = new Mould(FINE), frame = new Mould(FINE);
  const cheek = (t: number) => 0.075 + 0.07 * Math.sin(PI * (0.1 + 0.8 * t)) ** 0.8;
  turned(paper, Array.from({ length: 13 }, (_, i) => [cheek(i / 12), -0.13 + 0.26 * (i / 12)] as [number, number]), O, { tint: [0.72, 0.56, 0.36], sheen: [0.1, 0, 0] }, 40);
  for (let i = 0; i < 10; i++) { const a = (i / 10) * PI * 2; pipe(frame, Array.from({ length: 11 }, (_, k) => { const r = cheek(k / 10) + 0.002; return V(Math.cos(a) * r, -0.13 + 0.026 * k, Math.sin(a) * r); }), () => 0.0022, IRON, 5); }
  for (const y of [-0.13, 0.13]) turned(frame, [[0, y - 0.008], [0.08, y - 0.008], [0.084, y], [0.08, y + 0.008], [0, y + 0.008]], O, { tint: [0.11, 0.035, 0.02], sheen: [0.4, 0, 0] }, 28);
  pipe(frame, [V(0, 0.13, 0), V(0, BEAM + 0.13 - LANTERN.y, 0)], () => 0.004, IRON, 6);
  pipe(frame, [V(0, -0.135, 0), V(0, -0.27, 0)], (i) => 0.012 - i * 0.004, { tint: [0.42, 0.05, 0.03], sheen: [0.1, 0, 0] }, 9);
  const glowing = smooth('paper', { emissive: new THREE.Color(1, 0.47, 0.15), emissiveIntensity: 0 });
  const lantern = new THREE.Group();
  const lit = new THREE.Mesh(paper.geometry(), glowing);
  lantern.add(lit);
  add(new THREE.Mesh(frame.geometry(), metal), lantern);
  lantern.position.copy(LANTERN);
  group.add(lantern);
  const lamp = new THREE.PointLight(new THREE.Color(1, 0.56, 0.24), 0, 13, 2);
  lamp.position.copy(LANTERN).add(V(0, -0.05, 0.1));
  group.add(lamp);

  // The tip of the roof, like a gourd.
  const tip = new Mould(FINE);
  turned(tip, [[0.2, -0.1], [0.17, 0.02], [0.1, 0.05], [0.085, 0.09], [0.12, 0.14], [0.135, 0.2], [0.11, 0.27], [0.05, 0.31], [0.045, 0.335], [0.075, 0.38], [0.078, 0.42], [0.045, 0.47], [0.012, 0.51], [0, 0.56]], V(0, EAVE + RISE, 0), { tint: [0.085, 0.09, 0.1], sheen: [0.35, 0, 0] }, 28);
  add(new THREE.Mesh(tip.geometry(), metal));

  // How long after it has been drawn back the beam meets the bell, in seconds; src/sound.ts waits as long.
  const STRIKES = 0.8;
  let struck = -1, loud = 0;
  const swing = (gap: number, t: number) => {
    const rise = REACH - Math.sqrt(REACH * REACH - (gap - REST) ** 2);
    striker.position.set(bx, MOUTH.y + 0.125 + rise, bz + 0.206 + gap - 0.12);
    ropes.forEach(({ mesh, along }) => {
      mesh.position.copy(striker.position).add(V(0, 0.03, along));
      const top = V(bx, 1.79, bz + 0.33 + (along - 0.21)), d = top.clone().sub(mesh.position);
      mesh.scale.set(1, d.length(), 1);
      mesh.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
    });
    bell.rotation.x = loud * 0.028 * Math.sin(t * 5.2);
  };
  swing(REST, 0);
  return {
    group,
    /** The lantern under the roof, 0 to 1. */
    burn(on: number): void { glowing.emissiveIntensity = on * 0.16; lamp.intensity = on * 0.62; },
    /** Strike the bell; false while it is still being struck. */
    ring(calm: boolean): boolean {
      if (struck >= 0) return false;
      if (!calm) struck = 0;
      return true;
    },
    /** Chimes in the wind, and the beam on its way to the bell and back. True while the bell is moved. */
    live(dt: number, clock: number): boolean {
      const gust = 0.55 + 0.45 * Math.sin(clock * 0.43);
      chimes.forEach((c, k) => { c.rotation.set(0.1 * gust * Math.sin(clock * 2.1 + k * 1.7), k * 1.57 + 0.4 * Math.sin(clock * 0.7 + k), 0.12 * gust * Math.sin(clock * 2.6 + k * 2.3)); });
      lantern.rotation.set(0.018 * Math.sin(clock * 1.3), 0, 0.022 * gust * Math.sin(clock * 1.7));
      loud *= Math.exp(-dt * 0.5);
      if (struck < 0) { if (loud > 0.001) swing(REST, clock); return loud > 0.02; }
      const before = struck;
      struck += dt;
      const ease = THREE.MathUtils.smootherstep, t = struck;
      // Drawn back, let go, and swinging out.
      const gap = t < 0.55 ? REST + 0.2 * ease(t, 0, 0.55) : t < STRIKES ? THREE.MathUtils.lerp(REST + 0.2, 0.125, ((t - 0.55) / (STRIKES - 0.55)) ** 2) : REST + (0.125 - REST) * Math.exp(-(t - STRIKES) * 1.4) * Math.cos((t - STRIKES) * 3.7);
      if (before < STRIKES && t >= STRIKES) loud = 1;
      swing(gap, clock);
      if (t > 4.6) { struck = -1; swing(REST, clock); }
      return true;
    },
  };
}
