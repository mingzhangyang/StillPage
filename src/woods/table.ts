import * as THREE from 'three';
import { AIR, type Air, matter, plain } from './air';
import { dice, noise } from './land';
import type { Pictures } from './pictures';
import { Mould, shades, stem, V, type V3 } from './shapes';
import { HEAVEN } from './sky';
import { DARK, Joiner } from './timber';

/* Where the reader sits: a slab of oak on two trestles, tea, a lantern, and a chair with a blanket. */

/** Height of the table, where the open book lies in the middle. */
export const TOP = 0.72;
/** The flame of the lantern; the cup and the pot, as they stand. */
export const LANTERN = V(0.5, TOP, -0.33);
export const FLAME = V(LANTERN.x, TOP + 0.115, LANTERN.z);
export const CUP = V(0.305, TOP, -0.085);
export const POT = V(-0.42, TOP + 0.018, -0.3);
const SECOND = V(-0.285, TOP + 0.018, -0.245);
const CHAIR = V(0, 0, 0.78);

type Rgb = readonly [number, number, number];
/** `sheen`: how smooth, how much of a metal, and how much light goes through. */
const FINE = { tint: 3, sheen: 3 };
type Make = { tint: Rgb; sheen: Rgb };
const CLAY: Make = { tint: [0.062, 0.022, 0.0135], sheen: [0.62, 0, 0] }, CELADON: Make = { tint: [0.3, 0.41, 0.32], sheen: [0.95, 0, 0.35] };
const IRON: Make = { tint: [0.03, 0.029, 0.028], sheen: [0.4, 0.2, 0] }, BRASS: Make = { tint: [0.55, 0.36, 0.13], sheen: [0.6, 1, 0] };

/** Turned on a wheel: radius and height from the bottom up, outside and then inside. */
function turned(m: Mould, line: [number, number][], at: V3, make: Make | ((i: number) => Make), sides = 36, shape?: (p: V3, a: number, i: number) => void): void {
  const first = m.count, of = typeof make === 'function' ? make : () => make;
  const g: V3[][] = line.map(([r, y], i) => Array.from({ length: sides + 1 }, (_, k) => {
    const a = (k / sides) * Math.PI * 2, p = V(Math.cos(a) * r, y, Math.sin(a) * r);
    shape?.(p, a, i);
    return p;
  }));
  g.forEach((row, i) => row.forEach((p, k) => {
    const up = g[Math.min(i + 1, g.length - 1)][k].clone().sub(g[Math.max(0, i - 1)][k]);
    const a = (k / sides) * Math.PI * 2, out = V(Math.cos(a), 0, Math.sin(a));
    // Square to the outline, whichever way that runs.
    const n = out.clone().multiplyScalar(up.y).add(V(0, -up.dot(out), 0));
    m.point(p.clone().add(at), n.lengthSq() ? n.normalize() : V(0, 1, 0), k / sides, i / g.length, of(i) as unknown as Record<string, number[]>);
    if (i && k) { const c = first + i * (sides + 1) + k, b = c - sides - 1; m.quad(b, b - 1, c - 1, c); }
  }));
}
const pipe = (m: Mould, path: V3[], r: (i: number) => number, make: Make, sides = 10) => stem(m, path, r, sides, 1, 1, () => make as unknown as Record<string, number[]>);
const bow = (points: V3[], n: number) => new THREE.CatmullRomCurve3(points).getPoints(n);

