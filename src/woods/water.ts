import * as THREE from 'three';
import { AIR, type Air, plain } from './air';
import { ON_MAP } from './ground';
import { breadth, brook, clamp, hypot, rocks } from './land';
import { Mould, V } from './shapes';
import { HEAVEN } from './sky';

/* The brook: water that takes on the sky between the crowns, and breaks white over the stones. */

export function water(air: Air, land: THREE.Texture): THREE.Mesh {
  const m = new Mould({ flow: 4 });
  const wet = rocks.filter((s) => brook.near(s.x, s.z).far < 2.2);
  const across = 10;
  let rows = 0;
  for (let along = 1; along < brook.length - 1; along += 0.32) {
    const p = brook.at(along), next = brook.at(along + 0.5), last = brook.at(Math.max(0, along - 0.5));
    const slope = clamp((last.level - next.level - 0.03) * 2.6);
    const w = breadth(along) * 1.35 + 0.25;
    for (let k = 0; k <= across; k++) {
      const t = (k / across) * 2 - 1;
      // The smoothed way, so that rows do not cross in bends.
      const dx = next.x - last.x, dz = next.z - last.z, l = hypot(dx, dz);
      const x = p.x - (dz / l) * t * w, z = p.z + (dx / l) * t * w;
      let stir = 0;
      for (const s of wet) {
        const d = hypot(s.x - x, s.z - z) - s.size;
        if (d < 0.5) stir = Math.max(stir, (1 - Math.max(0, d) / 0.5) * (0.35 + slope));
      }
      m.point(V(x, p.level, z), V(0, 1, 0), t * w, along, { flow: [dx / l, dz / l, slope, stir] });
      if (rows && k) { const c = m.count - 1; m.quad(c - across - 2, c - 1, c, c - across - 1); }
    }
    rows++;
  }
  const mesh = new THREE.Mesh(m.geometry(), plain(air.now, {
    uniforms: { land: { value: land } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: 'in vec4 flow; out vec3 vWorld; out vec2 vUv; out vec4 vFlow; void main() { vWorld = position; vUv = uv; vFlow = flow; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`
      in vec3 vWorld; in vec2 vUv; in vec4 vFlow; layout(location = 0) out vec4 colour;
      uniform float stars, moon;
      ${AIR}${ON_MAP}${HEAVEN}
      float waves(vec2 p) { return soft2(p) * 0.6 + soft2(p * 2.3 + 11.0) * 0.4; }
      void main() {
        float speed = 0.45 + 1.6 * vFlow.z;
        // Carried along in two layers that take turns, so that nothing is ever stretched.
        float t = clock * 0.45, a = fract(t), b = fract(t + 0.5), k = abs(a * 2.0 - 1.0);
        vec2 run = vec2(0.0, speed / 0.45);
        float busy = 0.35 + 1.1 * vFlow.z + 0.8 * vFlow.w;
        vec2 e = vec2(0.02, 0.0);
        vec2 q0 = (vUv - run * a) * vec2(5.5, 3.6) + floor(t) * 3.7, q1 = (vUv - run * b) * vec2(5.5, 3.6) + floor(t + 0.5) * 5.1 + 20.0;
        float h0 = waves(q0), h1 = waves(q1);
        vec2 g = mix(vec2(waves(q0 + e.xy * 4.0) - h0, waves(q0 + e.yx * 4.0) - h0), vec2(waves(q1 + e.xy * 4.0) - h1, waves(q1 + e.yx * 4.0) - h1), k) / 0.08;
        vec2 side = vec2(-vFlow.y, vFlow.x);
        vec2 slope = (side * g.x + vFlow.xy * g.y) * 0.13 * busy;
        vec3 v = normalize(cameraPosition - vWorld);
        float away = length(cameraPosition - vWorld);
        vec3 n = normalize(vec3(-slope.x, 1.0, -slope.y) + vec3(vFlow.x, 0.0, vFlow.y) * vFlow.z * 0.35);
        float deep = vWorld.y - landAt(vWorld.xz).r;
        if (deep < -0.02) discard;
        float shore = smoothstep(-0.015, 0.05, deep);
        vec3 r = reflect(-v, n); r.y = abs(r.y);
        // Trees stand round the brook, and dark in it.
        float crowns = smoothstep(0.32, 0.78, r.y + 0.22 * (soft2(r.xz * 7.0 + vWorld.xz * 0.3) - 0.5) + 0.25 * (openAt(vWorld.xz) - 0.5));
        float open = openAt(vWorld.xz);
        vec3 wood = (skyLight * vec3(0.16, 0.24, 0.1) + rimLight * vec3(0.05, 0.075, 0.03) + sunLight * vec3(0.02, 0.03, 0.006)) * (0.5 + open);
        float stems = soft2(vec2(atan(r.x, r.z) * 24.0, r.y * 4.0 + 9.0));
        wood *= 0.12 + 0.62 * stems * stems;
        vec3 seen = mix(wood, heaven(r, 1.0) * (0.35 + 0.65 * open), crowns);
        float s = sunAt(vWorld, vec3(0.0, 1.0, 0.0));
        seen += sunLight * s * 14.0 * pow(max(dot(r, sunWay), 0.0), mix(500.0, 120.0, clamp(away / 25.0 + vFlow.z, 0.0, 1.0)));
        for (int i = 0; i < ${2}; i++) { vec3 to = lampAt[i].xyz - vWorld; float d = length(to); seen += lampLight[i] * 2.0 * pow(max(dot(r, to / d), 0.0), 220.0) / (1.0 + d); }
        float f = 0.02 + 0.98 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
        // Brown from the moor, and the deeper the darker.
        float veil = 1.0 - exp(-max(deep, 0.0) * 4.2 / max(v.y, 0.25));
        vec3 body = vec3(0.02, 0.019, 0.009) * (sunLight * s * max(sunWay.y, 0.0) * 0.8 + skyOn(vWorld, vec3(0, 1, 0)));
        float froth = mix(waves(q0 * vec2(1.6, 0.8)), waves(q1 * vec2(1.6, 0.8)), k);
        float foam = smoothstep(0.62, 0.85, froth * 0.75 + vFlow.z * 0.62 + vFlow.w * 0.42 - 0.12) + 0.5 * smoothstep(0.6, 1.0, vFlow.w) * smoothstep(0.35, 0.6, froth);
        foam = clamp(foam, 0.0, 1.0) * smoothstep(0.0, 0.06, deep);
        // Where it falls it comes down in strands, with dark water between them.
        float strand = waves(vec2(vUv.x * 13.0 + 0.6 * h0, (vUv.y - clock * 1.5) * 1.7)) * 0.65 + waves(vec2(vUv.x * 31.0, (vUv.y - clock * 1.9) * 3.1 + 5.0)) * 0.35;
        foam *= mix(1.0, smoothstep(0.24, 0.62, strand), clamp(vFlow.z * 1.6 + vFlow.w * 0.5, 0.0, 1.0));
        vec3 white = vec3(0.44, 0.48, 0.49) * (0.45 + 0.8 * strand) * (sunLight * s * (0.35 + 0.5 * max(sunWay.y, 0.0)) + skyOn(vWorld, vec3(0, 1, 0)) + lampsOn(vWorld, vec3(0, 1, 0)));
        float cover = clamp(f + veil * (1.0 - f), 0.0, 1.0);
        vec3 c = seen * f + body * veil * (1.0 - f);
        c = mix(c, white, foam * 0.85); cover = mix(cover, 1.0, foam * 0.85);
        colour = vec4(c, cover) * shore;
      }`,
  }));
  mesh.renderOrder = 6; // over the sky, whose colour shines through nowhere
  mesh.frustumCulled = false;
  return mesh;
}
