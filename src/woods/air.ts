import * as THREE from 'three';
import { GLSL3 } from 'three';
import { BREEZE } from '../room/wind';
import { MIDDLE, OPEN, openness } from './land';
import { hourAt, wayTo } from './sky';

/*
 * The light under the trees, shared by everything in the woods. The sun throws two shadow
 * pictures: a fine one round the reader, and a coarse one over the whole wood, drawn anew only
 * when the sun has moved. Light from the sky is held back where the crowns close overhead.
 */
export const LAMPS = 4;

export function air(renderer: THREE.WebGLRenderer) {
  const open = new THREE.DataTexture(Uint8Array.from(openness, (v) => v * 255), OPEN.size, OPEN.size, THREE.RedFormat);
  open.minFilter = open.magFilter = THREE.LinearFilter;
  open.unpackAlignment = 1;
  open.needsUpdate = true;
  const beam = (size: number, half: number, far: number, layer: number) => {
    const light = new THREE.DirectionalLight('#fff', 1);
    const { shadow } = light;
    shadow.mapSize.setScalar(size);
    Object.assign(shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 1, far });
    shadow.camera.layers.set(layer);
    shadow.camera.updateProjectionMatrix();
    shadow.autoUpdate = false;
    light.castShadow = true;
    return light;
  };
  const small = renderer.capabilities.maxTextureSize < 4096;
  // What throws the fine shadows is on layer 1, what throws the coarse ones on layer 2.
  const near = beam(2048, 15, 90, 1);
  const wide = beam(small ? 1024 : 2048, 62, 190, 2);
  const now = {
    clock: { value: 0 },
    sunWay: { value: new THREE.Vector3(0, 1, 0) },
    sunLight: { value: new THREE.Vector3() },
    skyLight: { value: new THREE.Vector3() },
    rimLight: { value: new THREE.Vector3() },
    haze: { value: 1 },
    mist: { value: 1 },
    stars: { value: 0 },
    moon: { value: 0 },
    /** How strongly the wind blows. */
    wind: { value: 1 },
    nearShade: { value: null as THREE.Texture | null },
    nearAt: { value: near.shadow.matrix },
    wideShade: { value: null as THREE.Texture | null },
    wideAt: { value: wide.shadow.matrix },
    openSky: { value: open },
    /** Lamps that burn by night: where, and how brightly. */
    lampAt: { value: Array.from({ length: LAMPS }, () => new THREE.Vector4(0, -99, 0, 1)) },
    lampLight: { value: Array.from({ length: LAMPS }, () => new THREE.Vector3()) },
  };
  const centre = new THREE.Vector3(0, 0, -3);
  let hour = hourAt(12);
  const aim = (light: THREE.DirectionalLight, to: THREE.Vector3, back: number, half: number) => {
    // Move only by whole dots of the picture, or its edges would swim.
    const way = now.sunWay.value;
    const across = new THREE.Vector3(0, 1, 0).cross(way).normalize();
    const up = way.clone().cross(across);
    const dot = (2 * half) / light.shadow.mapSize.x;
    const snap = (v: number) => Math.round(v / dot) * dot;
    const at = across.clone().multiplyScalar(snap(to.dot(across))).addScaledVector(up, snap(to.dot(up))).addScaledVector(way, to.dot(way));
    light.target.position.copy(at);
    light.position.copy(at).addScaledVector(way, back);
    light.updateMatrixWorld();
    light.target.updateMatrixWorld();
    light.shadow.needsUpdate = true;
  };
  return {
    now, near, wide,
    get hour() { return hour; },
    /** Shadows are drawn along with the first picture; from then on they are there to be asked. */
    bind(): void {
      now.nearShade.value = near.shadow.map?.depthTexture ?? null;
      now.wideShade.value = wide.shadow.map?.depthTexture ?? null;
    },
    set(at: number): void {
      hour = hourAt(at);
      now.sunWay.value.copy(wayTo({ aside: hour.aside, high: Math.max(hour.high, 5) }));
      now.sunLight.value.set(...hour.sun);
      now.skyLight.value.set(...hour.sky);
      now.rimLight.value.set(...hour.rim);
      now.haze.value = hour.haze;
      now.mist.value = hour.mist;
      now.stars.value = hour.stars;
      now.moon.value = at > 18.4 || at < 6 ? 1 : 0;
      aim(near, centre, 45, 15);
      aim(wide, new THREE.Vector3(MIDDLE.x, 4, MIDDLE.z - 4), 95, 62);
    },
    /** Keep the fine shadows round the reader. True if they have to be drawn again. */
    follow(neck: THREE.Vector3, ahead: THREE.Vector3): boolean {
      const to = new THREE.Vector3(neck.x, neck.y - 1, neck.z).addScaledVector(ahead, 6.5);
      if (to.distanceTo(centre) < 2.2) return false;
      centre.copy(to);
      aim(near, centre, 45, 15);
      return true;
    },
  };
}
export type Air = ReturnType<typeof air>;