/** Smooth things: glaze, clay, metal and glass, in the light of the woods. */
export function smoothly(air: Air, more: THREE.ShaderMaterialParameters = {}): THREE.ShaderMaterial {
  return plain(air.now, {
    defines: { STILL: '' },
    vertexShader: 'in vec3 tint, sheen; out vec3 vWorld, vN, vTint, vSheen; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; vN = mat3(modelMatrix) * normal; vTint = tint; vSheen = sheen; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: /* glsl */`
      in vec3 vWorld, vN, vTint, vSheen; layout(location = 0) out vec4 colour;
      ${AIR}${HEAVEN}
      void main() {
        vec3 n = normalize(gl_FrontFacing ? vN : -vN), v = normalize(cameraPosition - vWorld), r = reflect(-v, n);
        float open = openAt(vWorld.xz), toSun = dot(n, sunWay), s = sunAt(vWorld, n);
        vec3 c = vTint * (0.93 + 0.14 * soft2(vWorld.xz * 160.0 + vWorld.y * 90.0));
        vec3 l = c * (sunLight * s * (max(toSun, 0.0) + vSheen.z * 0.35 * max(0.0, 0.6 - toSun)) + skyOn(vWorld, n) + lampsOn(vWorld, n));
        float f0 = 0.045, edge = pow(1.0 - max(dot(n, v), 0.0), 5.0);
        vec3 sharp = mirrored(r, open), blurred = skyOn(vWorld, r);
        vec3 seen = mix(blurred, sharp, vSheen.x);
        // The table shines back from below.
        seen = mix(vec3(0.12, 0.07, 0.035) * skyOn(vWorld, vec3(0, 1, 0)), seen, smoothstep(-0.25, 0.05, r.y));
        float narrow = mix(14.0, 900.0, vSheen.x * vSheen.x);
        vec3 spark = sunLight * s * pow(max(dot(r, sunWay), 0.0), narrow) * mix(0.5, 14.0, vSheen.x);
        for (int i = 0; i < 2; i++) { vec3 to = lampAt[i].xyz - vWorld; float d = length(to); spark += lampLight[i] * pow(max(dot(r, to / d), 0.0), mix(12.0, 260.0, vSheen.x)) * mix(0.6, 8.0, vSheen.x) / (0.05 + d * d) * 0.12; }
        vec3 metal = vTint * (seen * 1.2 + spark);
        l = mix(l + (seen + spark) * (f0 + (1.0 - f0) * edge) * (0.25 + 0.75 * vSheen.x), metal, vSheen.y);
        // Sparks on thin rims would flicker if they were as bright as they are.
        colour = vec4(min(l, vec3(5.0)), 1.0);
      }`,
    side: THREE.DoubleSide,
    ...more,
  });
}

/** A lantern: iron, a round of glass, and a candle that never burns down. */
export function lantern(air: Air) {
  const group = new THREE.Group(), still = new Mould(FINE), O = V(0, 0, 0);
  turned(still, [[0, 0], [0.058, 0], [0.06, 0.004], [0.058, 0.012], [0.05, 0.018], [0, 0.018]], O, IRON, 32);
  turned(still, [[0.05, 0.198], [0.066, 0.2], [0.067, 0.205], [0.05, 0.222], [0.03, 0.236], [0.021, 0.24], [0.021, 0.254], [0.027, 0.258], [0.024, 0.266], [0, 0.272]], O, IRON, 32);
  for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + (i * Math.PI) / 2, x = Math.cos(a) * 0.049, z = Math.sin(a) * 0.049; pipe(still, [(V(x, 0.015, z)), (V(x, 0.202, z))], () => 0.0032, IRON, 8); }
  for (const y of [0.075, 0.145]) pipe(still, Array.from({ length: 33 }, (_, i) => (V(Math.cos((i / 32) * Math.PI * 2) * 0.0505, y, Math.sin((i / 32) * Math.PI * 2) * 0.0505))), () => 0.0016, IRON, 6);
  pipe(still, bow([(V(-0.052, 0.205, 0)), (V(-0.06, 0.262, 0.012)), (V(0, 0.325, 0.02)), (V(0.06, 0.262, 0.012)), (V(0.052, 0.205, 0))], 24), () => 0.0026, IRON, 8);
  turned(still, [[0, 0.018], [0.019, 0.018], [0.0195, 0.022], [0.0193, 0.084], [0.0185, 0.0875], [0.013, 0.0865], [0, 0.0845]], O, { tint: [0.78, 0.7, 0.54], sheen: [0.35, 0, 0.8] }, 24);
  pipe(still, [(V(0, 0.084, 0)), (V(0.001, 0.095, 0))], () => 0.0011, IRON, 5);
  group.add(shades(new THREE.Mesh(still.geometry(), smoothly(air)), true, false));
  const fire = new THREE.Mesh(new THREE.PlaneGeometry(0.03, 0.055).translate(0, 0.0165, 0), plain(air.now, {
    uniforms: { on: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, side: THREE.DoubleSide,
    vertexShader: 'out vec2 vUv; void main() { vUv = uv; vec3 foot = modelMatrix[3].xyz + vec3(0.0, 0.097, 0.0); vec3 to = normalize(vec3(cameraPosition.x - foot.x, 0.0, cameraPosition.z - foot.z)); gl_Position = projectionMatrix * viewMatrix * vec4(foot + vec3(to.z, 0.0, -to.x) * position.x + vec3(0.0, position.y, 0.0), 1.0); }',
    fragmentShader: /* glsl */`in vec2 vUv; out vec4 colour; uniform float on, clock;
      void main() {
        vec2 p = vUv * 2.0 - 1.0; p.x += 0.12 * sin(clock * 5.1 + p.y * 2.0) * (p.y + 1.0) * 0.5; p.y += 0.06 * sin(clock * 7.7);
        float h = (p.y + 0.78) / 1.35, w = 0.42 * sqrt(clamp(h, 0.0, 1.0)) * pow(clamp(1.0 - h, 0.0, 1.0), 0.6) * 1.6;
        float a = h > 0.0 && h < 1.0 ? smoothstep(w, w * 0.25, abs(p.x)) : 0.0;
        vec3 c = mix(vec3(0.15, 0.25, 1.0) * 0.25, mix(vec3(1.0, 0.62, 0.22), vec3(1.0, 0.36, 0.08), h * h), smoothstep(0.02, 0.32, h));
        colour = vec4(c * a * on * (7.0 - 4.0 * smoothstep(0.1, 0.0, abs(p.x)) * smoothstep(0.35, 0.1, h)), 0.0);
      }`,
  }));
  fire.frustumCulled = false;
  fire.renderOrder = 8;
  group.add(fire);
  // Panes: hardly to be seen, but for what shines in them.
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.0475, 0.0475, 0.178, 28, 1, true).translate(0, 0.109, 0), plain(air.now, {
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: 'out vec3 vWorld, vN; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; vN = normal; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `in vec3 vWorld, vN; layout(location = 0) out vec4 colour; ${AIR}${HEAVEN}
      void main() { vec3 n = normalize(vN), v = normalize(cameraPosition - vWorld); if (dot(n, v) < 0.0) n = -n; vec3 r = reflect(-v, n); float f = 0.04 + 0.96 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
        vec3 l = mirrored(r, openAt(vWorld.xz)) * f + sunLight * sunAt(vWorld, n) * pow(max(dot(r, sunWay), 0.0), 700.0) * 6.0; colour = vec4(l, f + 0.03); }`,
  }));
  glass.renderOrder = 7;
  group.add(glass);

  return { group, burn(on: number): void { (fire.material as THREE.ShaderMaterial).uniforms.on.value = on; fire.visible = on > 0.01; } };
}

/** Steam and smoke: a card that turns to the eye, with something thin rising in it. */
export function vapour(air: Air, foot: V3, wide: number, high: number, strength: { value: number }, seed: number): THREE.Mesh {
  const g = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
  const mesh = new THREE.Mesh(g, plain(air.now, {
    uniforms: { foot: { value: foot }, strength, size: { value: new THREE.Vector2(wide, high) } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: 'uniform vec3 foot; uniform vec2 size; out vec2 vUv; out vec3 vWorld; void main() { vUv = uv; vec3 to = normalize(vec3(cameraPosition.x - foot.x, 0.0, cameraPosition.z - foot.z)); vWorld = foot + vec3(to.z, 0.0, -to.x) * position.x * size.x + vec3(0.0, position.y * size.y, 0.0); gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }',
    fragmentShader: /* glsl */`
      in vec2 vUv; in vec3 vWorld; layout(location = 0) out vec4 colour; uniform float strength;
      ${AIR}${HEAVEN}
      void main() {
        vec2 p = vUv; float t = clock * 0.22 + ${seed.toFixed(1)};
        // Wisps that curl more the higher they are.
        p.x += (soft2(vec2(p.y * 2.6 - t * 2.4, t * 0.7)) - 0.5) * p.y * 0.75;
        p.x += (soft2(vec2(p.y * 7.0 - t * 5.0, t + 4.0)) - 0.5) * p.y * 0.22;
        float x = abs(p.x - 0.5) * 2.0;
        float wide = mix(0.16, 0.62, p.y);
        float a = smoothstep(wide, 0.0, x) * smoothstep(0.0, 0.08, p.y) * pow(1.0 - vUv.y, 1.3);
        float wisp = soft2(vec2(p.x * 7.0, p.y * 3.4 - t * 4.2)) * 0.65 + soft2(vec2(p.x * 17.0, p.y * 7.0 - t * 8.0)) * 0.35;
        a *= smoothstep(0.3, 0.85, wisp) * strength * smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x);
        vec3 v = normalize(cameraPosition - vWorld);
        float ahead = max(dot(-v, sunWay), 0.0);
        vec3 l = sunLight * sunAt(vWorld, sunWay) * (0.12 + 0.9 * pow(ahead, 5.0)) + skyOn(vWorld, vec3(0, 1, 0)) * 0.75 + lampsOn(vWorld, normalize(lampAt[0].xyz - vWorld)) * 0.4;
        colour = vec4(l * a, a * 0.75);
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 7;
  return mesh;
}

export function table(air: Air, wood: THREE.Material, pics: Pictures, maps: { slab: THREE.Texture; slabNormal: THREE.Texture; slabRough: THREE.Texture }) {
  const group = new THREE.Group();
  const roll = dice(9);

  /* ---------- The slab ---------- */
  // Both long sides follow the trunk it was sawn from.
  const HALF = 0.8, THICK = 0.056;
  const front = (x: number) => 0.335 + 0.03 * noise(x * 2.2 + 3, 1) + 0.012 * noise(x * 7, 4) - 0.05 * Math.max(0, Math.abs(x) - 0.6);
  const back = (x: number) => -0.515 + 0.04 * noise(x * 1.8 + 9, 2) + 0.012 * noise(x * 8, 7) + 0.06 * Math.max(0, Math.abs(x) - 0.62);
  const slab = new Mould({ tangent: 4 });
  const [nx, nz] = [64, 6];
  // Rounds over the edge: how far in, how far down, and the lean of its face.
  const rim: [number, number, number][] = [[0.016, 0, 0], [0.006, 0.003, 0.7], [0, 0.011, 1.2], [-0.004, 0.028, 1.57], [0.004, 0.046, 1.9], [0.016, THICK, 2.6]];
  const outline = (x: number, side: number, inset: number) => (side > 0 ? front(x) - inset : back(x) + inset);
  const TILE = 1.25;
  const put = (x: number, y: number, z: number, n: V3) => slab.point(V(x, TOP - y, z), n, z / TILE + 0.505, x / TILE + 0.5, { tangent: [0, 0, 1, 1] });
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = (-1 + (2 * i) / nx) * (HALF - 0.016), t = j / nz;
    put(x, 0, back(x) + 0.016 + (front(x) - back(x) - 0.032) * t, V(0, 1, 0));
    if (i && j) { const c = slab.count - 1; slab.quad(c - nx - 2, c - 1, c, c - nx - 1); }
  }
  for (const side of [1, -1]) {
    rim.forEach(([inset, down, lean], r) => {
      for (let i = 0; i <= nx; i++) {
        const x = (-1 + (2 * i) / nx) * (HALF - 0.016);
        put(x, down, outline(x, side, inset) + side * 0.004 * noise(x * 16, r * 0.8) * (r > 1 ? 1 : 0), V(0, Math.cos(lean), side * Math.sin(lean)));
        if (r && i) { const c = slab.count - 1, b = c - nx - 1; if (side > 0) slab.quad(b - 1, c - 1, c, b); else slab.quad(b - 1, b, c, c - 1); }
      }
    });
    // The sawn ends.
    rim.forEach(([inset, down, lean], r) => {
      for (let j = 0; j <= 8; j++) {
        const e = side * (HALF - 0.016), t = j / 8;
        put(side * (HALF - inset), down, back(e) + 0.016 + (front(e) - back(e) - 0.032) * t, V(side * Math.sin(lean), Math.cos(lean), 0));
        if (r && j) { const c = slab.count - 1, b = c - 9; if (side > 0) slab.quad(b - 1, b, c, c - 1); else slab.quad(b - 1, c - 1, c, b); }
      }
    });
  }
  const top = new THREE.Mesh(slab.geometry(), matter(air.now, { name: 'slab', map: maps.slab, normalMap: maps.slabNormal, normalScale: new THREE.Vector2(1 / 6, 0), roughnessMap: maps.slabRough, color: new THREE.Color(1.9, 2.05, 2.05), side: THREE.DoubleSide },
    // Oiled now and then, and out in all weathers: its grain is no longer so dark.
    (shader) => { shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb = mix(vec3(0.235, 0.145, 0.08), diffuseColor.rgb, 0.55);'); }));
  group.add(shades(top, true, false));

  /* ---------- Trestles and chair ---------- */
  const j = new Joiner();
  const at = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z);
  const oak = { tint: [0.62, 0.45, 0.29] as Rgb, grey: 0.3 };
  for (const s of [-1, 1]) {
    const x = s * 0.56;
    for (const z of [-0.36, 0.18]) j.log([V(x + s * 0.03, -0.05, z * 1.15 - 0.01), V(x, 0.3, z - 0.004), V(x - s * 0.015, TOP - 0.1, z * 0.86)], (i) => 0.044 - i * 0.004, { ...oak, moss: 0.25 }, { sides: 11, uneven: 0.07 });
    j.board(V(0.74, 0.06, 0.075), at(x - s * 0.01, TOP - THICK - 0.03, -0.09, 0, Math.PI / 2), oak, 0.008);
    j.log([V(x, 0.2, -0.42), V(x, 0.215, 0.24)], 0.026, oak, { sides: 9 });
  }
  j.log([V(-0.6, 0.215, -0.09), V(0, 0.2, -0.09), V(0.6, 0.215, -0.09)], 0.028, oak, { sides: 9 });
  // A garden chair with a high fanned back and broad arms.
  const c = CHAIR, pine = { tint: [0.7, 0.5, 0.31] as Rgb, grey: 0.45 };
  for (let i = 0; i < 6; i++) { const t = i / 5; j.board(V(0.54, 0.02, 0.078), at(c.x, 0.405 - 0.1 * t, c.z - 0.24 + 0.44 * t, 0.2, 0, 0), pine); }
  for (const s of [-1, 1]) {
    j.board(V(1.02, 0.12, 0.024), at(c.x + s * 0.262, 0.255, c.z + 0.12, 0, 0, 0).multiply(at(0, 0, 0, 0, Math.PI / 2, 0)).multiply(at(0, 0, 0, 0, 0, 0.23)), pine);
    j.board(V(0.6, 0.024, 0.085), at(c.x + s * 0.29, 0.28, c.z - 0.24).multiply(at(0, 0, 0, 0, 0, Math.PI / 2)), pine);
    j.board(V(0.78, 0.024, 0.13), at(c.x + s * 0.335, 0.6, c.z + 0.06, 0, Math.PI / 2, 0), pine, 0.008);
    j.board(V(0.36, 0.024, 0.07), at(c.x + s * 0.3, 0.42, c.z + 0.38, 0, 0, Math.PI / 2), pine);
  }
  for (let i = 0; i < 7; i++) {
    const f = i - 3, lean = new THREE.Matrix4().makeRotationX(0.4);
    j.board(V(0.82 - Math.abs(f) * 0.045, 0.018, 0.076), at(c.x + f * 0.076, 0.34, c.z + 0.2).multiply(lean).multiply(at(f * 0.012, 0.36 - Math.abs(f) * 0.02, 0, 0, 0, -f * 0.03)).multiply(at(0, 0, 0, 0, 0, Math.PI / 2)).multiply(at(0, 0, 0, Math.PI / 2, 0, 0)), pine);
  }
  for (const y of [0.18, 0.62]) j.board(V(0.62, 0.05, 0.022), at(c.x, 0.34 + y * Math.cos(0.4) - 0.02, c.z + 0.2 + y * Math.sin(0.4) + 0.018, 0.4, 0, 0), pine);
  const joined = j.mesh(wood);
  group.add(shades(joined, true, false));

  // The blanket hangs over the back of the chair and one of its arms.
  const cloth = new Mould();
  const [cu, cv] = [26, 40];
  for (let b = 0; b <= cv; b++) for (let a = 0; a <= cu; a++) {
    const u = a / cu, v = b / cv;
    // Down the front of the back, over its top, and down behind.
    const along = (v - 0.42) * 1.5;
    const up = 0.86 - Math.abs(along) * (along < 0 ? 0.92 : 0.97), over = Math.exp(-((along / 0.05) ** 2)) * 0.035;
    const fold = 0.016 * Math.sin(u * 21 + noise(u * 3, v * 2) * 3) * Math.min(1, Math.abs(along) * 2.4) + 0.02 * noise(u * 4, v * 5);
    const x = c.x + 0.02 + (u - 0.5) * (0.5 - 0.05 * Math.abs(along)) + 0.05 * along * Math.sin(3 * u);
    const lean = 0.4, side = along < 0 ? -1 : 1;
    cloth.point(V(x, 0.34 + up * Math.cos(lean) + over + (along < 0 ? fold * 0.4 : 0), c.z + 0.2 + up * Math.sin(lean) + side * (0.022 * Math.min(1, Math.abs(along) * 14) + Math.abs(fold)) + (along > 0 ? along * 0.3 : 0)), V(0, 1, 0), u, v);
    if (a && b) { const k = cloth.count - 1; cloth.quad(k - cu - 2, k - cu - 1, k, k - 1); }
  }
  const plaid = document.createElement('canvas');
  plaid.width = plaid.height = 128;
  const pen = plaid.getContext('2d')!;
  pen.fillStyle = '#7c2f26';
  pen.fillRect(0, 0, 128, 128);
  for (const [from, wide, ink] of [[8, 34, 'rgba(24,40,34,.62)'], [58, 5, 'rgba(236,214,170,.75)'], [72, 30, 'rgba(36,52,42,.5)'], [112, 4, 'rgba(226,176,84,.7)']] as const) {
    pen.fillStyle = ink;
    pen.fillRect(from, 0, wide, 128);
    pen.fillRect(0, from, 128, wide);
  }
  const weave = new THREE.CanvasTexture(plaid);
  Object.assign(weave, { colorSpace: THREE.SRGBColorSpace, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 8 });
  weave.repeat.set(2.6, 7);
  const threads = pics.linen.clone();
  threads.repeat.set(9, 24);
  const blanket = new THREE.Mesh(cloth.geometry(true), matter(air.now, { name: 'blanket', map: weave, normalMap: threads, normalScale: new THREE.Vector2(0.7, 0.7), roughness: 1, side: THREE.DoubleSide }));
  group.add(shades(blanket, true, false));

  /* ---------- On the table ---------- */
  const still = new Mould(FINE);
  // The pot, of brown clay from Yixing. It and the cup can be lifted, so each is a thing of its own.
  const O = V(0, 0, 0), potClay = new Mould(FINE), cupGlaze = new Mould(FINE);
  const body = (y: number, k: number): [number, number] => [0.0585 * Math.pow(Math.max(0, 1 - Math.abs((y - 0.036) / 0.0415) ** 2.5), 0.42) * k, y];
  turned(potClay, [[0, 0], [0.032, 0], [0.034, 0.003], ...[0.005, 0.01, 0.017, 0.026, 0.036, 0.046, 0.055, 0.063, 0.069].map((y) => body(y, 1)), [0.033, 0.0745], [0.031, 0.0765], [0.0335, 0.078], [0.0325, 0.0815], [0.026, 0.0855], [0.015, 0.088], [0.0065, 0.0895], [0.0055, 0.0925], [0.0095, 0.097], [0.01, 0.1015], [0.0065, 0.106], [0, 0.1075]], O, CLAY, 44);
  const turnPot = 0.5, ahead = V(Math.cos(turnPot), 0, Math.sin(turnPot));
  const onPot = (x: number, y: number) => V(0, 0, 0).addScaledVector(ahead, x).add(V(0, y, 0));
  pipe(potClay, bow([onPot(0.045, 0.028), onPot(0.066, 0.034), onPot(0.078, 0.052), onPot(0.093, 0.074)], 12), (i) => 0.0125 - i * 0.00062, CLAY, 14);
  pipe(potClay, bow([onPot(-0.05, 0.062), onPot(-0.074, 0.072), onPot(-0.093, 0.056), onPot(-0.083, 0.03), onPot(-0.054, 0.02)], 18), (i) => 0.0052 - 0.0012 * Math.sin((i / 18) * Math.PI), CLAY, 10);
  // Cups, glazed the green of the sea under ice.
  const cup = (m: Mould, p: V3) => turned(m, [[0, 0.0005], [0.0165, 0], [0.0175, 0.004], [0.0165, 0.006], [0.024, 0.0105], [0.032, 0.022], [0.0362, 0.036], [0.0382, 0.048], [0.0385, 0.0492], [0.0372, 0.0488], [0.0345, 0.036], [0.0302, 0.0225], [0.022, 0.0115], [0.01, 0.008], [0, 0.0078]], p, CELADON, 40);
  cup(cupGlaze, O);
  cup(still, SECOND);
  // A saucer of dark wood under the reader's cup, and a tray under everything else.
  const lacquer: Make = { tint: [0.075, 0.03, 0.017], sheen: [0.55, 0, 0] };
  turned(still, [[0, -0.0075], [0.046, -0.0075], [0.053, -0.002], [0.0545, 0.0005], [0.052, 0.0008], [0.045, -0.0045], [0, -0.005]].map(([r, y]) => [r, y + 0.0078] as [number, number]), CUP, lacquer);
  const tray = new Joiner();
  const mid = V(-0.385, TOP + 0.009, -0.292), plank = { tint: DARK, grey: 0.05 };
  tray.board(V(0.37, 0.011, 0.215), at(mid.x, mid.y, mid.z, 0, 0.06, 0), plank, 0.003);
  for (const [dx, dz, long, ry] of [[0, 0.104, 0.374, 0], [0, -0.104, 0.374, 0], [0.183, 0, 0.215, Math.PI / 2], [-0.183, 0, 0.215, Math.PI / 2]]) tray.board(V(long, 0.022, 0.009), at(mid.x, mid.y, mid.z, 0, 0.06, 0).multiply(at(dx, 0.005, dz, 0, ry, 0)), plank, 0.003);
  group.add(shades(tray.mesh(wood), true, false));
  // A caddy for the tea, and a plate with cakes of green beans pressed in a mould.
  const tin = V(-0.52, TOP + 0.015, -0.245);
  turned(still, [[0, 0], [0.026, 0], [0.028, 0.002], [0.028, 0.05], [0.0265, 0.0505], [0.0265, 0.052], [0.0285, 0.0525], [0.0285, 0.066], [0.0265, 0.0685], [0, 0.069]], tin, (i) => (i > 3 && i < 6 ? BRASS : { tint: [0.02, 0.05, 0.045], sheen: [0.7, 0, 0] }));
  const plate = V(-0.108, TOP, -0.345);
  turned(still, [[0, 0.002], [0.034, 0.002], [0.036, 0], [0.041, 0.003], [0.066, 0.012], [0.069, 0.0145], [0.067, 0.0152], [0.044, 0.007], [0, 0.0055]], plate, { tint: [0.56, 0.56, 0.52], sheen: [0.85, 0, 0.2] }, 48);
  for (const [x, z, y] of [[-0.022, 0.012, 0], [0.021, 0.018, 0], [0.002, -0.022, 0], [0.004, 0.004, 0.0172]]) {
    turned(still, [[0, 0], [0.0185, 0], [0.0197, 0.002], [0.0197, 0.0135], [0.0178, 0.0165], [0.012, 0.0162], [0.0105, 0.0148], [0.006, 0.0148], [0.0045, 0.0162], [0, 0.0165]], plate.clone().add(V(x, 0.0062 + y, z)), { tint: [0.5, 0.47, 0.17], sheen: [0.06, 0, 0.3] }, 40, (p, a, i) => {
      const petal = 1 + (i > 1 ? 0.085 : 0.05) * Math.cos(a * 8 + x * 90);
      p.x *= petal; p.z *= petal;
    });
  }
  // A cone somebody picked up on the way: scales in spirals, each a small cupped leaf of wood.
  const axis = V(0.8, 0.12, 0.58).normalize(), side = axis.clone().cross(V(0, 1, 0)).normalize(), rise = side.clone().cross(axis), cone = V(0.64, TOP + 0.021, -0.17);
  for (let i = 0; i < 74; i++) {
    const t = i / 73, a = i * 2.39996, wide = Math.sin(Math.PI * (0.16 + 0.8 * t)) ** 0.75;
    const out = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(rise, Math.sin(a)), across = axis.clone().cross(out);
    const steep = 0.42 + 0.95 * t, along = out.clone().multiplyScalar(Math.cos(steep)).addScaledVector(axis, Math.sin(steep)), n = along.clone().cross(across).negate();
    const from = cone.clone().addScaledVector(axis, (t - 0.5) * 0.056).addScaledVector(out, 0.005 * wide), long = 0.0175 * wide + 0.002, w = 0.0085 * wide + 0.0012;
    const shade = 0.75 + 0.5 * roll();
    for (let v = 0; v < 5; v++) for (let u = -2; u < 3; u++) {
      const x = u / 2, y = v / 4, round = 1 - 0.22 * x * x * y;
      const p = from.clone().addScaledVector(across, x * w * (0.4 + 0.6 * Math.sin(Math.min(1, y * 1.25) * Math.PI / 2))).addScaledVector(along, y * long * round).addScaledVector(n, (y === 1 ? 0.0016 : 0) - 0.0016 * x * x);
      const pale = y ** 1.5 * shade;
      still.point(p, n.clone().addScaledVector(across, -0.5 * x).addScaledVector(along, 0.35 * y).normalize(), 0, 0, { tint: [0.022 + 0.115 * pale, 0.011 + 0.058 * pale, 0.006 + 0.026 * pale], sheen: [0.12, 0, 0] });
      if (v && u > -2) { const c = still.count - 1; still.quad(c - 6, c - 5, c, c - 1); }
    }
  }
  const glaze = smoothly(air);
  const pot = new THREE.Group(), mug = new THREE.Group();
  pot.add(new THREE.Mesh(potClay.geometry(), glaze));
  mug.add(new THREE.Mesh(cupGlaze.geometry(), glaze));
  group.add(shades(new THREE.Mesh(still.geometry(), glaze), true, false), shades(pot, true, false), shades(mug, true, false));

  /* ---------- Tea ---------- */
  const liquor = smoothly(air);
  const surface = (p: V3) => {
    const m = new Mould(FINE);
    turned(m, [[0.0342, 0], [0.017, 0], [0, 0]], V(0, 0, 0), (i) => ({ tint: i ? [0.045, 0.0095, 0.0008] : [0.13, 0.036, 0.0035], sheen: [1, 0, 0] }), 32);
    for (let i = 0; i < m.count; i++) m.n.splice(i * 3, 3, 0, 1, 0);
    const mesh = new THREE.Mesh(m.geometry(), liquor);
    mesh.position.copy(p);
    group.add(mesh);
    return mesh;
  };
  const drink = surface(O);
  mug.add(drink);
  surface(SECOND.clone().add(V(0, 0.037, 0)));
  let level = 1, wanted = 1;
  const warm = { value: 1 }, hot = { value: 0.8 }, second = { value: 0.55 };
  const fromCup = V(0, 0, 0), fromPot = V(0, 0, 0);
  group.add(vapour(air, fromCup, 0.15, 0.3, warm, 3), vapour(air, fromPot, 0.12, 0.26, hot, 11), vapour(air, SECOND.clone().add(V(0, 0.038, 0)), 0.12, 0.2, second, 23));
  const jet = new THREE.Mesh(new THREE.CylinderGeometry(0.0016, 0.0027, 1, 8, 1, true).translate(0, -0.5, 0), liquor);
  const amber = jet.geometry.attributes.position.count;
  jet.geometry.setAttribute('tint', new THREE.Float32BufferAttribute(Array.from({ length: amber }, () => [0.2, 0.06, 0.008]).flat(), 3));
  jet.geometry.setAttribute('sheen', new THREE.Float32BufferAttribute(Array.from({ length: amber }, () => [1, 0, 0.8]).flat(), 3));
  jet.visible = false;
  group.add(jet);

  const light = lantern(air);
  light.group.position.copy(LANTERN);
  group.add(light.group);

  const settle = () => {
    drink.position.y = 0.0115 + 0.0295 * level;
    drink.scale.setScalar(0.62 + 0.38 * Math.sqrt(level));
    drink.visible = level > 0.02;
  };
  settle();
  /** What the hands are doing: how far into it, in seconds. */
  let doing: { what: 'sip' | 'pour'; t: number } | null = null;
  const ease = THREE.MathUtils.smootherstep;
  const mouth = V(0, 0, 0), beside = V(0, 0, 0), spun = new THREE.Quaternion(), tip = V(0, 0, 0);
  const down = V(0, 1, 0).cross(ahead); // turning about this lowers the spout
  const TILT = 0.74, over = CUP.clone().add(V(0, 0.155, 0)).addScaledVector(ahead, -(0.095 * Math.cos(TILT) + 0.076 * Math.sin(TILT)));
  const place = () => {
    mug.position.copy(CUP);
    mug.quaternion.identity();
    pot.position.copy(POT);
    pot.quaternion.identity();
    jet.visible = false;
  };
  const steam = () => {
    fromCup.copy(mug.position).y += 0.012 + 0.026 * level;
    fromPot.copy(ahead).multiplyScalar(0.095).add(V(0, 0.072, 0)).applyQuaternion(pot.quaternion).add(pot.position);
  };
  place();
  steam();
  return {
    group,
    /** The lantern, 0 to 1. */
    burn: light.burn,
    /** Drink some, or pour some more: what is heard of it, or null while the hands are busy. */
    sip(): 'sip' | 'pour' | null {
      if (doing) return null;
      if (wanted <= 0.05) return this.pour();
      doing = { what: 'sip', t: 0 };
      return 'sip';
    },
    pour(): 'pour' | null {
      if (doing || wanted >= 0.95) return null;
      doing = { what: 'pour', t: 0 };
      return 'pour';
    },
    /** Tea goes down, comes up, and grows cold. True while cup or pot are moved. `calm`: nothing flies about. */
    live(dt: number, camera: THREE.PerspectiveCamera, calm: boolean): boolean {
      if (doing) {
        const t = (doing.t += dt);
        if (calm) { wanted = doing.what === 'sip' ? Math.max(0, wanted - 0.25) : 1; level = wanted; doing = null; }
        else if (doing.what === 'sip') {
          const up = ease(t, 0, 1.15) - ease(t, 2.1, 3.2), lean = ease(t, 0.95, 1.5) - ease(t, 1.95, 2.3);
          // To the lips: just below what is seen, and round the page if there is one.
          const low = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * 0.15 + (camera.fov < 50 ? 0.085 : 0.018);
          mouth.set(0.012, -low, -0.15).applyQuaternion(camera.quaternion).add(camera.position);
          beside.set(0.37, 0.98, 0.27);
          const a = CUP.clone().lerp(beside, up), b = beside.clone().lerp(mouth, up);
          mug.position.copy(a.lerp(b, up));
          const { y: yaw } = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ');
          mug.quaternion.setFromEuler(new THREE.Euler(0.62 * lean, yaw * up, 0, 'YXZ'));
          if (t > 1.4 && t - dt <= 1.4) wanted = Math.max(0, Math.round((wanted - 0.25) * 4) / 4);
          if (t > 3.2) { doing = null; place(); }
        } else {
          const there = ease(t, 0, 1.3) - ease(t, 3.5, 4.7), lean = ease(t, 0.9, 1.7) - ease(t, 3.1, 3.7);
          pot.position.lerpVectors(POT, over, there).y += Math.sin(Math.PI * Math.min(1, there)) * 0.07;
          pot.quaternion.copy(spun.setFromAxisAngle(down, TILT * lean));
          tip.copy(ahead).multiplyScalar(0.0955).add(V(0, 0.0755, 0)).applyQuaternion(pot.quaternion).add(pot.position);
          jet.visible = t > 1.55 && t < 3.25;
          jet.position.copy(tip);
          const fall = ease(t, 1.5, 1.68), done = ease(t, 3.1, 3.25);
          const long = tip.y - CUP.y - 0.012 - 0.029 * level;
          jet.position.y -= long * done;
          jet.scale.set(1, Math.max(0.001, long * (fall - done)), 1);
          if (t > 1.6) wanted = Math.max(wanted, ease(t, 1.6, 3.2));
          if (t > 4.7) { doing = null; wanted = 1; place(); }
        }
      }
      const before = level;
      level += (wanted - level) * (1 - Math.exp(-dt * 5));
      if (Math.abs(level - wanted) < 0.002) level = wanted;
      warm.value += ((level > 0.05 ? 0.35 + 0.65 * level : 0) - warm.value) * (1 - Math.exp(-dt * 0.8));
      if (before !== level) settle();
      steam();
      return !!doing;
    },
  };
}
