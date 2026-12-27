import * as THREE from 'three';
import { noise, PI } from '../room/chance';
import { Mould, V, type V3 } from '../room/shapes';
import { bow, FINE, IRON, type Make, pipe, turned } from '../room/turnery';
import { crag } from './ground';
import type { Matters } from './matter';

/* Where the reader sits: a slab of rock on two others, a strip of blue cloth, a storm lantern, and a round stone to sit on. */

/** Height of the table, where the open book lies in the middle. */
export const TOP = 0.72;
export const LAMP = V(0.6, TOP, -0.31);
/** The slab was broken out of the mountain: its middle, and how far it is from there to its edge. */
const MID = V(0, 0, -0.07);
const edge = (a: number) => { const c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)); return (1 / ((c / 0.965) ** 5.5 + (s / 0.49) ** 5.5) ** (1 / 5.5)) * (1 + 0.028 * noise(Math.cos(a) * 2.4 + 7, Math.sin(a) * 2.4)) - 0.012 * Math.abs(noise(a * 6, 3)); };
/** The part of its top that is level and has straight sides, from above. */
export const BOARD = (() => {
  const round = Array.from({ length: 360 }, (_, i) => { const a = (i / 180) * PI, w = edge(a) * 0.93; return [Math.cos(a) * w, Math.sin(a) * w]; }).filter(([x]) => Math.abs(x) < 0.74);
  const near = (side: number) => Math.min(...round.filter(([, z]) => z * side > 0).map(([, z]) => z * side));
  return new THREE.Box2(new THREE.Vector2(-0.72, MID.z - near(-1)), new THREE.Vector2(0.72, MID.z + near(1)));
})();
/** Its flame. */
export const FLAME = V(LAMP.x, TOP + 0.137, LAMP.z);