// A front enters through the clearing. The trees, undergrowth and patches
// of sun all sample the same wind, at different heights and with different lags.
export const WOOD_WIND = /* glsl */`${BREEZE}
const vec2 downwind = vec2(-0.8, 0.6);
vec2 bendInWind(vec2 root, float t) {
  float gust = gustAt(root, downwind, t);
  float beat = t * 1.04 + dot(root, vec2(0.13, 0.17));
  return gust * (downwind * (0.65 + 0.50 * sin(beat)) + vec2(0.6, 0.8) * 0.35 * sin(beat * 1.37));
}
`;

/** The names of `now`, for a shader. */
export const AIR = /* glsl */`
#ifndef HERE
#define HERE gl_FragCoord.xy
#endif
uniform float clock, haze, mist, wind;
${WOOD_WIND}
uniform vec3 sunWay, sunLight, skyLight, rimLight;
uniform highp sampler2DShadow nearShade, wideShade;
uniform mat4 nearAt, wideAt;
uniform sampler2D openSky;
uniform vec4 lampAt[${LAMPS}];
uniform vec3 lampLight[${LAMPS}];
float dither(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
float openAt(vec2 p) { return textureLod(openSky, (p - vec2(0.0, ${MIDDLE.z.toFixed(1)})) / ${(OPEN.half * 2).toFixed(1)} + 0.5, 0.0).r; }
/** Open sky at a height: under the crowns, among them, above them. */
float openTo(vec3 p) { return mix(openAt(p.xz), 1.0, smoothstep(1.5, 21.0, p.y)); }
vec4 inMap(mat4 m, vec3 p) { vec4 q = m * vec4(p, 1.0); return q / q.w; }
float inside(vec2 q, float edge) { vec2 d = min(q, 1.0 - q); return smoothstep(0.0, edge, min(d.x, d.y)); }
/** How much of the sun arrives at p, on a surface facing n. */
float sunAt(vec3 p, vec3 n) {
  float lean = 1.0 - clamp(dot(n, sunWay), 0.0, 1.0);
  float turn = dither(HERE) * 6.2831853;
  vec2 a = vec2(cos(turn), sin(turn)), b = vec2(-a.y, a.x);
  // The leaves up there are never quite still.
  // Project a small share of the canopy bend into the cached shadow map.
  vec2 sway = bendInWind(p.xz + sunWay.xz * 8.0, clock - 0.3);
  vec2 stir = (nearAt * vec4(sway.x, 0.0, sway.y, 0.0)).xy * (-0.022 * wind);
  vec3 q = inMap(nearAt, p + n * (0.012 + 0.03 * lean)).xyz;
  float k = inside(q.xy, 0.06) * step(q.z, 1.0);
  float s = 0.0;
  if (k > 0.0) {
    q.z -= 0.00035; q.xy += stir;
    #ifdef STILL
    // On smooth things grain would show: nine dots, always the same.
    const float r = 0.00062;
    s = 0.25 * texture(nearShade, q);
    s += 0.125 * (texture(nearShade, q + vec3(r, 0.0, 0.0)) + texture(nearShade, q - vec3(r, 0.0, 0.0)) + texture(nearShade, q + vec3(0.0, r, 0.0)) + texture(nearShade, q - vec3(0.0, r, 0.0)));
    s += 0.0625 * (texture(nearShade, q + vec3(r, r, 0.0)) + texture(nearShade, q - vec3(r, r, 0.0)) + texture(nearShade, q + vec3(r, -r, 0.0)) + texture(nearShade, q + vec3(-r, r, 0.0)));
    #else
    float r = 0.0011;
    s = 0.2 * (texture(nearShade, q) + texture(nearShade, q + vec3(a * r, 0)) + texture(nearShade, q - vec3(a * r, 0)) + texture(nearShade, q + vec3(b * r * 0.6, 0)) + texture(nearShade, q - vec3(b * r * 0.6, 0)));
    #endif
  }
  if (k < 1.0) {
    vec3 w = inMap(wideAt, p + n * 0.1).xyz;
    w.z -= 0.0012;
    float far = 1.0;
    if (inside(w.xy, 0.01) > 0.0) far = 0.25 * (texture(wideShade, w + vec3(a * 0.0011, 0)) + texture(wideShade, w - vec3(a * 0.0011, 0)) + texture(wideShade, w + vec3(b * 0.0006, 0)) + texture(wideShade, w - vec3(b * 0.0006, 0)));
    else far = 0.45;
    s = mix(far, s, k);
  }
  return s;
}
/** Light from all round, on a surface facing n. */
vec3 skyOn(vec3 p, vec3 n) {
  float open = openTo(p);
  float up = n.y * 0.5 + 0.5;
  vec3 above = mix(rimLight * 0.42, skyLight, 0.45 + 0.55 * up) * (0.12 + 0.88 * open);
  // Thrown back by the ground, and green by the leaves.
  vec3 below = (sunLight * 0.05 * open + skyLight * 0.22) * vec3(1.0, 0.93, 0.62);
  vec3 leaves = (sunLight * 0.022 + skyLight * 0.1) * vec3(0.85, 1.0, 0.5) * (1.0 - open);
  // In deep shade, the clearing throws light sideways under the crowns.
  // Paper has its own exposure, matched to the overhead light.
  #ifndef READING
    float facing = max(0.0, dot(n, vec3(0.48, 0.32, -0.82)));
    vec3 bounce = skyLight * 0.36 + sunLight * sunWay.y * vec3(0.068, 0.056, 0.039);
    leaves += bounce * (1.0 - open) * (0.43 + 0.57 * facing);
  #endif
  return above * mix(0.25, 1.0, up) + below * (1.0 - up) + leaves;
}
/** Lamplight arriving at p, on a surface facing n that lets a little round its edges. */
vec3 lampsOn(vec3 p, vec3 n) {
  vec3 sum = vec3(0.0);
  for (int i = 0; i < ${LAMPS}; i++) {
    vec3 to = lampAt[i].xyz - p;
    float d2 = dot(to, to);
    if (d2 > 170.0) continue;
    sum += lampLight[i] * max(0.0, (dot(n, to) / sqrt(d2) + 0.25) / 1.25) / (d2 + lampAt[i].w) * (1.0 - d2 / 170.0);
  }
  return sum;
}
`;

