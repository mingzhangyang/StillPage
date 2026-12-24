import * as THREE from 'three';
import { GLSL3 } from 'three';
import type { Heavens } from './sky';
import { SKY } from './sky';

/*
 * What stands against the sky, and the sky itself. The mountains are those one would really see
 * from the western rim of the Sichuan basin: Gongga Shan and its neighbours, 7556 m high, over
 * the ranges in between. scripts/summit/range.py has worked out from a survey of the whole earth
 * which way every slope faces, how far off it is, whether snow lies on it, and at which times of
 * the day the sun comes and goes there; what light that gives is worked out here.
 */
export interface Range { slopes: THREE.Texture; hours: THREE.Texture; far: THREE.Texture }

/** The pictures hold two strips: 64 degrees to either side in the upper two thirds, and all the rest below. */
const STRIPS = /* glsl */`
uniform sampler2D slopes, hours, distances;
vec2 onStrip(float aside, float high) {
  if (abs(aside) <= 64.0) return vec2((aside + 64.0) / 128.0, 1.0 - clamp((13.0 - high) / 20.0, 0.0008, 0.9992) * 0.6666667);
  return vec2((aside < 0.0 ? aside + 296.0 : aside - 64.0) / 232.0, 0.3333333 * (1.0 - clamp((11.12 - high) / 18.12, 0.0016, 0.9984)));
}`;

/** Land far below at the height `h`, `r` metres off: the deeper the bluer with haze, and in the distance only haze. Needs `level`, `lightWay`, `sunLight` and `skyLight`. */
export const LOWLAND = /* glsl */`
vec3 lowland(vec3 l, float h, float r) {
  l = mix(l, (sunLight * max(lightWay.y, 0.06) * 0.42 + skyLight * 0.75) * vec3(0.125, 0.178, 0.24), 0.05 + 0.26 * smoothstep(level + 60.0, -440.0, h));
  return mix(l, (sunLight * max(lightWay.y, 0.12) * 0.72 + skyLight * 0.9) * 0.26, 0.97 * smoothstep(1400.0, 6200.0, r) * smoothstep(-10.0, -190.0, h));
}`;