export function table({ rock, smooth }: Matters, clock: THREE.IUniform<number>) {
  const group = new THREE.Group();
  const add = <T extends THREE.Mesh>(mesh: T): T => { mesh.castShadow = mesh.receiveShadow = true; group.add(mesh); return mesh; };

  /* ---------- Stone ---------- */
  // The slab, its top worn smooth. Rings from the middle outwards, over the edge and under.
  const slab = new Mould(), ROUND = 120;
  const rings: [number, number][] = [[0, 0], [0.4, 0], [0.75, 0], [0.93, 0], [0.985, 0.0015], [0.996, 0.007], [1.004, 0.02], [1.008, 0.045], [0.998, 0.08], [0.985, 0.108], [0.94, 0.128], [0.6, 0.135], [0, 0.135]];
  rings.forEach(([r, down], k) => {
    for (let i = 0; i <= ROUND; i++) {
      const a = (i / ROUND) * PI * 2, w = edge(a) * r, rough = k > 5 ? 0.016 * noise(Math.cos(a) * 9 + k, Math.sin(a) * 9 + down * 40) : 0;
      slab.point(V(MID.x + Math.cos(a) * (w + rough), TOP - 0.0025 - down + (k > 9 ? rough : 0), MID.z + Math.sin(a) * (w + rough)), V(0, 1, 0), 0, 0);
      if (k && i) { const c = slab.count - 1, b = c - ROUND - 1; slab.quad(b - 1, b, c, c - 1); }
    }
  });
  const granite = rock('table', '0.0', 'mix(vec3(0.7, 0.71, 0.74), vec3(0.9, 0.88, 0.85), n1)', { fragment: {
    // Close to the eye: grains of quartz, mica and feldspar.
    map_fragment: `float fine0 = 1.0 - smoothstep(0.8, 3.0, away); float speck = soft(vWorld * 420.0), grain = soft(vWorld * 170.0 + 9.0); c = mix(c, threeWays(granite, vWorld * 1.4 + 0.2, k), 0.55);
      c *= mix(1.0, 0.84 + 0.3 * grain, fine0); c = mix(c, vec3(0.06), smoothstep(0.76, 0.84, speck) * 0.55 * fine0); c = mix(c, vec3(0.45, 0.43, 0.4), smoothstep(0.78, 0.86, soft(vWorld * 300.0 + 40.0)) * 0.4 * fine0);
      bumped = mix(bumped, vec3(0.0), smoothstep(0.93, 0.995, f.y) * 0.72); hollow0 = mix(hollow0, 1.0, 0.6);`,
  } });
  add(new THREE.Mesh(slab.geometry(true), granite));
  for (const [x, z, seed, size, turn] of [[-0.53, -0.08, 21, V(0.27, 0.42, 0.42), 0.3], [0.55, -0.1, 34, V(0.25, 0.43, 0.4), 2.1]] as const) {
    const leg = add(new THREE.Mesh(crag(seed, 14), granite));
    leg.position.set(x, 0.26, z);
    leg.scale.copy(size);
    leg.rotation.y = turn;
  }
  // The seat is a drum of stone, as they stand in old gardens.
  const drum = new Mould(FINE), pale: Make = { tint: [0.17, 0.165, 0.155], sheen: [0.08, 0, 0] };
  turned(drum, [[0, 0], [0.155, 0], [0.165, 0.012], [0.162, 0.035], [0.185, 0.07], [0.205, 0.14], [0.21, 0.21], [0.205, 0.28], [0.185, 0.35], [0.163, 0.383], [0.166, 0.405], [0.156, 0.419], [0, 0.421]], V(0, 0, 0.82), pale, 40);
  const metal = smooth('metal');
  add(new THREE.Mesh(drum.geometry(), rock('drum', '0.0', 'vec3(0.72, 0.72, 0.73)')));

  /* ---------- Cloth ---------- */
  // Dyed with indigo in a pattern folded and tied into it; it hangs a little way over the far edge and the near one.
  const cloth = new Mould(), [NU, NV] = [30, 70], HALF = 0.235;
  const near = MID.z + edge(PI / 2) + 0.006, far = MID.z - edge(PI / 2) - 0.006;
  const shape = (u: number, v: number): V3 => {
    const x = u * HALF + 0.004 * noise(v * 9, 2), z = far - 0.1 + v * (near - far + 0.27), over = Math.max(z - near + 0.02, far - z + 0.02, 0), dir = z > 0 ? 1 : -1;
    if (over <= 0) return V(x, TOP - 0.0011 + 0.0006 * noise(x * 30, z * 30), z);
    // Round the edge, then straight down, in folds that open towards the hem.
    const bend = Math.min(over / 0.032, PI / 2) , y = -0.02 * (1 - Math.cos(bend)) - Math.max(0, over - 0.032 * (PI / 2));
    return V(x * (1 - 0.03 * Math.min(1, over * 6)), TOP - 0.0011 + y, (dir > 0 ? near : far) + dir * (0.022 * Math.sin(bend) - 0.016 + 0.007 * Math.sin(u * 7.5 + dir) * Math.min(1, over * 9)));
  };
  for (let b = 0; b <= NV; b++) for (let a = 0; a <= NU; a++) {
    const u = (a / NU) * 2 - 1, v = b / NV;
    cloth.point(shape(u, v), V(0, 1, 0), u * 0.5 + 0.5, v * 2.9);
    if (a && b) { const c = cloth.count - 1; cloth.quad(c - 1, c, c - NU - 1, c - NU - 2); }
  }
  const surface = indigo();
  add(new THREE.Mesh(cloth.geometry(true), surface));

  /* ---------- The lantern ---------- */
  const still = new Mould(FINE), O = V(0, 0, 0), PAINT: Make = { tint: [0.02, 0.042, 0.036], sheen: [0.5, 0, 0] };
  turned(still, [[0, 0], [0.056, 0], [0.06, 0.003], [0.06, 0.032], [0.056, 0.038], [0.03, 0.045], [0.026, 0.052], [0.026, 0.06], [0.033, 0.064], [0.035, 0.07], [0.022, 0.0735], [0.012, 0.08], [0.01, 0.092], [0, 0.093]], O, (i) => (i > 8 ? { tint: [0.5, 0.35, 0.14], sheen: [0.6, 1, 0] } : PAINT), 40);
  turned(still, [[0.031, 0.205], [0.035, 0.208], [0.034, 0.216], [0.026, 0.224], [0.026, 0.236], [0.036, 0.24], [0.034, 0.248], [0.02, 0.256], [0, 0.258]], O, PAINT, 32);
  for (const s of [-1, 1]) pipe(still, bow([V(s * 0.05, 0.036, 0), V(s * 0.062, 0.07, 0), V(s * 0.064, 0.15, 0), V(s * 0.055, 0.215, 0), V(s * 0.03, 0.238, 0)], 20), () => 0.0052, PAINT, 9);
  for (const y of [0.11, 0.165]) pipe(still, Array.from({ length: 33 }, (_, i) => V(Math.cos((i / 32) * PI * 2) * 0.0475, y, Math.sin((i / 32) * PI * 2) * 0.0475)), () => 0.0014, IRON, 5);
  for (const a of [0.8, 0.8 + PI]) pipe(still, [V(Math.cos(a) * 0.045, 0.07, Math.sin(a) * 0.045), V(Math.cos(a) * 0.0485, 0.138, Math.sin(a) * 0.0485), V(Math.cos(a) * 0.036, 0.21, Math.sin(a) * 0.036)], () => 0.0014, IRON, 5);
  pipe(still, bow([V(-0.061, 0.17, 0), V(-0.078, 0.23, 0.014), V(-0.05, 0.31, 0.03), V(0, 0.335, 0.035), V(0.05, 0.31, 0.03), V(0.078, 0.23, 0.014), V(0.061, 0.17, 0)], 36), () => 0.0021, IRON, 7);
  const lantern = add(new THREE.Mesh(still.geometry(), metal));
  lantern.position.copy(LAMP);
  lantern.rotation.y = 0.5;
  const globe = new Mould();
  const line = [[0.03, 0.07], [0.036, 0.085], [0.0435, 0.11], [0.0455, 0.137], [0.043, 0.165], [0.036, 0.19], [0.031, 0.207]] as const;
  globe.add((() => { const m = new Mould(FINE); turned(m, new THREE.CatmullRomCurve3(line.map(([r, y]) => V(r, y, 0))).getPoints(20).map((p) => [p.x, p.y]), O, IRON, 36); return Object.assign(new Mould(), { at: m.at, n: m.n, uv: m.uv, faces: m.faces }); })(), new THREE.Matrix4());
  const glass = new THREE.Mesh(globe.geometry(), new THREE.MeshPhysicalMaterial({ color: '#000', roughness: 0.04, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false, specularIntensity: 1 }));
  glass.position.copy(LAMP);
  glass.renderOrder = 7;
  group.add(glass);
  const on = { value: 0 };
  const fire = new THREE.Mesh(new THREE.PlaneGeometry(0.034, 0.062).translate(0, 0.02, 0), new THREE.ShaderMaterial({
    uniforms: { on, clock, foot: { value: V(LAMP.x, LAMP.y + 0.098, LAMP.z) } }, glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, side: THREE.DoubleSide,
    vertexShader: 'uniform vec3 foot; out vec2 vUv; void main() { vUv = uv; vec3 to = normalize(vec3(cameraPosition.x - foot.x, 0.0, cameraPosition.z - foot.z)); gl_Position = projectionMatrix * viewMatrix * vec4(foot + vec3(to.z, 0.0, -to.x) * position.x + vec3(0.0, position.y, 0.0), 1.0); }',
    fragmentShader: /* glsl */`in vec2 vUv; out vec4 colour; uniform float on, clock;
      void main() {
        vec2 p = vUv * 2.0 - 1.0; p.x += 0.1 * sin(clock * 5.1 + p.y * 2.0) * (p.y + 1.0) * 0.5; p.y += 0.05 * sin(clock * 7.7);
        float h = (p.y + 0.78) / 1.35, w = 0.62 * sqrt(clamp(h, 0.0, 1.0)) * pow(clamp(1.0 - h, 0.0, 1.0), 0.55) * 1.5;
        float a = h > 0.0 && h < 1.0 ? smoothstep(w, w * 0.3, abs(p.x)) : 0.0;
        vec3 c = mix(vec3(0.15, 0.25, 1.0) * 0.25, mix(vec3(1.0, 0.6, 0.2), vec3(1.0, 0.36, 0.08), h * h), smoothstep(0.02, 0.3, h));
        colour = vec4(c * a * on * 5.0, 0.0);
      }`,
  }));
  fire.frustumCulled = false;
  fire.renderOrder = 8;
  group.add(fire);
  const lamp = new THREE.PointLight(new THREE.Color(1, 0.6, 0.27), 0, 9, 2);
  // It lights the page from a little higher up than it burns.
  lamp.position.copy(FLAME).add(V(0, 0.13, 0));
  group.add(lamp);
  return { group, surface, lamp, burn(strength: number, brightness: number): void { on.value = strength * brightness; fire.visible = strength > 0.01; } };
}