/** Standard materials under this light. `also` may change the shader further; give each change a name of its own. */
export function matter(now: Air['now'], params: THREE.MeshPhysicalMaterialParameters & { name?: string }, also?: (shader: THREE.WebGLProgramParametersWithUniforms) => void, physical = false): THREE.MeshStandardMaterial {
  return lit(now, physical ? new THREE.MeshPhysicalMaterial(params) : new THREE.MeshStandardMaterial(params as THREE.MeshStandardMaterialParameters), also);
}
export function lit<T extends THREE.Material>(now: Air['now'], material: T, also?: (shader: THREE.WebGLProgramParametersWithUniforms) => void): T {
  material.defines = { ...material.defines, STILL: '' };
  material.customProgramCacheKey = () => `woods ${also ? material.name || material.uuid : ''}`;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, now);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorld;')
      .replace('#include <shadowmap_pars_vertex>', '').replace('#include <shadowmap_vertex>', '')
      .replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 w = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          w = instanceMatrix * w;
        #endif
        vWorld = (modelMatrix * w).xyz; }`);
    let begin = THREE.ShaderChunk.lights_fragment_begin;
    // The sun is worked out here, in place of the lights three.js knows about.
    const cut = begin.indexOf('#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )');
    const rest = begin.indexOf('#if defined( RE_IndirectDiffuse )');
    begin = `${begin.slice(0, cut)}
      vec3 worldN = normalize(geometryNormal * mat3(viewMatrix));
      float hollow = 1.0; // how much of the open is seen from here
      /* hollow */
      {
        float toSun = dot(worldN, sunWay);
        directLight.direction = normalize(mat3(viewMatrix) * sunWay);
        directLight.color = toSun > 0.0 ? sunLight * PI * sunAt(vWorld, worldN) * mix(1.0, hollow, 0.35) : vec3(0.0);
        directLight.visible = true;
        RE_Direct(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
        for (int i = 0; i < ${LAMPS}; i++) {
          vec3 to = lampAt[i].xyz - vWorld;
          float d2 = dot(to, to);
          if (d2 > 170.0) continue;
          directLight.direction = normalize(mat3(viewMatrix) * to);
          directLight.color = lampLight[i] * PI / (d2 + lampAt[i].w) * (1.0 - d2 / 170.0) * mix(1.0, hollow, 0.6);
          RE_Direct(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
        }
      }
      ${begin.slice(rest)}`;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWorld;\n${AIR}`)
      .replace('#include <shadowmap_pars_fragment>', '')
      .replace('#include <lights_fragment_begin>', begin)
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
        irradiance = skyOn(vWorld, worldN) * PI * hollow;
        #ifdef USE_ENVMAP
          radiance *= (0.25 + 0.75 * openTo(vWorld)) * hollow;
        #endif`);
    also?.(shader);
  };
  return material;
}

/** Programs of one's own under this light. */
export function plain(now: Air['now'], options: THREE.ShaderMaterialParameters): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({ glslVersion: GLSL3, ...options, uniforms: { ...now, ...options.uniforms } });
}
