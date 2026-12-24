import * as THREE from 'three';
import { clamp, dice, hypot, noise, PI, step } from '../room/chance';
import { card, type Cell, CELLS, LEAF, pineLimb } from '../room/growth';
import { Joiner } from '../room/joiner';
import { Mould, V, type V3 } from '../room/shapes';
import { beyond, brink, CAIRN, fromPavilion, ground, KNOLL, MIDDLE, NEEDLES, onStairs, PAVILION, PINE, rocks, STAIR, stairAt, toPavilion } from './land';
import type { Matters } from './matter';
import type { Heavens } from './sky';

/* The summit itself: rock and turf, down to where it is lost in the clouds; stones, steps, a cairn with flags, and what manages to grow up here. */

/** Ways that have been walked a thousand times: from the table to the pavilion, and to the steps. */
const WALKED: [number, number][][] = [
  [[0.9, 1.1], [2.2, 0.2], [3.6, -1.7], fromPavilion(0, 2.9)],
  [[-0.6, 1.5], [-2.6, 4.4], [-4.3, 8.6], [STAIR.x, STAIR.z - 0.3]],
];
export function worn(x: number, z: number): number {
  let far = hypot(x, z - 0.7) - 0.7;
  for (const line of WALKED) for (let i = 1; i < line.length; i++) {
    const [[ax, az], [bx, bz]] = [line[i - 1], line[i]], dx = bx - ax, dz = bz - az;
    const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz));
    far = Math.min(far, hypot(x - ax - dx * t, z - az - dz * t));
  }
  return 1 - step(0.18, 0.75, far + 0.22 * noise(x * 2.1, z * 2.1));
}