/** Cloth tied and dyed: rings of white dots in the blue, and a border. */
function indigo(): THREE.MeshStandardMaterial {
  const W = 256, H = 512, canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const pen = canvas.getContext('2d')!;
  pen.fillStyle = '#1d3352';
  pen.fillRect(0, 0, W, H);
  pen.fillStyle = 'rgba(222,226,220,.82)';
  const spot = (x: number, y: number, r: number) => { pen.beginPath(); pen.arc(x, y, r, 0, PI * 2); pen.fill(); };
  for (const x of [14, 24, W - 24, W - 14]) for (let y = 4; y < H; y += 8) spot(x, y, x > 20 && x < W - 20 ? 1.1 : 1.7);
  for (const [cx, cy] of [[W / 2, H / 4], [W / 2, (H * 3) / 4]]) {
    for (const [r, n, s] of [[84, 44, 1.9], [72, 38, 1.4], [44, 24, 1.8], [12, 8, 1.6]]) for (let i = 0; i < n; i++) spot(cx + Math.cos((i / n) * PI * 2) * r, cy + Math.sin((i / n) * PI * 2) * r, s);
    // A flower of eight petals.
    for (let i = 0; i < 8; i++) for (let k = 0; k <= 10; k++) { const t = k / 10, a = (i / 8) * PI * 2, w = Math.sin(t * PI) * 9; for (const o of [-1, 1]) { const r = 18 + t * 46; spot(cx + Math.cos(a) * r - Math.sin(a) * w * o, cy + Math.sin(a) * r + Math.cos(a) * w * o, 1.2); } }
  }
  for (const [cx, cy] of [[W / 2 - 78, 0], [W / 2 + 78, 0], [W / 2 - 78, H / 2], [W / 2 + 78, H / 2], [W / 2 - 78, H], [W / 2 + 78, H]]) for (const [r, n] of [[22, 16], [12, 9], [3, 3]]) for (let i = 0; i < n; i++) spot(cx + Math.cos((i / n) * PI * 2) * r, cy + Math.sin((i / n) * PI * 2) * r, 1.3);
  const map = new THREE.CanvasTexture(canvas);
  Object.assign(map, { colorSpace: THREE.SRGBColorSpace, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 8 });
  const material = new THREE.MeshStandardMaterial({ map, roughness: 1, side: THREE.DoubleSide });
  material.onBeforeCompile = (s) => {
    // Threads, as far as they can be made out; and the dye has not taken evenly.
    s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      { vec2 q = vMapUv * vec2(470.0, 340.0), w = fwidth(q); float seen = 1.0 - smoothstep(0.25, 0.7, max(w.x, w.y)); vec2 t = abs(fract(q) - 0.5) * 2.0; float over = mod(floor(q.x) + floor(q.y), 2.0);
        diffuseColor.rgb *= mix(1.0, 0.78 + 0.4 * mix(1.0 - t.x * t.x, 1.0 - t.y * t.y, over), seen) * (0.88 + 0.24 * sin(vMapUv.y * 23.0 + sin(vMapUv.x * 9.0) * 2.0) * sin(vMapUv.x * 13.0) * 0.6 + 0.06); }`);
  };
  return material;
}
