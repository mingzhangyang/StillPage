import * as THREE from 'three';
import { AIR, type Air, plain } from './air';
import { breadth, brook, clamp, GLADE, ground, hypot, noise, step, trailAt } from './land';
import { Mould, V } from './shapes';

/*
 * The ground: moss, needles, trodden earth and the bed of the brook, that lie over one another
 * as the lie of the land has it. A map of the land is there for all that grows on it.
 */

/** The map covers this square, so many dots wide: height, way from the path, way from the water, and how lush it is. */
export const MAP = { size: 512, half: 52, x: -1, z: -15 };
export function survey(): THREE.DataTexture {
  const { size, half, x: mx, z: mz } = MAP;
  const data = new Uint16Array(size * size * 4);
  const half16 = THREE.DataUtils.toHalfFloat;
  for (let j = 0, i = 0; j < size; j++) for (let k = 0; k < size; k++, i += 4) {
    const x = mx - half + ((k + 0.5) / size) * 2 * half, z = mz - half + ((j + 0.5) / size) * 2 * half;
    const b = brook.near(x, z);
    const glade = step(GLADE.r + 2, GLADE.r - 3, hypot(x - GLADE.x, z - GLADE.z));
    const wet = b.far - breadth(b.along);
    data[i] = half16(ground(x, z));
    data[i + 1] = half16(trailAt(x, z));
    data[i + 2] = half16(wet);
    data[i + 3] = half16(clamp(0.45 + 0.75 * noise(x / 5.2 + 30, z / 5.2) + 0.3 * noise(x / 1.9, z / 1.9 + 8) + 0.35 * step(4, 1, wet) + 0.55 * glade));
  }
  const map = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.HalfFloatType);
  map.minFilter = map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}
export const ON_MAP = /* glsl */`
uniform highp sampler2D land;
vec4 landAt(vec2 p) { return textureLod(land, (p - vec2(${MAP.x.toFixed(1)}, ${MAP.z.toFixed(1)})) / ${(MAP.half * 2).toFixed(1)} + 0.5, 0.0); }
`;

/** Tilt a surface by the slope of its relief, where only the picture's coordinates are known. */
export const TILT = /* glsl */`
vec3 tilted(vec3 n, vec3 p, vec2 uv, vec2 slope) {
  vec3 dx = dFdx(p), dy = dFdy(p); vec2 du = dFdx(uv), dv = dFdy(uv);
  vec3 a = cross(dy, n), b = cross(n, dx);
  vec3 t = a * du.x + b * dv.x, s = a * du.y + b * dv.y;
  float k = inversesqrt(max(max(dot(t, t), dot(s, s)), 1e-12));
  return normalize(n + (t * slope.x + s * slope.y) * k);
}
`;