/** A piece of the mountain: split along its clefts, its edges worn, not yet round. */
export function crag(seed: number, fine: number): THREE.BufferGeometry {
  const roll = dice(seed), cuts = Array.from({ length: 17 }, () => ({ n: V(roll() - 0.5, (roll() - 0.5) * 1.1, roll() - 0.5).normalize(), at: roll.between(0.52, 0.88) }));
  const g = new THREE.IcosahedronGeometry(1, fine), at = g.attributes.position, p = V(0, 0, 0), wide = V(roll.between(1.1, 1.35), roll.between(0.85, 1.05), roll.between(0.95, 1.2));
  const seen = new Map<string, number>(), index: number[] = [], points: number[] = [];
  for (let i = 0; i < at.count; i++) {
    p.fromBufferAttribute(at, i).normalize();
    const key = `${Math.round(p.x * 1e4)},${Math.round(p.y * 1e4)},${Math.round(p.z * 1e4)}`;
    let k = seen.get(key);
    if (k === undefined) {
      let r = 1, second = 1;
      for (const { n, at: d } of cuts) { const c = p.dot(n), far = c > 0.05 ? d / c : 9; if (far < r) { second = r; r = far; } else if (far < second) second = far; }
      // Edges are worn where two faces meet; layers show on the sides.
      r -= 0.045 * Math.exp(-(second - r) * 26);
      const q = p.clone().multiplyScalar(r);
      r += 0.05 * noise(q.x * 2.7 + seed, q.y * 2.7 + q.z * 2.1) + 0.03 * (Math.abs(noise(q.x * 5 + q.z * 4 + seed, q.y * 9)) - 0.4) + 0.014 * noise(q.x * 13 + q.z * 9, q.y * 13 - q.z * 7);
      p.multiplyScalar(r).multiply(wide);
      seen.set(key, k = points.length / 3);
      points.push(p.x, p.y, p.z);
    }
    index.push(k);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  out.setIndex(index);
  out.computeVertexNormals();
  return out;
}

const O = new THREE.Object3D();
const placed = (x: number, y: number, z: number, turn: THREE.Euler | THREE.Quaternion, size: number | V3) => {
  O.position.set(x, y, z);
  if (turn instanceof THREE.Euler) O.rotation.copy(turn); else O.quaternion.copy(turn);
  if (typeof size === 'number') O.scale.setScalar(size); else O.scale.copy(size);
  O.updateMatrix();
  return O.matrix.clone();
};
const many = (shape: THREE.BufferGeometry, material: THREE.Material, where: THREE.Matrix4[]) => {
  const mesh = new THREE.InstancedMesh(shape, material, Math.max(1, where.length));
  mesh.count = where.length;
  where.forEach((m, i) => mesh.setMatrixAt(i, m));
  mesh.computeBoundingSphere();
  return mesh;
};
const throws = <T extends THREE.Object3D>(o: T): T => { o.traverse((m) => { m.castShadow = m.receiveShadow = true; }); return o; };

export function summit({ now }: Heavens, { rock, leaves, shade, smooth }: Matters, small: boolean) {
  const group = new THREE.Group(), roll = dice(12);

  /* ---------- The mountain ---------- */
  const [ROUND, IN, DOWN] = small ? [220, 36, 80] : [330, 52, 118];
  const at: number[] = [], bare: number[] = [], faces: number[] = [];
  const K = Math.log(320 / 0.09 + 1) / DOWN;
  for (let j = 0; j <= IN + DOWN; j++) for (let i = 0; i <= ROUND; i++) {
    const turn = (i / ROUND) * 2 - 1, edge = brink(turn * 180) - 0.6;
    const r = j <= IN ? (edge * j) / IN : edge + 0.09 * (Math.exp((j - IN) * K) - 1);
    const x = MIDDLE.x + Math.sin(turn * PI) * r, z = MIDDLE.z - Math.cos(turn * PI) * r;
    at.push(x, ground(x, z), z);
    bare.push(r < 16 ? worn(x, z) : 0);
    if (i && j) { const c = at.length / 3 - 1, b = c - ROUND - 1; faces.push(b - 1, c, c - 1, b - 1, b, c); }
  }
  const land = new THREE.BufferGeometry();
  land.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  land.setAttribute('bare', new THREE.Float32BufferAttribute(bare, 1));
  land.setIndex(faces);
  land.computeVertexNormals();
  group.add(throws(new THREE.Mesh(land, rock('land', '(smoothstep(0.66, 0.93, f.y) * (0.42 + 0.75 * n1) - 0.9 * vBare) * mix(1.0, 0.8, far0)', 'mix(vec3(0.86, 0.88, 0.9), vec3(1.02, 0.98, 0.92), n1)', {
    vertex: { begin_vertex: 'vBare = bare;', common: 'varying vec3 vWorld; varying vec3 vFacing; attribute float bare; varying float vBare;' },
    fragment: {
      common: 'varying float vBare;',
      // Trodden earth and grit between the rocks; deep down, woods.
      map_fragment: `float grit = vBare * smoothstep(0.35, 0.75, 1.0 - h0 + 0.4 * n3) * smoothstep(0.7, 0.9, f.y);
        c = mix(c, vec3(0.2, 0.165, 0.125) * (0.65 + 0.7 * soft(vWorld * 31.0)), grit * 0.7);
        c = mix(c, vec3(0.035, 0.05, 0.022) * (0.5 + 1.1 * soft(vWorld * 0.9)), smoothstep(-18.0, -45.0, vWorld.y) * smoothstep(0.3, 0.62, f.y + 0.4 * n1 - 0.1) * 0.9);`,
    },
  }))));

  /* ---------- Stones, steps and the cairn ---------- */
  const stony = rock('stones', 'smoothstep(0.7, 0.98, f.y) * (n1 * 1.1 - 0.32)', 'mix(vec3(0.82, 0.83, 0.86), vec3(1.05, 1.0, 0.94), n1)');
  const forms = Array.from({ length: 5 }, (_, i) => crag(i * 7 + 3, small ? 7 : 12)), lying: THREE.Matrix4[][] = forms.map(() => []);
  for (const o of rocks) lying[o.form].push(placed(o.x, ground(o.x, o.z) + o.size * (0.72 - o.sink), o.z, new THREE.Euler(o.tint * 0.4 - 0.2, o.turn, 0.2 - o.tint * 0.4), V(o.size, o.size * 0.95, o.size)));
  for (let i = 0; i < 240; i++) {
    // Below the brink they lie where they came to rest.
    const a = roll() * PI * 2, r = brink((a * 180) / PI > 180 ? (a * 180) / PI - 360 : (a * 180) / PI) + 0.4 + 60 * roll() ** 2.2, size = (0.25 + roll() ** 3 * 2.4) * (0.5 + r / 40);
    const x = MIDDLE.x + Math.sin(a) * r, z = MIDDLE.z - Math.cos(a) * r, { down, off } = onStairs(x, z);
    if ((down > -2 && Math.abs(off) < 1.6 + size) || hypot(x - KNOLL.x, z - KNOLL.z) < KNOLL.r + size) continue;
    lying[i % 5].push(placed(x, ground(x, z) - size * 0.1, z, new THREE.Euler(roll() * 0.8, roll() * 7, roll() * 0.8), size));
  }
  // The cairn: each traveller has put a stone on it.
  const foot = ground(CAIRN.x, CAIRN.z);
  for (let i = 0; i < 74; i++) {
    const t = i / 74, r = 0.78 * (1 - t) ** 0.8 * Math.sqrt(0.25 + 0.75 * roll()), a = i * 2.4 + roll(), size = roll.between(0.1, 0.2) * (1.15 - 0.5 * t);
    lying[i % 5].push(placed(CAIRN.x + Math.cos(a) * r, foot + 0.05 + t * 1.32, CAIRN.z + Math.sin(a) * r, new THREE.Euler(roll.between(-0.2, 0.2), roll() * 7, roll.between(-0.2, 0.2)), V(size * 1.25, size * 0.7, size)));
  }
  forms.forEach((f, i) => group.add(throws(many(f, stony, lying[i]))));

  const hewn = new Joiner(), turned = (x: number, y: number, z: number, ry: number, rx = 0, rz = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z);
  for (let i = 0; i < STAIR.steps; i++) {
    const [x, y, z] = stairAt((i + 0.5) * STAIR.deep), wide = STAIR.wide * 2 * roll.between(0.98, 1.14);
    hewn.board(V(wide, 0.34, STAIR.deep + 0.16), turned(x + roll.between(-0.04, 0.04), y - 0.17 + STAIR.high * 0.5, z, -STAIR.turn + roll.between(-0.05, 0.05), roll.between(-0.012, 0.02), roll.between(-0.015, 0.015)), {}, 0.03);
  }
  // Under the pavilion: a plinth with a coping, and two steps up to it.
  const under = (x: number, y: number, z: number) => { const [wx, wz] = fromPavilion(x, z); return turned(wx, y, wz, PAVILION.turn); };
  const wide = PAVILION.base * 2;
  for (const [dx, dz, w, d] of [[0, PAVILION.base - 0.2, wide, 0.4], [0, 0.2 - PAVILION.base, wide, 0.4], [PAVILION.base - 0.2, 0, 0.4, wide - 0.8], [0.2 - PAVILION.base, 0, 0.4, wide - 0.8]]) {
    hewn.board(V(w - 0.09, 3.4, d - 0.05), under(dx, -1.39, dz), {}, 0.015);
    const n = Math.round(Math.max(w, d) / 0.85);
    for (let i = 0; i < n; i++) {
      const s = ((i + 0.5) / n - 0.5) * Math.max(w, d), along = w > d;
      hewn.board(V(along ? w / n - 0.006 : w, 0.13, along ? d : d / n - 0.006), under(dx + (along ? s : 0), PAVILION.floor - 0.065, dz + (along ? 0 : s)), {}, 0.012);
    }
  }
  const flag = (wide - 0.8) / 5;
  for (let i = 0; i < 5; i++) for (let k = 0; k < 5; k++) hewn.board(V(flag - 0.007, 0.1, flag - 0.007), under((i - 2) * flag, PAVILION.floor - 0.05 - 0.004 * roll(), (k - 2) * flag), {}, 0.006);
  hewn.board(V(1.6, 0.36, 0.42), under(0, PAVILION.floor / 2 - 0.18, PAVILION.base + 0.17), {}, 0.02);
  group.add(throws(new THREE.Mesh(hewn.mould.geometry(), rock('hewn', 'smoothstep(0.8, 1.0, f.y) * (n1 * 0.9 - 0.42)', 'vec3(0.78, 0.77, 0.75)'))));

  /* ---------- Flags ---------- */
  const line = new Mould({ tint: 3, wave: 3 }), rope = new Mould({ tint: 3, sheen: 3 }), top = V(CAIRN.x, foot + 2.75, CAIRN.z);
  const COLOURS = [[0.035, 0.12, 0.4], [0.72, 0.7, 0.64], [0.5, 0.035, 0.03], [0.045, 0.23, 0.08], [0.72, 0.4, 0.035]];
  const cord = (path: V3[], r: number, tint: [number, number, number]) => { for (let i = 1; i < path.length; i++) { const d = path[i].clone().sub(path[i - 1]).normalize(), s = d.clone().cross(V(0, 1, 0)).normalize(), u = s.clone().cross(d); const f = rope.count; for (const p of [path[i - 1], path[i]]) for (let k = 0; k <= 5; k++) { const a = (k / 5) * PI * 2, n = s.clone().multiplyScalar(Math.cos(a)).addScaledVector(u, Math.sin(a)); rope.point(p.clone().addScaledVector(n, r), n, 0, 0, { tint, sheen: [0.1, 0, 0] }); } for (let k = 0; k < 5; k++) rope.quad(f + k, f + k + 1, f + 7 + k, f + 6 + k); } };
  cord([V(CAIRN.x, foot, CAIRN.z), top.clone().add(V(0.02, 0.12, 0.01))], 0.028, [0.13, 0.1, 0.07]);
  const ends = [V(5.6, ground(5.6, 11.6) + 1.25, 11.6), V(0.6, ground(0.6, 13.6) + 0.5, 13.6)];
  for (const a of [0.4, 2.1, 3.9]) { const x = KNOLL.x + Math.sin(a) * 3.1, z = KNOLL.z + Math.cos(a) * 3.1; ends.push(V(x, ground(x, z) + 0.12, z)); }
  ends.forEach((end, e) => {
    const long = top.distanceTo(end), n = Math.max(6, Math.round(long / 0.36)), sag = long * (e < 2 ? 0.075 : 0.05);
    const p = (t: number) => top.clone().lerp(end, t).add(V(0, -4 * sag * t * (1 - t), 0));
    cord(Array.from({ length: n + 1 }, (_, i) => p(i / n)), 0.004, [0.4, 0.38, 0.33]);
    for (let i = 0; i < n; i++) {
      if (roll() < 0.05) continue;
      const a = p((i + 0.08) / n), b = p((i + 0.9) / n), across = b.clone().sub(a), side = across.clone().cross(V(0, 1, 0)).normalize(), high = 0.27 * roll.between(0.82, 1.05), faded = roll.between(0.55, 1), c = COLOURS[(i + e * 2) % 5];
      const first = line.count;
      for (let v = 0; v <= 4; v++) for (let u = 0; u <= 5; u++) {
        line.point(a.clone().addScaledVector(across, u / 5).add(V(0, (-high * v) / 4, 0)), side, u / 5, v / 4, { tint: c.map((x) => 0.5 * (1 - faded) + x * faded), wave: [v / 4, i * 1.7 + e * 5 + u * 0.55, roll()] });
        if (u && v) { const k = first + v * 6 + u; line.quad(k - 7, k - 1, k, k - 6); }
      }
    }
  });
  const flags = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 1 });
  flags.onBeforeCompile = (s) => {
    s.uniforms.clock = now.clock;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 tint, wave; varying vec3 vTint, vPrint; uniform float clock;').replace('#include <begin_vertex>', `#include <begin_vertex>
      vTint = tint; vPrint = vec3(uv, wave.z); { float gust = 0.65 + 0.35 * sin(clock * 0.43 + position.x * 0.21), beat = clock * 5.2 + wave.y;
      transformed += normal * wave.x * gust * (0.055 * sin(beat) + 0.1) + vec3(0.0, wave.x * gust * 0.05 * (1.0 + 0.6 * cos(beat * 0.8)), 0.0); }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTint, vPrint;').replace('#include <map_fragment>', `
      { vec2 q = vPrint.xy; float lines = step(0.45, fract(q.y * 9.0)) * step(0.12, q.x) * step(q.x, 0.88) * step(0.1, q.y) * step(q.y, 0.88) * step(0.3, fract(sin(dot(floor(q * vec2(24.0, 9.0)), vec2(12.99, 78.23))) * 43758.5));
      diffuseColor.rgb = vTint * (1.0 - 0.55 * lines); }`)
      // Thin as they are, they shine when the sun is behind them.
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directDiffuse += directionalLights[0].color * RECIPROCAL_PI * diffuseColor.rgb * 0.35 * abs(dot(normal, directionalLights[0].direction));');
  };
  group.add(throws(new THREE.Mesh(line.geometry(), flags)), throws(new THREE.Mesh(rope.geometry(), smooth())));

  /* ---------- What grows ---------- */
  const tuft = (cells: Cell[], blades: number, tall: number, wide0: number) => {
    const m = new Mould(LEAF), turn = roll() * 3;
    for (let i = 0; i < blades; i++) {
      const a = turn + (i / blades) * PI + roll.between(-0.2, 0.2), lean = V(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(roll.between(-0.4, 0.4));
      card(m, V(roll.between(-0.04, 0.04), -0.012, roll.between(-0.04, 0.04)), V(0, 1, 0).add(lean).normalize(), V(Math.cos(a), 0, Math.sin(a)), tall * roll.between(0.8, 1.1), wide0, roll.pick(cells), [0.95, 1, roll()], roll.between(-0.25, 0.25), 2);
    }
    // Dark at the foot, light at the tips.
    for (let i = 0; i < m.count; i++) m.more.leaf.data[i * 3] = 0.35 + 0.65 * clamp(m.at[i * 3 + 1] / tall);
    return m.geometry();
  };
  /** Flowers the size of a coin on stalks that hardly rise over the turf. */
  const flower = (cell: Cell, high: number, big: number) => {
    const m = new Mould(LEAF);
    for (let i = 0; i < 4; i++) {
      const a = roll() * 7, r = 0.03 + i * 0.035, tip = V(Math.cos(a) * r, high * roll.between(0.7, 1.2), Math.sin(a) * r), face = V(roll.between(-0.5, 0.5), 1, roll.between(-0.5, 0.5)).normalize(), along = V(1, 0, 0).addScaledVector(face, -face.x).normalize();
      const [x, y, , h] = CELLS.fern[0];
      card(m, V(tip.x, 0, tip.z), V(0, 1, 0), V(1, 0, 0), tip.y, 0.0035, [x + 94, y + 300, 6, h / 3], [1, 0.8, 0]);
      card(m, tip.clone().addScaledVector(along, -big / 2), along, face.clone().cross(along), big, big, cell, [1, 0.8, 0]);
    }
    return m.geometry();
  };
  const grass = leaves('grass', 'mix(vec3(0.98, 0.72, 0.42), vec3(0.86, 0.84, 0.55), fract(vWorld.x * 0.37 + vWorld.z * 0.23))', 0.5, 1.6), petals = leaves('petals', 'vec3(1.35)', 0.4, 0.8);
  const kinds = [tuft(CELLS.grass, 4, 0.13, 0.2), tuft(CELLS.grass, 5, 0.2, 0.26), tuft(CELLS.grass, 3, 0.09, 0.15), flower(CELLS.buttercup[0], 0.07, 0.034), flower(CELLS.windflower[0], 0.06, 0.036)], stands: THREE.Matrix4[][] = kinds.map(() => []);
  const wanted = small ? 1700 : 4200, up = V(0, 1, 0), lean = V(0, 0, 0), spin = new THREE.Quaternion(), tip = new THREE.Quaternion();
  for (let tries = 0, n = 0; n < wanted && tries < wanted * 12; tries++) {
    const a = roll() * PI * 2, r = 20 * Math.sqrt(roll()), x = MIDDLE.x + Math.sin(a) * r, z = MIDDLE.z - Math.cos(a) * r, out = beyond(x, z), [px, pz] = toPavilion(x, z), { down, off } = onStairs(x, z);
    if (Math.max(Math.abs(px), Math.abs(pz)) < PAVILION.base + 0.1 || (Math.abs(px) < 0.9 && pz > 0 && pz < PAVILION.base + 0.5) || (Math.abs(x) < 0.85 && z > -0.45 && z < 0.9) || (down > -0.4 && Math.abs(off) < 1.05)) continue;
    const y = ground(x, z), sx = ground(x + 0.12, z) - y, sz = ground(x, z + 0.12) - y;
    if (hypot(sx, sz) > 0.12 || y < -12 || roll() < worn(x, z) * 1.2) continue;
    // In drifts, thickest in the hollows and along the brink.
    const drift = noise(x * 0.55 + 20, z * 0.55) * 0.6 + noise(x * 1.9, z * 1.9 + 9) * 0.4 + 0.35 * step(-1.8, -0.2, out);
    if (drift < roll.between(-0.5, 0.35)) continue;
    n++;
    const kind = roll() < 0.075 ? (noise(x * 0.4, z * 0.4 + 40) > 0 ? 3 : 4) : drift > 0.35 && roll() < 0.4 ? 1 : roll() < 0.4 ? 2 : 0;
    spin.setFromAxisAngle(up, roll() * 7);
    tip.setFromUnitVectors(up, lean.set(-sx, 0.12, -sz).normalize());
    stands[kind].push(placed(x, y - 0.005, z, tip.clone().multiply(spin), roll.between(0.65, 1.3)));
  }
  kinds.forEach((shape, i) => { const m = throws(many(shape, i > 2 ? petals : grass, stands[i])); m.customDepthMaterial = shade; m.castShadow = i < 2; group.add(m); });

  // Dwarf pines: behind the boulders, on ledges, and on top of the needles.
  const bush = (limbs: number, tall: number) => {
    const m = new Mould(LEAF);
    for (let i = 0; i < limbs; i++) {
      const t = (i + 0.5) / limbs, a = i * 2.4 + roll();
      m.add(pineLimb(roll).leaves, new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, a, roll.between(0.05, 0.4) + t * 0.5, 'YXZ')).scale(V(1, 1, 1).multiplyScalar(roll.between(0.55, 0.9) * (1.15 - 0.6 * t))).setPosition(0, tall * t, 0), (more) => { more.leaf[0] *= 0.5 + 0.5 * t; });
    }
    return m.geometry();
  };
  const dwarfs: THREE.Matrix4[][] = [[], []];
  const plant = (x: number, z: number, size: number) => dwarfs[dwarfs[0].length > dwarfs[1].length ? 1 : 0].push(placed(x, ground(x, z) - 0.05 * size, z, new THREE.Euler(roll.between(-0.12, 0.12), roll() * 7, roll.between(-0.12, 0.12)), size));
  for (const [x, z, size] of [[-8.6, 0.9, 1.1], [-7.2, -1.9, 0.8], [6.4, 10.9, 0.9], [8.6, 8.8, 0.75], [10.4, 0.6, 0.9], [9.6, -2.6, 0.7], [-8.6, 8.1, 0.85], [2.6, 13.6, 0.7], [-3.6, -4.8, 0.55], [3.4, -3.8, 0.45], [4.5, -5.5, 0.6]]) plant(x, z, size);
  for (let tries = 0, n = 0; tries < 4000 && n < (small ? 60 : 130); tries++) {
    const onNeedle = tries % 3 === 0, [nx, nz, , nr] = NEEDLES[tries % NEEDLES.length], a = roll() * PI * 2, r = onNeedle ? nr * roll() * 0.8 : 12 + 85 * roll();
    const x = (onNeedle ? nx : MIDDLE.x) + Math.sin(a) * r, z = (onNeedle ? nz : MIDDLE.z) - Math.cos(a) * r, y = ground(x, z);
    if (beyond(x, z) < 1 || y < -135 || hypot(ground(x + 0.5, z) - y, ground(x, z + 0.5) - y) > (onNeedle ? 0.75 : 0.42) || hypot(x - PINE.x, z - PINE.z) < 5 || hypot(x - KNOLL.x, z - KNOLL.z) < 5) continue;
    plant(x, z, onNeedle ? roll.between(2, 3.6) : roll.between(0.9, 2.4));
    n++;
  }
  const needled = leaves('needles', 'vec3(0.6, 0.78, 0.52)', 0.3, 1);
  [bush(9, 0.7), bush(11, 1.1)].forEach((shape, i) => { const m = throws(many(shape, needled, dwarfs[i])); m.customDepthMaterial = shade; group.add(m); });
  return { group, needled };
}
