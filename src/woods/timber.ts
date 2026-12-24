import * as THREE from 'three';
import { AIR, type Air, plain } from './air';
import { ROUGH } from './stones';

export * from '../room/joiner';

/** One material for everything wooden. */
export function woodwork(air: Air, planks: THREE.Texture, streaks: THREE.Texture): THREE.ShaderMaterial {
  return plain(air.now, {
    defines: { STILL: '' }, uniforms: { planks: { value: planks }, streaks: { value: streaks } },
    vertexShader: `in vec3 tint; in vec4 look; in float shade; out vec3 vWorld, vN, vTint; out vec2 vUv; out float vShade; flat out vec4 vLook;
      void main() { vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; vN = mat3(modelMatrix) * normal; vUv = uv; vTint = tint; vLook = look; vShade = shade; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`
      in vec3 vWorld, vN, vTint; in vec2 vUv; in float vShade; flat in vec4 vLook; layout(location = 0) out vec4 colour;
      uniform sampler2D planks, streaks;
      ${AIR}${ROUGH}
      void main() {
        vec3 n = normalize(gl_FrontFacing ? vN : -vN), c = vTint * vTint * vec3(0.95, 1.0, 1.08);
        float high, seed = vLook.x;
        float spots = soft(vWorld * 3.1) * 0.6 + soft(vWorld * 13.0) * 0.4;
        if (vLook.w > 0.5) {
          vec2 q = vUv - 0.5; float far = length(q) * 2.0, turn = atan(q.y, q.x);
          float ring = 0.5 + 0.5 * sin((far + 0.05 * soft(vec3(turn * 1.5, far * 3.0, seed * 9.0))) * 70.0);
          float crack = smoothstep(0.72, 0.95, soft(vec3(turn * 7.0, far * 1.2, seed * 31.0))) * smoothstep(0.1, 0.5, far);
          c *= mix(0.8, 1.12, ring) * (1.0 - 0.6 * crack) * 1.05;
          high = 1.0 - crack;
        } else {
          vec2 q = vec2(vUv.x * 0.8 + seed * 17.0, vUv.y * 1.6 + seed * 5.3);
          vec3 w = texture(planks, q).rgb;
          float fine = dot(texture(streaks, q * vec2(0.45, 1.4)).rgb, vec3(2.2));
          float grain1 = dot(w, vec3(0.9));
          c *= clamp(0.35 + 0.75 * grain1, 0.0, 1.4) * mix(0.75, 1.2, fine);
          // Dry cracks along the grain.
          float line = soft(vec3(q.x * 2.2, q.y * 60.0, seed * 7.0));
          float crack = smoothstep(0.86, 0.97, line) * smoothstep(0.4, 0.7, soft(vec3(q * vec2(3.0, 9.0), 3.0)));
          c *= 1.0 - 0.7 * crack * (0.3 + vLook.y);
          high = fine;
          n = normalize(n + (soft(vec3(q.x * 3.0, q.y * 75.0, 1.0)) - 0.5) * 0.25 * cross(n, normalize(dFdx(vWorld) * dFdy(vUv.y) - dFdy(vWorld) * dFdx(vUv.y) + 1e-6)));
        }
        // Rain and sun turn it grey, most where they reach it.
        float grey = vLook.y * smoothstep(0.1, 0.8, spots * 0.7 + 0.35 * (n.y * 0.5 + 0.5) + 0.2);
        c = mix(c, vec3(dot(c, vec3(0.38, 0.4, 0.22))) * vec3(1.06, 1.0, 0.92) * 1.15, grey);
        float moss = vLook.z * smoothstep(0.42, 0.66, spots * 0.75 + n.y * 0.25 + (1.0 - high) * 0.12);
        c = mix(c, MOSS * (0.6 + 0.9 * spots), moss);
        colour = vec4(rough(c, vWorld, n, vShade * mix(0.7, 1.0, clamp(high, 0.0, 1.0)), 0.06, moss), 1.0);
      }`,
  });
}
