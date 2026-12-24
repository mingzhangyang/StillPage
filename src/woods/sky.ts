import * as THREE from 'three';
import { GLSL3 } from 'three';

/*
 * What the hour does to the light in the woods. All numbers are linear light. The sun comes
 * up beyond the brook on the right, passes over the path ahead and goes down behind the
 * cabin, so that whoever sits at the table always sees it come through the trees.
 */
type Rgb = [number, number, number];
export interface Hour {
  /** The way to the sun, or by night to the moon: degrees to the right of the path, and above the horizon. */
  aside: number;
  high: number;
  /** Its light, that of the sky overhead, and of the sky near the horizon. */
  sun: Rgb;
  sky: Rgb;
  rim: Rgb;
  /** Mist: how much of it is everywhere, and how much lies on the ground. */
  haze: number;
  mist: number;
  /** Lamps in the windows and on the porch. */
  lamps: number;
  stars: number;
  exposure: number;
}

const NIGHT: Hour = { aside: 34, high: 40, sun: [0.1, 0.135, 0.2], sky: [0.0125, 0.02, 0.042], rim: [0.014, 0.023, 0.045], haze: 0.7, mist: 0.9, lamps: 1, stars: 1, exposure: 3.7 };
const HOURS: [number, Hour][] = [
  [0, NIGHT],
  [5, { ...NIGHT, aside: 40, high: 30 }],
  [5.7, { aside: 60, high: 12, sun: [0.012, 0.014, 0.02], sky: [0.05, 0.075, 0.13], rim: [0.13, 0.12, 0.13], haze: 1.3, mist: 1.7, lamps: 1, stars: 0.3, exposure: 3.6 }],
  [6.25, { aside: 57, high: 3, sun: [0.35, 0.16, 0.07], sky: [0.16, 0.19, 0.27], rim: [0.52, 0.38, 0.3], haze: 1.6, mist: 2.2, lamps: 0.8, stars: 0, exposure: 2 }],
  [6.8, { aside: 53, high: 11, sun: [3.1, 1.95, 1.05], sky: [0.3, 0.34, 0.42], rim: [1.05, 0.8, 0.6], haze: 1.3, mist: 1.6, lamps: 0.45, stars: 0, exposure: 1.18 }],
  [8, { aside: 48, high: 24, sun: [4.6, 3.7, 2.6], sky: [0.44, 0.53, 0.66], rim: [1.15, 1.08, 0.98], haze: 0.75, mist: 0.95, lamps: 0.15, stars: 0, exposure: 0.94 }],
  [9.5, { aside: 43, high: 37, sun: [5.6, 4.9, 3.8], sky: [0.5, 0.62, 0.8], rim: [1.15, 1.2, 1.2], haze: 0.45, mist: 0.42, lamps: 0.1, stars: 0, exposure: 0.86 }],
  [12.5, { aside: 6, high: 52, sun: [6, 5.4, 4.5], sky: [0.52, 0.66, 0.86], rim: [1.15, 1.22, 1.26], haze: 0.28, mist: 0.14, lamps: 0.1, stars: 0, exposure: 0.84 }],
  [15, { aside: -22, high: 36, sun: [5.6, 4.7, 3.5], sky: [0.48, 0.6, 0.78], rim: [1.15, 1.14, 1.06], haze: 0.32, mist: 0.16, lamps: 0.12, stars: 0, exposure: 0.87 }],
  [16.4, { aside: -35, high: 20, sun: [4.7, 3.2, 1.85], sky: [0.38, 0.43, 0.52], rim: [1.2, 0.95, 0.68], haze: 0.55, mist: 0.4, lamps: 0.5, stars: 0, exposure: 0.98 }],
  [17.2, { aside: -43, high: 10, sun: [3.9, 1.95, 0.8], sky: [0.27, 0.27, 0.34], rim: [1.3, 0.72, 0.36], haze: 1, mist: 0.95, lamps: 0.8, stars: 0, exposure: 1.22 }],
  [18, { aside: -49, high: 2, sun: [0.4, 0.13, 0.05], sky: [0.12, 0.13, 0.2], rim: [0.55, 0.28, 0.2], haze: 1.2, mist: 1.3, lamps: 1, stars: 0.05, exposure: 2.2 }],
  [18.7, { aside: 18, high: 12, sun: [0.014, 0.018, 0.026], sky: [0.04, 0.062, 0.12], rim: [0.09, 0.09, 0.13], haze: 1, mist: 1.3, lamps: 1, stars: 0.35, exposure: 3.4 }],
  [20, { ...NIGHT, aside: 24, high: 28 }],
  [24, NIGHT],
];

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export function hourAt(hour: number): Hour {
  const h = ((hour % 24) + 24) % 24;
  const i = HOURS.findIndex(([at]) => at > h);
  const [[from, a], [to, b]] = [HOURS[i - 1], HOURS[i]];
  const t = (h - from) / (to - from);
  // By the light of neither sun nor moon, the one gives way to the other.
  const jump = Math.abs(a.aside - b.aside) > 40 ? THREE.MathUtils.smoothstep(t, 0.25, 0.75) : t;
  const rgb = (k: 'sun' | 'sky' | 'rim') => a[k].map((v, n) => mix(v, b[k][n], t)) as Rgb;
  const num = (k: 'haze' | 'mist' | 'lamps' | 'stars' | 'exposure') => mix(a[k], b[k], t);
  return {
    aside: mix(a.aside, b.aside, jump), high: mix(a.high, b.high, jump), sun: rgb('sun'), sky: rgb('sky'), rim: rgb('rim'),
    haze: num('haze'), mist: num('mist'), lamps: num('lamps'), stars: num('stars'), exposure: num('exposure'),
  };
}
/** The way to the light, of length 1. */
export function wayTo({ aside, high }: Pick<Hour, 'aside' | 'high'>): THREE.Vector3 {
  const a = THREE.MathUtils.degToRad(aside), h = THREE.MathUtils.degToRad(high);
  return new THREE.Vector3(Math.sin(a) * Math.cos(h), Math.sin(h), -Math.cos(a) * Math.cos(h));
}

