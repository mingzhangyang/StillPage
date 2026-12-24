import * as THREE from 'three';

/* Sunlight on its way through the air. Kilometres; the light is measured by what comes in from outside. */

/** What the air takes from light that comes in at this height: Rayleigh, haze and ozone. */
export function through(way: THREE.Vector3, from = 0): THREE.Vector3 {
  const ground = 6360;
  const at = new THREE.Vector3(0, ground + from + 0.02, 0);
  const b = at.dot(way);
  const inside = b * b - at.lengthSq() + ground * ground;
  const far = -b + Math.sqrt(b * b - at.lengthSq() + 6460 ** 2);
  const lost = new THREE.Vector3();
  const steps = 48;
  for (let i = 0; i < steps; i++) {
    const h = at.clone().addScaledVector(way, (far * (i + 0.5)) / steps).length() - ground;
    if (h < 0 && inside > 0 && way.y < -0.02) return new THREE.Vector3();
    const r = Math.exp(-Math.max(h, 0) / 8), m = Math.exp(-Math.max(h, 0) / 1.2) * 0.0052, o = Math.max(0, 1 - Math.abs(h - 25) / 15);
    lost.add(new THREE.Vector3(0.0058 * r + m + 0.00065 * o, 0.0135 * r + m + 0.00188 * o, 0.0331 * r + m + 0.000085 * o).multiplyScalar(far / steps));
  }
  return new THREE.Vector3(Math.exp(-lost.x), Math.exp(-lost.y), Math.exp(-lost.z));
}

/** For a shader: what is seen of the sky from `high` kilometres up, looking along `d`, when the light comes from `l`. */
export const SKYLIGHT = `
const float GROUND = 6360.0;
float leave(vec3 o, vec3 d, float r) { float b = dot(o, d); return -b + sqrt(max(b * b - dot(o, o) + r * r, 0.0)); }
vec3 lossAt(float h, out vec3 thin, out float haze) {
  thin = vec3(0.0058, 0.0135, 0.0331) * exp(-h / 8.0);
  haze = 0.0047 * exp(-h / 1.2);
  return thin + haze * 1.11 + vec3(0.00065, 0.00188, 0.000085) * max(0.0, 1.0 - abs(h - 25.0) / 15.0);
}
vec3 through(vec3 p, vec3 l) {
  float far = leave(p, l, 6460.0) / 14.0;
  vec3 lost = vec3(0.0), thin; float haze;
  for (int i = 0; i < 14; i++) lost += lossAt(max(length(p + l * far * (float(i) + 0.5)) - GROUND, 0.0), thin, haze) * far;
  // The earth is in the way, but not with a hard edge.
  float up = dot(normalize(p), l), rim = -sqrt(max(1.0 - (GROUND * GROUND) / dot(p, p), 0.0));
  return exp(-lost) * smoothstep(rim - 0.012, rim + 0.012, up);
}
vec3 skylight(vec3 d, vec3 l, float high) {
  vec3 o = vec3(0.0, GROUND + high, 0.0), seen = vec3(1.0), sum = vec3(0.0), thin; float haze;
  float far = leave(o, d, 6460.0), c = dot(d, l), before = 0.0;
  float air = 0.0597 * (1.0 + c * c);
  const float g = 0.78;
  float dust = 0.0796 * (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * c, 1.5);
  for (int i = 0; i < 30; i++) {
    float t = far * pow((float(i) + 1.0) / 30.0, 2.2), dt = t - before;
    vec3 p = o + d * (before + dt * 0.5);
    before = t;
    vec3 loss = lossAt(length(p) - GROUND, thin, haze), lit = through(p, l);
    // The last term stands for light that has been thrown about more than once.
    vec3 here = lit * (thin * air + haze * dust) + sqrt(lit) * (thin + haze) * 0.03 * smoothstep(-0.12, 0.12, l.y);
    sum += seen * here * (1.0 - exp(-loss * dt)) / loss;
    seen *= exp(-loss * dt);
  }
  return sum;
}`;
