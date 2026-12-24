import * as THREE from 'three';
import { paint, sheet } from '../room/sheet';

/* What clouds are made of: domes upon domes, worked out once at the beginning. Both pictures can be laid side by side without a seam. */

const CHANCE = /* glsl */`
vec3 roll(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
float smoothed(float t) { return t * t * t * (t * (t * 6.0 - 15.0) + 10.0); }
/** Hills and hollows, the same again after \`n\` of them. */
float hills(vec3 p, float n) {
  vec3 i = floor(p), f = p - i, w = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  #define CORNER(o) dot(roll(mod(i + o, n) + n * 7.0) * 2.0 - 1.0, f - o)
  return mix(mix(mix(CORNER(vec3(0,0,0)), CORNER(vec3(1,0,0)), w.x), mix(CORNER(vec3(0,1,0)), CORNER(vec3(1,1,0)), w.x), w.y),
    mix(mix(CORNER(vec3(0,0,1)), CORNER(vec3(1,0,1)), w.x), mix(CORNER(vec3(0,1,1)), CORNER(vec3(1,1,1)), w.x), w.y), w.z);
}
`;

/** Red: domes some 8 to a side, with lesser ones on them. Green: gentle swells. Blue: small domes, 24 to a side. Alpha: finer swells. */
export function wool(renderer: THREE.WebGLRenderer): THREE.Texture {
  const SIZE = 1024;
  const target = new THREE.WebGLRenderTarget(SIZE, SIZE, { depthBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true });
  paint(renderer, sheet({
    fragmentShader: /* glsl */`
      in vec2 vUv; out vec4 colour; ${CHANCE}
      float dome(vec2 p, float n, float seed) {
        p *= n; vec2 i = floor(p), f = p - i; float most = 0.0, second = 0.0;
        for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) {
          vec2 o = vec2(x, y); vec3 r = roll(vec3(mod(i + o, n), seed));
          vec2 d = o + 0.12 + 0.76 * r.xy - f; float h = (0.72 + 0.42 * r.z) - dot(d, d) * 1.15;
          if (h > most) { second = most; most = h; } else second = max(second, h);
        }
        // Where two meet, the furrow is not quite sharp.
        float k = max(0.12 - (most - second), 0.0) / 0.12;
        return most + k * k * 0.03;
      }
      float rolling(vec2 p, float n, float seed) { float sum = 0.0, w = 0.5; for (int i = 0; i < 6; i++) { sum += w * hills(vec3(p * n, seed), n); n *= 2.0; w *= 0.5; seed += 13.0; } return sum; }
      float domes(vec2 p, float n, float seed) { return dome(p, n, seed) * 0.62 + dome(p, n * 2.0, seed + 3.0) * 0.27 + dome(p, n * 4.0, seed + 5.0) * 0.13; }
      void main() {
        vec2 p = vUv, bent = vec2(rolling(p, 5.0, 3.5), rolling(p, 5.0, 9.5));
        colour = vec4(domes(p + bent * 0.085, 8.0, 1.0), 0.5 + 1.1 * rolling(p, 3.0, 20.5), domes(p + bent * 0.05, 24.0, 40.0), 0.5 + 1.1 * rolling(p, 9.0, 55.5));
      }`,
  }), target);
  return target.texture;
}

/** The same in three dimensions, for what is near by. Red: domes; green: their swells. */
export function fleece(renderer: THREE.WebGLRenderer): THREE.Texture {
  const SIZE = 48;
  const target = new THREE.WebGL3DRenderTarget(SIZE, SIZE, SIZE, { depthBuffer: false });
  Object.assign(target.texture, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, wrapR: THREE.RepeatWrapping, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const layer = sheet({
    uniforms: { deep: { value: 0 } },
    fragmentShader: /* glsl */`
      in vec2 vUv; out vec4 colour; uniform float deep; ${CHANCE}
      float dome(vec3 p, float n, float seed) {
        p *= n; vec3 i = floor(p), f = p - i; float least = 2.0;
        for (int z = -1; z < 2; z++) for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) {
          vec3 o = vec3(x, y, z), d = o + roll(mod(i + o, n) + seed) - f; least = min(least, dot(d, d));
        }
        return 1.0 - min(least * 1.25, 1.0);
      }
      void main() {
        vec3 p = vec3(vUv, deep);
        colour = vec4(dome(p, 4.0, 11.0) * 0.6 + dome(p, 8.0, 31.0) * 0.28 + dome(p, 16.0, 51.0) * 0.12, 0.5 + 0.9 * (hills(p * 4.0, 4.0) * 0.6 + hills(p * 8.0, 8.0) * 0.3 + hills(p * 16.0, 16.0) * 0.15), 0.0, 1.0);
      }`,
  });
  for (let i = 0; i < SIZE; i++) {
    layer.uniforms.deep.value = (i + 0.5) / SIZE;
    paint(renderer, layer, target, { layer: i });
  }
  return target.texture;
}