/** What is seen of the sky in some direction; also where water and windows look for it. */
export const HEAVEN = /* glsl */`
float hash21(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float soft2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1, 0)), f.x), mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), f.x), f.y); }
vec3 heaven(vec3 d, float clouds) {
  float up = clamp(d.y, 0.0, 1.0);
  vec3 c = mix(rimLight * vec3(0.9, 0.96, 1.0), skyLight * vec3(0.5, 0.76, 1.12), pow(up, 0.36));
  float towards = max(dot(d, sunWay), 0.0);
  c += sunLight * (0.16 * pow(towards, 6.0) + 0.5 * pow(towards, 60.0)) * (1.0 - 0.5 * up);
  if (clouds > 0.0) {
    vec2 q = d.xz / (up + 0.22) * 1.6 + vec2(clock * 0.004, 0.0);
    float n = soft2(q) * 0.5 + soft2(q * 2.1 + 7.0) * 0.28 + soft2(q * 4.3) * 0.14 + soft2(q * 9.0) * 0.08;
    float k = smoothstep(0.5, 0.78, n) * smoothstep(0.02, 0.3, up);
    c = mix(c, skyLight * 1.1 + rimLight * 0.55 + sunLight * (0.1 + 0.25 * pow(towards, 4.0)) * (1.0 - k * 0.5), k * 0.75 * clouds);
  }
  return c;
}
/** What shines back from something smooth: sky between the crowns, and dark woods below them. Needs AIR. */
vec3 mirrored(vec3 r, float open) {
  float turn = atan(r.x, r.z);
  float crowns = smoothstep(0.3, 0.75, r.y + 0.3 * (soft2(vec2(turn * 7.0, r.y * 5.0)) - 0.5) + 0.25 * (open - 0.5));
  float stems = soft2(vec2(turn * 26.0, r.y * 3.0));
  vec3 wood = (skyLight * vec3(0.17, 0.25, 0.1) + rimLight * vec3(0.05, 0.07, 0.03) + sunLight * vec3(0.024, 0.034, 0.008)) * (0.35 + stems) * (0.5 + open);
  return mix(wood * smoothstep(-0.6, 0.1, r.y), heaven(r, 0.0) * (0.3 + 0.7 * open), crowns);
}
`;

/** The sky itself, with sun, moon and stars. */
export function dome(now: Record<string, THREE.IUniform>): THREE.Mesh {
  const material = new THREE.ShaderMaterial({
    glslVersion: GLSL3, side: THREE.BackSide, depthWrite: false, uniforms: now,
    vertexShader: 'out vec3 way; void main() { way = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: /* glsl */`
      in vec3 way; out vec4 colour;
      uniform vec3 sunLight, skyLight, rimLight, sunWay; uniform float clock, stars, moon;
      ${HEAVEN}
      void main() {
        vec3 d = normalize(way);
        vec3 c = heaven(d, 1.0);
        float towards = dot(d, sunWay);
        if (moon > 0.5) {
          // The moon, with its dark seas.
          vec3 a = normalize(cross(sunWay, vec3(0, 1, 0))), b = cross(a, sunWay);
          vec2 q = vec2(dot(d, a), dot(d, b)) / 0.02;
          float disc = smoothstep(1.02, 0.96, length(q)) * step(0.0, towards);
          c += vec3(1.0, 0.98, 0.92) * disc * (0.5 + 0.6 * smoothstep(0.25, 0.75, soft2(q * 1.6 + 5.0) * 0.65 + soft2(q * 4.0) * 0.35)) + sunLight * 1.6 * pow(max(towards, 0.0), 900.0);
        } else c += sunLight * 14.0 * smoothstep(0.99965, 0.99985, towards);
        if (stars > 0.01) {
          vec3 s = d * 95.0; vec3 cell = floor(s); vec3 f = fract(s) - 0.5;
          float h = hash21(cell.xy + cell.z * 17.3);
          float twinkle = 0.75 + 0.25 * sin(clock * (1.0 + 3.0 * fract(h * 37.0)) + h * 90.0);
          c += vec3(0.8, 0.88, 1.0) * stars * step(0.955, h) * smoothstep(0.32, 0.0, length(f)) * (0.03 + 0.16 * pow(fract(h * 311.0), 6.0)) * twinkle * smoothstep(0.0, 0.25, d.y);
        }
        colour = vec4(c, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 3), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 5; // after everything that hides it
  return mesh;
}
