import { BREEZE } from '../room/wind';

/*
 * The shape of the bay and the way its waves run, once for the shaders and once for everything
 * that is worked out here: where a foot stands, which print is washed away, what can be heard.
 * Metres and seconds. The sea at rest is y = 0. The reader lies near x = 0, z = 0 and looks
 * along -z, out to sea. `out` is the way out to sea from the waterline, negative on land.
 */
export const SEA_BREEZE = `${BREEZE}
const vec2 onshore = vec2(-0.6, 0.8);`;

export const PERIOD = 7;
/** How long the water of one wave stays on the sand, and which part of that it is still climbing. */
const STAY = 7.4;
const CLIMB = 0.32;
/** The largest wave runs 1.2 + 3.3 × 1.30 metres up the beach. */
export const MAX_WASH = 5.5;
const TOPPLE = 6, FURTHER = 7, TRAVEL = 3;
/** How far from the middle one can walk along the bay. */
export const REACH = 58;

const { sin, sqrt, max, min, exp } = Math;
const clamp = (v: number, a: number, b: number) => min(max(v, a), b);
const smoothstep = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const fract = (v: number) => v - Math.floor(v);

/** The waterline: a crescent, a little uneven. */
export const waterline = (x: number) => -10 - 26 * (sqrt(1 + (x / 45) ** 2) - 1) + 0.45 * sin(x * 0.21 + 0.6) + 0.3 * sin(x * 0.43 + 2);
const turned = (x: number) => 1 / sqrt(1 + ((26 * x) / (2025 * sqrt(1 + (x / 45) ** 2))) ** 2);
export const outAt = (x: number, z: number) => (waterline(x) - z) * turned(x);

/** Height of the sand. */
export function ground(x: number, z: number): number {
  const out = outAt(x, z);
  if (out > 0) return -(0.04 * out + 0.234 * (1 - exp(-out / 3)) + 0.0011 * min(max(out - 22, 0), 130) ** 2);
  const land = -out;
  const up = 0.118 * land;
  const berm = 1.1 + 0.01 * max(land - 9, 0) + 0.035 * sin(x * 0.35 + land * 0.4) + 0.03 * sin(x * 0.9 - land * 0.7);
  const h = clamp(0.5 + (0.5 * (berm - up)) / 0.24, 0, 1);
  const dune = 1.35 + 0.75 * sin(x * 0.13 + 1.3) * sin(land * 0.17 + x * 0.05) + 0.3 * sin(x * 0.31 + land * 0.22);
  return berm + (up - berm) * h - 0.24 * h * (1 - h) + smoothstep(15, 31, land) * dune;
}

/** What is different from wave to wave: when wave `k` arrives at the waterline, and how big it is. */
const late = (k: number, x: number) => {
  const a = fract(k * 0.618034), b = fract(k * 0.754878);
  return 1.1 * sin(x * 0.029 + 0.8) + 0.5 * sin(x * 0.071 + 2.1) + 0.9 * (a - 0.5) + 0.4 * sin(x * 0.05 + a * 6.28) + 0.16 * sin(x * 0.23 + b * 6.28);
};
const size = (k: number, x: number) => 0.55 + 0.55 * fract(k * 0.754878) + 0.2 * sin(x * 0.06 + fract(k * 0.618034) * 12);

/** How far up the sand the water of the last waves reaches now, in metres from the waterline. */
export function reachOf(x: number, clock: number): number {
  let far = 0;
  const last = Math.floor(clock / PERIOD + 0.4);
  for (let k = last - 2; k <= last; k++) {
    const p = (clock - k * PERIOD - late(k, x)) / STAY;
    if (p <= 0 || p >= 1) continue;
    const high = 1.2 + 3.3 * size(k, x);
    far = max(far, high * (p < CLIMB ? 1 - (1 - p / CLIMB) ** 2 : 1 - ((p - CLIMB) / (1 - CLIMB)) ** 1.6));
  }
  return far;
}

/** Seconds from the point where a crest folds to the waterline. Larger waves break farther out. */
export function breakLead(height: number): number {
  return TRAVEL * (sqrt(1 + TOPPLE + FURTHER * height) - 1);
}

/** The waves that break near `x` between two moments: how big, and how long after `from`. */
export function breaking(x: number, from: number, to: number): { size: number; after: number }[] {
  const found: { size: number; after: number }[] = [];
  for (let k = Math.floor(from / PERIOD) - 2; k <= to / PERIOD + 3; k++) {
    // Heard from where it topples, some way out.
    const height = size(k, x);
    const at = k * PERIOD + late(k, x) - breakLead(height);
    if (at >= from && at < to) found.push({ size: height, after: at - from });
  }
  return found;
}

const f = (n: number) => { const s = String(n); return /[.e]/.test(s) ? s : `${s}.0`; };

/** The same in GLSL. Needs `uniform float clock`. */
export const COAST = `
const float PERIOD = ${f(PERIOD)}; const float STAY = ${f(STAY)}; const float CLIMB = ${f(CLIMB)};
float waterline(float x) { return -10.0 - 26.0 * (sqrt(1.0 + x * x / 2025.0) - 1.0) + 0.45 * sin(x * 0.21 + 0.6) + 0.3 * sin(x * 0.43 + 2.0); }
float turned(float x) { float s = 26.0 * x / (2025.0 * sqrt(1.0 + x * x / 2025.0)); return 1.0 / sqrt(1.0 + s * s); }
float outAt(vec2 p) { return (waterline(p.x) - p.y) * turned(p.x); }
/** Height of the sand under the sea and on the slope the waves wash. */
float slopeAt(float off) { float shelf = clamp(off - 22.0, 0.0, 130.0); return off > 0.0 ? -(0.04 * off + 0.234 * (1.0 - exp(-off / 3.0)) + 0.0011 * shelf * shelf) : -0.118 * off; }
float late(float k, float x) {
  float a = fract(k * 0.618034), b = fract(k * 0.754878);
  return 1.1 * sin(x * 0.029 + 0.8) + 0.5 * sin(x * 0.071 + 2.1) + 0.9 * (a - 0.5) + 0.4 * sin(x * 0.05 + a * 6.28) + 0.16 * sin(x * 0.23 + b * 6.28);
}
float sizeOf(float k, float x) { return 0.55 + 0.55 * fract(k * 0.754878) + 0.2 * sin(x * 0.06 + fract(k * 0.618034) * 12.0); }
float breakAt(float height) { return ${f(TOPPLE)} + ${f(FURTHER)} * height; }
/** Seconds a crest takes from \`off\` to the waterline: ever slower as the water gets shallow. */
float travel(float off) { return ${f(TRAVEL)} * (sqrt(max(off, 0.0) + 1.0) - 1.0); }
/** Where on the sand the water of a wave ends, \`age\` seconds after it reached the waterline. */
float edgeOf(float k, float x, float age) {
  float p = age / STAY;
  if (p <= 0.0 || p >= 1.0) return -9.0;
  float high = 1.2 + 3.3 * sizeOf(k, x);
  float q = p < CLIMB ? 1.0 - p / CLIMB : (p - CLIMB) / (1.0 - CLIMB);
  return high * (1.0 - (p < CLIMB ? q * q : pow(q, 1.6)));
}
`;
