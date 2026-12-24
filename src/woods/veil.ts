import type { Veil } from '../room/picture';
import { AIR, type Air } from './air';

/* The air between the trees: haze and mist, lit wherever the sun finds a way between the crowns. */

const STEPS = 14;
export const veil = (air: Air): Veil => ({
  uniforms: air.now, ready: () => air.bind(), spread: 2,
  code: /* glsl */`
      ${AIR}
      float hash(vec3 q) { q = fract(q * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float soft(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
          mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
      vec4 veil(vec3 d, float span, float g) {
        float end = min(span, 95.0);
        // How the haze throws light on: mostly ahead.
        float c = dot(d, sunWay);
        float phase = 0.17 / pow(1.27 - c, 1.5) + 0.08;
        vec3 sum = vec3(0.0); float left = 1.0, before = 0.0;
        for (int i = 0; i < ${STEPS}; i++) {
          float t = (float(i) + g) / float(${STEPS}); t = end * t * t * 0.75 + end * t * 0.25;
          float next = (float(i) + 1.0) / float(${STEPS}); next = end * next * next * 0.75 + end * next * 0.25;
          vec3 q = eyeAt + d * t;
          float drift = soft(vec3(q.x * 0.16 + clock * 0.035, q.y * 0.4, q.z * 0.16 - clock * 0.02));
          float thick = 0.0026 * haze * exp(-max(q.y, 0.0) * 0.045) + 0.0095 * mist * exp(-max(q.y + 0.7, 0.0) / 1.15) * smoothstep(0.2, 0.85, drift);
          vec3 w = inMap(wideAt, q).xyz; w.z -= 0.0015;
          float lit = inside(w.xy, 0.01) > 0.0 ? texture(wideShade, w) : 0.5;
          float open = openTo(q);
          vec3 l = sunLight * lit * phase + mix(rimLight, skyLight, 0.5) * (0.06 + 0.34 * open);
          float pass = exp(-thick * (next - before));
          sum += l * left * (1.0 - pass);
          left *= pass; before = next;
        }
        // Lamps glow in it, however far apart the steps are.
        for (int i = 0; i < ${2}; i++) {
          vec3 o = lampAt[i].xyz - eyeAt; float b = dot(o, d), h = sqrt(max(dot(o, o) - b * b, 0.0)) + 0.06;
          sum += lampLight[i] * vec3(1.0, 0.72, 0.7) * (0.005 * haze + 0.006 * mist) * (atan((end - b) / h) + atan(b / h)) / h * 0.5;
        }
        return vec4(sum, left);
      }`,
});