export function yonder(sky: Heavens, range: Range, wool: THREE.Texture): THREE.Mesh {
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), new THREE.ShaderMaterial({
    glslVersion: GLSL3, side: THREE.BackSide, depthWrite: false, depthFunc: THREE.LessEqualDepth,
    uniforms: { ...sky.now, slopes: { value: range.slopes }, hours: { value: range.hours }, distances: { value: range.far }, wool: { value: wool }, reach: { value: 1500 } },
    vertexShader: 'out vec3 way; void main() { way = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: /* glsl */`
      in vec3 way; out vec4 colour;
      uniform float night, passed, clock, reach, level; uniform vec3 sunWay, moonWay, lightWay, sunLight, highLight, skyLight; uniform sampler2D wool;
      ${SKY}${STRIPS}${LOWLAND}
      vec3 roll(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
      float soft(vec3 p) { vec3 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(roll(i).x, roll(i + vec3(1,0,0)).x, f.x), mix(roll(i + vec3(0,1,0)).x, roll(i + vec3(1,1,0)).x, f.x), f.y),
          mix(mix(roll(i + vec3(0,0,1)).x, roll(i + vec3(1,0,1)).x, f.x), mix(roll(i + vec3(0,1,1)).x, roll(i + vec3(1,1,1)).x, f.x), f.y), f.z); }
      vec3 stars(vec3 v, float dot0) {
        vec3 sum = vec3(0.0);
        /* The Milky Way stands on end over the peaks. */
        vec3 pole = normalize(vec3(0.86, 0.3, 0.42)), core = normalize(vec3(-0.12, 0.42, -0.9));
        float across = dot(v, pole), along = max(dot(v, normalize(core - pole * dot(core, pole))), 0.0);
        float cloudy = soft(v * 5.0) * 0.42 + soft(v * 13.0) * 0.27 + soft(v * 31.0) * 0.19 + soft(v * 80.0) * 0.12;
        float lane = smoothstep(0.44, 0.58, soft(v * 7.0 + 9.0) * 0.55 + soft(v * 16.0 + 5.0) * 0.3 + soft(v * 37.0) * 0.15) * exp(-pow((across + 0.015) / 0.055, 2.0));
        float band = exp(-across * across / (0.008 + 0.014 * along * along));
        float milk = band * (0.2 + 0.8 * along * along) * smoothstep(0.3, 0.74, cloudy) * (1.0 - 0.88 * lane);
        sum += mix(vec3(0.55, 0.66, 0.95), vec3(1.0, 0.8, 0.62), along * along * 0.75) * milk * 0.13;
        for (int k = 0; k < 3; k++) {
          float fine = k == 0 ? 62.0 : k == 1 ? 118.0 : 210.0;
          vec3 q = v * fine, i = floor(q), r = roll(i + float(k) * 71.0);
          if (r.x < (k == 0 ? 0.05 : k == 1 ? 0.075 : 0.07 + 0.3 * milk)) {
            vec3 c = normalize(i + 0.5 + 0.55 * (roll(i + 11.0) - 0.5)), s = roll(i + 23.0);
            // Never smaller than a dot of the screen, but then fainter.
            float wide = max(k == 0 ? 0.00075 : 0.0005, dot0 * 0.62), off = length(cross(c, v)) / wide, bright = pow(s.x, 6.0);
            float beat = 0.8 + 0.2 * sin(clock * (2.0 + 4.0 * s.y) + r.x * 900.0);
            sum += mix(vec3(1.0, 0.78, 0.56), vec3(0.68, 0.82, 1.0), s.z) * exp(-off * off) * (0.05 + bright) * beat * (k == 0 ? 1.5 : k == 1 ? 0.6 : 0.3) * pow(0.0006 / wide, 1.2);
          }
        }
        return sum;
      }
      void main() {
        vec3 v = normalize(way), low = vec3(v.x, max(v.y, 0.0), v.z);
        float dot0 = length(fwidth(v)) * 0.7071;
        float high = asin(clamp(v.y, -1.0, 1.0)) * 57.29578, aside = atan(v.x, -v.z) * 57.29578;
        vec2 at = onStrip(aside, high);
        float blur = max(log2(dot0 * 57.29578 / 0.03125), 0.0);
        vec4 there = high < 13.0 && high > -6.95 ? textureLod(distances, at, blur * 0.5) : vec4(0.0);
        float off = 1800.0 * pow(61000.0 / 1800.0, there.r);
        // What lies well under the clouds is not there at all.
        float land = smoothstep(0.25, 0.75, there.a) * step(level - 235.0, off * v.y) * smoothstep(-6.95, -6.2, high);
        vec3 l = vec3(0.0);
        if (land < 1.0) {
          l = skyTowards(low);
          if (night > 0.0) l += stars(v, dot0) * night * smoothstep(-0.01, 0.2, v.y) * 0.1;
          /* A few high thin clouds, drawn out by the wind. */
          if (v.y > 0.01) {
            vec2 p = v.xz / (v.y + 0.12) * 0.115 + vec2(clock * 0.00001, 0.0); p = mat2(0.8, 0.6, -0.6, 0.8) * p;
            float veil = textureLod(wool, p * vec2(0.55, 1.6), 1.0).g * 0.55 + textureLod(wool, p * vec2(1.9, 7.0) + textureLod(wool, p, 2.0).a * 0.22, 0.0).a * 0.45;
            veil = smoothstep(0.5, 0.78, veil) * smoothstep(0.36, 0.62, textureLod(wool, p * 0.35 + 0.37, 1.0).g) * smoothstep(0.02, 0.2, v.y);
            float ahead = max(dot(v, lightWay), 0.0);
            l = mix(l, l * 0.55 + highLight * (0.1 + 0.16 * pow(ahead, 6.0) + 0.5 * pow(ahead, 60.0)) + skyLight * 0.11, veil * 0.62);
          }
          float sun = acos(clamp(dot(v, sunWay), -1.0, 1.0));
          if (sunWay.y > -0.08) l += highLight * (24.0 * smoothstep(0.0072, 0.0056, sun) + 1.1 * exp(-sun * 62.0) + 0.1 * exp(-sun * 12.0)) * smoothstep(-0.08, 0.0, sunWay.y);
          if (night > 0.0 && moonWay.y > -0.05) {
            float moon = acos(clamp(dot(v, moonWay), -1.0, 1.0));
            l += sunLight * (0.5 * exp(-moon * 34.0) + 0.05 * exp(-moon * 7.0)) * night;
            if (moon < 0.02) {
              vec3 right = normalize(cross(moonWay, vec3(0.0, 1.0, 0.0)));
              vec2 on = vec2(dot(v, right), dot(v, cross(right, moonWay))) / 0.0095;
              float seas = soft(vec3(on * 2.1 + 4.0, 1.0)) * 0.6 + soft(vec3(on * 5.0, 2.0)) * 0.4;
              l = mix(l, sunLight * mix(4.6, 2.2, smoothstep(0.42, 0.72, seas)), smoothstep(1.0, 0.92, length(on)) * night);
            }
          }
        }
        float far = 90000.0;
        if (land > 0.0) {
          vec3 s = textureLod(slopes, at, blur).rgb, h = vec3(1.0, textureLod(hours, at, max(blur - 1.0, 0.0)).g, 0.0);
          // On the edge of a ridge its own hours count, not something between those and the ones of what is behind.
          vec2 dots = vec2(textureSize(hours, 0)); ivec2 first = ivec2(floor(at * dots - 0.5));
          for (int i = 0; i < 4; i++) { vec2 one = texelFetch(hours, clamp(first + ivec2(i & 1, i >> 1), ivec2(0), ivec2(dots) - 1), 0).rb; h.r = min(h.r, one.x); h.b = max(h.b, one.y); }
          vec2 n2 = s.rg * 2.0 - 1.0; float n3 = sqrt(max(1.0 - dot(n2, n2), 0.0)), a = radians(aside);
          vec3 n = normalize(vec3(cos(a), 0.0, sin(a)) * n2.x + vec3(0.0, n2.y, 0.0) + vec3(-sin(a), 0.0, cos(a)) * n3);
          // Metres above the sea, as they are in truth: here everything stands a little higher than that.
          float up = 3440.0 + (off * v.y + off * off / 14.87e6) / 1.2;
          float patchy = soft(vec3(aside * 4.0, up * 0.011, off * 0.001)) - 0.5;
          vec3 wood = mix(vec3(0.026, 0.042, 0.021), vec3(0.05, 0.06, 0.027), clamp(patchy + 0.5, 0.0, 1.0)), meadow = vec3(0.13, 0.115, 0.066), rock = mix(vec3(0.16, 0.145, 0.13), vec3(0.24, 0.22, 0.2), clamp(patchy + 0.5, 0.0, 1.0));
          float line = up + patchy * 420.0, steep = 1.0 - smoothstep(0.45, 0.8, n.y);
          vec3 ground = mix(wood, meadow, smoothstep(3650.0, 4050.0, line)); ground = mix(ground, rock, max(smoothstep(4250.0, 4800.0, line), steep * smoothstep(3300.0, 4200.0, line)));
          ground = mix(ground, vec3(0.86, 0.88, 0.92), s.b);
          float lit = smoothstep(h.r - 0.012, h.r + 0.016, passed) * (1.0 - smoothstep(h.b - 0.016, h.b + 0.012, passed));
          vec3 light = mix(sunLight, highLight, smoothstep(3300.0, 5200.0, up));
          float falls = max(dot(n, lightWay), 0.0); falls = mix(falls, falls * 0.75 + 0.25 * sqrt(falls), s.b);
          vec3 l1 = light * lit * falls + skyLight * h.g * (0.55 + 0.45 * n.y) * mix(vec3(1.0), vec3(0.94, 0.99, 1.06), s.b);
          // Clouds and snow throw light back up.
          l1 += (sunLight * max(lightWay.y, 0.05) + skyLight) * 0.3 * (0.5 - 0.5 * n.y);
          l1 *= ground * 0.3183099;
          // The clouds do not end with a hard edge: some haze stands over them, and reaches into the valleys.
          float over = max(off * v.y + off * off / 14.87e6 - level - 30.0, 0.0) + patchy * 60.0;
          l1 = mix(l1, (sunLight * max(lightWay.y, 0.12) * mix(0.72, 1.0, lit) + skyLight * 0.9) * 0.26, 0.72 * exp(-over / 130.0) * (1.0 - exp(-off / 9000.0)));
          // Where the picture of them ends below, they look like the valleys that take over from there.
          l1 = mix(l1, lowland(vec3(0.035, 0.047, 0.028) * (sunLight * max(lightWay.y, 0.0) * 0.85 + skyLight * 0.8) * 0.3183, off * v.y, off), max(smoothstep(level - 70.0, level - 215.0, off * v.y), smoothstep(-5.4, -6.4, high)));
          vec3 m = intoAir(l1, v, off);
          l = mix(l, m, land); far = mix(far, off, step(0.5, land));
        }
        colour = vec4(l, far / reach);
      }`,
  }));
  dome.frustumCulled = false;
  dome.renderOrder = 5;
  return dome;
}