const PATCH = 13;
/** The ground in patches, fine where one walks and coarse beyond. */
export function earth(air: Air, land: THREE.Texture, layers: THREE.Texture, relief: THREE.Texture): THREE.Group {
  const group = new THREE.Group();
  const material = plain(air.now, {
    uniforms: { land: { value: land }, layers: { value: layers }, relief: { value: relief } },
    vertexShader: 'out vec3 vWorld, vN; void main() { vWorld = position; vN = normal; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`
      in vec3 vWorld, vN; layout(location = 0) out vec4 colour;
      uniform mediump sampler2DArray layers, relief;
      ${AIR}${ON_MAP}
      float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
      /** The same picture twice, turned and shifted, so that nobody sees it come back. */
      void layer(float n, vec2 p, float size, float blend, out vec3 c, out vec3 r) {
        vec2 a = p / size, b = mat2(0.62, 0.785, -0.785, 0.62) * p / (size * 1.31) + 0.37;
        float ha = texture(relief, vec3(a, n)).b, hb = texture(relief, vec3(b, n)).b;
        float k = smoothstep(-0.18, 0.18, (hb - ha) * 0.6 + (blend - 0.5) * 1.5);
        c = mix(texture(layers, vec3(a, n)).rgb, texture(layers, vec3(b, n)).rgb, k);
        vec3 ra = texture(relief, vec3(a, n)).rgb - vec3(0.5, 0.5, 0.0), rb = texture(relief, vec3(b, n)).rgb - vec3(0.5, 0.5, 0.0);
        rb.xy = rb.xy * mat2(0.62, 0.785, -0.785, 0.62);
        r = mix(ra, rb, k);
      }
      void main() {
        vec2 p = vWorld.xz;
        float edge = max(abs(p.x - ${MAP.x.toFixed(1)}), abs(p.y - ${MAP.z.toFixed(1)})) / ${MAP.half.toFixed(1)};
        vec4 here = edge < 0.99 ? landAt(p) : vec4(vWorld.y, 9.0, 9.0, 0.45);
        float n1 = soft(p * 0.45), n2 = soft(p * 1.7 + 4.0), n3 = soft(p * 5.1);
        float blend = clamp(n1 * 0.6 + n2 * 0.4, 0.0, 1.0);
        vec3 c0, r0, c1, r1, c2, r2, c3, r3;
        layer(0.0, p, 2.1, blend, c0, r0); layer(1.0, p, 1.7, 1.0 - blend, c1, r1);
        float tone = soft(p * 0.13 + 9.0);
        c0 *= mix(vec3(0.8, 0.95, 0.6), vec3(1.25, 1.2, 0.85), n1 * 0.6 + tone * 0.4);
        c1 *= mix(vec3(0.62, 0.62, 0.6), vec3(0.95, 0.84, 0.68), n2);
        // Moss where it is lush, needles where it is dry; trodden earth on the path; stones by the water.
        float lush = here.a + 0.12 * smoothstep(8.0, 25.0, length(cameraPosition - vWorld)) + (n2 - 0.5) * 0.5 + (n3 - 0.5) * 0.3 - 0.25 * smoothstep(1.6, 0.5, here.g);
        float w0 = smoothstep(0.35, 0.62, lush + (r0.b - r1.b) * 0.55);
        vec3 c = mix(c1, c0, w0), r = mix(r1, r0, w0);
        float trod = smoothstep(0.72, 0.3, here.g + (n2 - 0.5) * 0.45 + (n3 - 0.5) * 0.22 + (r.b - 0.5) * 0.35);
        float yard = smoothstep(4.6, 2.2, length(p - vec2(0.2, -0.6)) + (n2 - 0.5) * 1.6) * 0.72;
        trod = max(trod, yard * smoothstep(0.1, 0.5, n3 + 0.4 - r.b * 0.3));
        if (trod > 0.0) { layer(2.0, p, 2.3, blend, c2, r2); c2 *= vec3(0.82, 0.74, 0.62); c = mix(c, c2, trod); r = mix(r, r2, trod); }
        float shore = smoothstep(0.75, 0.05, here.b + (n2 - 0.5) * 0.7 + (n3 - 0.5) * 0.3);
        if (shore > 0.0) { layer(3.0, p, 1.6, blend, c3, r3); c = mix(c, c3 * vec3(0.95, 0.93, 0.85), shore); r = mix(r, r3, shore); }
        float wet = smoothstep(0.35, -0.05, here.b + (n3 - 0.5) * 0.25);
        c *= mix(1.0, 0.42, wet);
        vec3 n = normalize(vN);
        n = normalize(n + vec3(-r.x, 0.0, -r.y) * mix(2.4, 1.5, max(trod, shore)));
        float dark = mix(0.38, 1.0, smoothstep(0.12, 0.62, r.b));
        float toSun = max(dot(n, sunWay), 0.0);
        float s = sunAt(vWorld, normalize(vN));
        vec3 v = normalize(cameraPosition - vWorld);
        colour.rgb = c * (sunLight * s * toSun * mix(1.0, dark, 0.45) + skyOn(vWorld, n) * dark + lampsOn(vWorld, n) * mix(1.0, dark, 0.5));
        // Moss glows a little against the light, and wet ground shines.
        colour.rgb += c * vec3(1.1, 1.2, 0.4) * sunLight * s * w0 * (1.0 - trod) * (1.0 - shore) * 0.35 * pow(max(dot(-v, sunWay), 0.0), 3.0);
        vec3 h = normalize(v + sunWay);
        float f = 0.03 + 0.5 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
        colour.rgb += mix(0.12, 1.0, wet) * f * (sunLight * s * toSun * 9.0 * pow(max(dot(n, h), 0.0), 60.0) + mix(rimLight, skyLight, 0.5) * openAt(p) * 0.6 * dark);
        // Light plays on the bed under the water.
        if (here.b < 0.0) {
          vec2 q = p * 3.2;
          float w = abs(soft(q + vec2(clock * 0.5, clock * 0.32)) - soft(q * 1.1 - vec2(clock * 0.4, -clock * 0.45) + 5.0));
          colour.rgb += c * sunLight * s * 1.8 * smoothstep(0.14, 0.0, w) * smoothstep(0.0, -0.5, here.b);
        }
        colour.a = 1.0;
      }`,
  });
  const far = 10;
  for (let a = -far; a < far; a++) for (let b = -far; b < far; b++) {
    const cx = (a + 0.5) * PATCH + MAP.x, cz = (b + 0.5) * PATCH + MAP.z;
    const away = hypot(cx - MAP.x, cz - MAP.z);
    if (away > far * PATCH) continue;
    const n = away < 34 ? 36 : away < 56 ? 18 : 7;
    const m = new Mould();
    const h = (x: number, z: number) => ground(x, z);
    const w = n + 3;
    for (let j = -1; j <= n + 1; j++) for (let i = -1; i <= n + 1; i++) {
      // The outermost row hangs down, and hides the seams between fine and coarse.
      const out = i < 0 || j < 0 || i > n || j > n;
      const x = cx + (clamp(i, 0, n) / n - 0.5) * PATCH, z = cz + (clamp(j, 0, n) / n - 0.5) * PATCH;
      const e = PATCH / n / 2;
      const y = h(x, z);
      m.point(V(x, y - (out ? 0.25 : 0), z), V(h(x - e, z) - h(x + e, z), 2 * e, h(x, z - e) - h(x, z + e)).normalize(), 0, 0);
      if (i >= 0 && j >= 0) {
        const at = (j + 1) * w + i + 1;
        m.quad(at - w - 1, at - 1, at, at - w);
      }
    }
    const mesh = new THREE.Mesh(m.geometry(), material);
    mesh.matrixAutoUpdate = false;
    group.add(mesh);
  }
  return group;
}
