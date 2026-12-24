import * as THREE from 'three';
import { dice, PI } from '../room/chance';
import { LEAF, pineLimb } from '../room/growth';
import { Mould, stem, V, type V3 } from '../room/shapes';
import { ground, PINE } from './land';
import type { Matters } from './matter';

/* The old pine to the left of the table. The wind has bent it, and its boughs lie one over the other like shelves; the longest of them reaches out over the brink before the reader. */

const TRUNK: [number, number, number][] = [[0, -0.4, 0], [0.02, 0.12, 0.01], [0.09, 0.62, -0.03], [0.3, 1.15, -0.1], [0.42, 1.65, -0.24], [0.27, 2.15, -0.34], [0.12, 2.65, -0.28], [0.24, 3.15, -0.16], [0.5, 3.6, -0.1], [0.62, 3.95, -0.12]];
/** From which height, which way (degrees, clockwise from straight ahead), how long, and how much it rises. */
const BOUGHS: [number, number, number, number][] = [
  [1.72, 112, 1.9, -0.05], [2.3, 84, 3.1, 0.12], [1.95, -62, 2.2, 0.1], [2.55, -130, 1.9, 0.15], [2.75, 30, 2.2, 0.12], [3.05, -30, 1.8, 0.2],
  [3.2, 118, 2.3, 0.18], [3.45, -95, 1.7, 0.22], [3.7, 60, 1.6, 0.25], [3.9, 170, 1.25, 0.25], [3.95, -20, 1.15, 0.35], [2.05, 172, 1.7, 0.02],
];

export function pine({ bark, shade }: Matters, needled: THREE.Material): THREE.Group {
  const roll = dice(58), group = new THREE.Group();
  const wood = new Mould(LEAF), leaves = new Mould(LEAF);
  const spine = new THREE.CatmullRomCurve3(TRUNK.map((p) => V(...p)));
  const path = spine.getPoints(44), thick = (y: number) => 0.045 + 0.2 * (1 - THREE.MathUtils.clamp(y / 4.1, 0, 1)) ** 0.85;
  stem(wood, path, (i, a) => {
    const y = path[i].y, flare = Math.exp(-Math.max(y + 0.1, 0) * 4.2);
    return thick(y) * (1 + 0.05 * Math.sin(a * 3 + y * 2.4) + 0.04 * Math.sin(a * 5 - y * 3)) + flare * (0.13 + 0.12 * Math.max(0, Math.cos(a * 5 + 0.6)));
  }, 20, 2, 0.62, (i) => ({ leaf: [1, path[i].y / 4.6, 0] }));
  // Its roots hold on to the rock.
  for (let i = 0; i < 7; i++) {
    const a = i * 0.93 + roll() * 0.4, long = roll.between(0.5, 1.15), y0 = ground(PINE.x, PINE.z);
    const root = Array.from({ length: 6 }, (_, k) => { const r = 0.14 + (long * k) / 5, b = a + 0.25 * Math.sin(k * 1.4 + i), x = Math.cos(b) * r, z = Math.sin(b) * r; return V(x, ground(PINE.x + x, PINE.z + z) - y0 + 0.13 * (1 - k / 5) ** 2 - 0.035 * k / 5, z); });
    stem(wood, new THREE.CatmullRomCurve3(root).getPoints(14), (k) => 0.075 * (1 - k / 15) + 0.012, 8, 1, 1, () => ({ leaf: [0.8, 0, 0] }));
  }
  const limbs = Array.from({ length: 5 }, () => pineLimb(roll));
  const turn = new THREE.Matrix4(), side = V(0, 0, 0), up = V(0, 1, 0);
  const limb = (at: V3, way: V3, size: number, light: number) => {
    side.copy(way).cross(up).normalize();
    turn.makeBasis(way, side.clone().cross(way).normalize(), side).scale(V(size, size * 0.85, size)).setPosition(at);
    const { wood: w, leaves: l } = roll.pick(limbs), rhythm = roll();
    wood.add(w, turn, (more) => { more.leaf[1] = 0.75; });
    leaves.add(l, turn, (more) => { more.leaf[0] *= light; more.leaf[2] = (more.leaf[2] * 0.3 + rhythm) % 1; });
  };
  for (const [from, aside, long, rise] of BOUGHS) {
    const root = path.reduce((a, b) => (Math.abs(b.y - from) < Math.abs(a.y - from) ? b : a)), a = (aside * PI) / 180, bend = roll.between(-0.5, 0.5);
    const line = Array.from({ length: 7 }, (_, i) => {
      const t = i / 6, b = a + bend * t + 0.16 * Math.sin(i * 1.9 + from * 5), r = long * t;
      // First it hangs, then it lifts its end to the light.
      return root.clone().add(V(Math.sin(b) * r, long * (rise * t * t - 0.12 * Math.sin(PI * Math.min(1, t * 1.15))) + 0.04 * Math.sin(i * 2.6), -Math.cos(b) * r));
    });
    const bough = new THREE.CatmullRomCurve3(line), points = bough.getPoints(16), at0 = 0.045 + 0.022 * long;
    stem(wood, points, (i) => at0 * (1 - (i / 16) * 0.78), 9, 1, 0.9, () => ({ leaf: [0.9, 0.62, 0] }));
    const n = Math.round(4 + long * 3.4);
    for (let i = 0; i < n; i++) {
      const t = 0.26 + (0.74 * i) / (n - 1), p = bough.getPoint(t), way = bough.getTangent(t).setY(0).normalize();
      const off = i === n - 1 ? 0 : (i % 2 ? 1 : -1) * roll.between(0.6, 1.25), c = Math.cos(off), s = Math.sin(off);
      limb(p, V(way.x * c - way.z * s, roll.between(0, 0.2), way.x * s + way.z * c).normalize(), roll.between(0.62, 0.95) * (1.1 - 0.35 * t) * Math.min(1, 0.62 + long * 0.16), 0.72 + 0.28 * t);
    }
  }
  const trunk = new THREE.Mesh(wood.geometry(), bark), crown = new THREE.Mesh(leaves.geometry(), needled);
  crown.customDepthMaterial = shade;
  for (const m of [trunk, crown]) { m.castShadow = m.receiveShadow = true; group.add(m); }
  group.position.set(PINE.x, ground(PINE.x, PINE.z), PINE.z);
  return group;
}
