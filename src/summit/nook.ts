import * as THREE from 'three';
import { PI } from '../room/chance';
import { type Finish, Joiner } from '../room/joiner';
import { Mould, V } from '../room/shapes';
import { bow, FINE, IRON, type Make, pipe, turned } from '../room/turnery';
import { BELL, CASE, NOOK } from './land';
import type { Matters } from './matter';

/*
 * What stands in the corner on the right: a bookcase, with its back to the clouds, and a bronze
 * bell in a frame with a little roof, under whose corners hang chimes. Everything is laid out on a
 * plan of its own, whose +z is the way to the table.
 */

export const FRAME = new THREE.Matrix4().makeRotationY(NOOK.turn).setPosition(NOOK.x, 0, NOOK.z);
/** The middle of the bell's mouth. */
export const MOUTH = V(BELL.x, 0.92, BELL.z);
const BRONZE: Make = { tint: [0.17, 0.15, 0.085], sheen: [0.5, 0.75, 0] }, WORN: Make = { tint: [0.4, 0.27, 0.11], sheen: [0.62, 0.95, 0] };

export function nook({ timber, smooth }: Matters) {
  const group = new THREE.Group();
  group.applyMatrix4(FRAME);
  const at = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z);
  const add = (mesh: THREE.Mesh, to: THREE.Object3D = group) => { mesh.castShadow = mesh.receiveShadow = true; to.add(mesh); return mesh; };
  const j = new Joiner(), red: Finish = { tint: [0.39, 0.142, 0.094], grey: 0.16 }, brown: Finish = { tint: [0.4, 0.25, 0.155], grey: 0.25 };

  /* ---------- The bookcase ---------- */
  const elm: Finish = { tint: [0.5, 0.31, 0.17], grey: 0.1 }, { x: cx, z: cz, wide: cw, deep: cd, tall, foot, rows, row, y } = CASE;
  const high = foot + rows * row, upright = (x: number, up: number, z: number) => at(x, up, z, 0, 0, PI / 2);
  for (const s of [-1, 1]) j.board(V(tall, 0.032, cd), upright(cx + s * (cw / 2 + 0.016), y + tall / 2, cz), elm, 0.003);
  for (let r = 0; r <= rows; r++) j.board(V(cw, 0.026, cd - 0.012), V(cx, y + foot + r * row - 0.013, cz + 0.004), { ...elm, shade: r === rows ? 1 : 0.72 }, 0.002);
  for (let i = 0; i < 9; i++) j.board(V(high - 0.06, cw / 9 - 0.002, 0.012), at(cx - cw / 2 + ((i + 0.5) * cw) / 9, y + high / 2 + 0.03, cz - cd / 2 + 0.008, 0, 0, PI / 2), { tint: [0.4, 0.24, 0.13], grey: 0.1, shade: 0.4 }, 0.002);
  // Behind the boards, one that lets no light through between them.
  j.board(V(cw, tall - 0.04, 0.008), V(cx, y + tall / 2 + 0.02, cz - cd / 2), { tint: [0.4, 0.24, 0.13], grey: 0.2, shade: 0.3 }, 0.001);
  j.board(V(cw + 0.17, 0.034, cd + 0.07), V(cx, y + tall + 0.017, cz + 0.012), elm, 0.008);
  j.board(V(cw, foot - 0.035, 0.022), V(cx, y + (foot - 0.026) / 2, cz + cd / 2 - 0.03), elm, 0.002);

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

  /* ---------- Chimes, under the corners of its roof ---------- */
  const chimes = [0, 1, 2, 3].map((k) => {
    const hung = new THREE.Group(), m = new Mould(FINE);
    turned(m, [[0.05, -0.2], [0.052, -0.197], [0.047, -0.165], [0.04, -0.12], [0.028, -0.09], [0, -0.082]], O, BRONZE, 24);
    pipe(m, [V(0, 0.02, 0), V(0, -0.09, 0)], () => 0.0028, IRON, 5);
    pipe(m, [V(0, -0.1, 0), V(0, -0.29, 0)], () => 0.0016, IRON, 5);
    turned(m, [[0, -0.01], [0.013, 0], [0, 0.01]], V(0, -0.185, 0), IRON, 10);
    // The leaf that catches the wind.
    for (const s of [1, -1]) { const first = m.count; for (const [x, y] of [[0, -0.28], [-0.03, -0.32], [-0.022, -0.36], [0, -0.375], [0.022, -0.36], [0.03, -0.32]]) m.point(V(x, y, 0), V(0, 0, s), 0, 0, { tint: [0.3, 0.2, 0.08], sheen: [0.5, 0.9, 0] }); for (let i = 1; i < 5; i++) if (s > 0) m.faces.push(first, first + i, first + i + 1); else m.faces.push(first, first + i + 1, first + i); }
    hung.position.set(bx + (k < 2 ? 1 : -1) * (side + 0.26), 1.862, bz + (k % 2 ? 1 : -1) * 0.17);
    add(new THREE.Mesh(m.geometry(), metal), hung);
    group.add(hung);
    return hung;
  });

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
