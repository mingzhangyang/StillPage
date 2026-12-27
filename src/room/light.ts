import * as THREE from 'three';
import { type Sky, sunAt } from './sky';
import { file } from '../files';

/*
 * Light for the hall. Lamps close by are drawn exactly, with the shadow of each shelf
 * worked out per pixel. Everything slower to compute (light through the windows, light
 * bouncing off wood and carpet, far lamps, shadows on the floor) was traced ahead of time
 * by scripts/light/bake.cpp, which describes the same hall: change both together.
 * The lamps and the sky were traced apart, and are added up in the colours of the hour.
 * Sunlight, which wanders, is worked out per pixel: through which window did it come?
 */
/** Metres. The origin is the middle of the open book, on the desk top; +z points at the reader. */
export const HALL = { FLOOR: -0.76, HEIGHT: 4, WALL: 4.45, FRONT: 2.4, NAVE: 1.45, REACH: 2.7, CELL: 2.6, FIRST: -3.1, STACKS: 5, BACK: -16.1 };
const { FLOOR, HEIGHT, WALL, FRONT, NAVE, REACH, CELL, FIRST, STACKS, BACK } = HALL;
export const NAVE_LAMP_Y = FLOOR + 2.85;
export const ALCOVE_LAMP_Y = FLOOR + 2.55;
const VOLUME = { x: 26, y: 20, z: 142 };
/** The strongest light of a white sky on the sheets and in the air, as in scripts/light/pack.py. */
const SKY = 0.6;
const SKY_AIR = 0.75;
/** Windows in the side walls: this many before the first bookcase, their middle, and half their glass. */
export const PANES = { before: 2, y: 1.95, w: 0.525, h: 1.05 };

const ATLAS = { w: 824, h: 746 };
type Sheet = 'floor' | 'ceiling' | 'left' | 'right' | 'front' | 'back';
const SHEETS: Record<Sheet, [number, number, number, number, number]> = {
  // x, y, width, height in the atlas; then which way the sheet lies
  floor: [0, 0, 360, 744, 0], ceiling: [364, 0, 180, 372, 0],
  left: [364, 376, 456, 99, 1], right: [364, 376, 456, 99, 1],
  front: [364, 479, 219, 99, 2], back: [587, 479, 219, 99, 2],
};

const f = (n: number) => { const s = String(+n.toFixed(4)); return /[.e]/.test(s) ? s : `${s}.0`; };

const PARS = `
uniform sampler2D sheetLight; uniform vec4 sheetRect;
uniform mediump sampler3D airLight;
uniform sampler2D skySheet; uniform mediump sampler3D skyAir;
uniform float lampsOn; uniform vec3 skyColour; uniform vec3 sunColour; uniform vec3 sunWay;
uniform sampler2D mirror; uniform vec2 screen;
#ifdef CHAIR
varying vec3 vSeen;
#endif
vec3 hallWorld(vec3 v) { return v * mat3(viewMatrix); }
vec3 airAt(vec3 q, float layer) {
  float v = (clamp(q.y * ${f(VOLUME.y)}, 0.5, ${f(VOLUME.y - 0.5)}) + layer * ${f(VOLUME.y)}) / ${f(VOLUME.y * 4)};
  return texture(airLight, vec3(q.x, v, q.z)).rgb;
}
/** Light from all round at p, falling on a surface that faces n. */
vec3 airLightOn(vec3 p, vec3 n) {
  float side = p.x < 0.0 ? -1.0 : 1.0;
  vec3 q = vec3(abs(p.x) / ${f(WALL)}, (p.y - ${f(FLOOR)}) / ${f(HEIGHT)}, (p.z - ${f(BACK)}) / ${f(FRONT - BACK)});
  q = clamp(q, 0.0, 1.0);
  vec3 s = airAt(q, 0.0); s *= s * 4.0;
  vec3 tilt = (airAt(q, 1.0) * 2.0 - 1.0) * n.x * side + (airAt(q, 2.0) * 2.0 - 1.0) * n.y + (airAt(q, 3.0) * 2.0 - 1.0) * n.z;
  vec4 k = texture(skyAir, q);
  float open = k.r * k.r * ${f(SKY_AIR)} * max(0.12, 1.0 + 2.0 * dot(k.gba * 2.0 - 1.0, vec3(n.x * side, n.yz)));
  return s * max(vec3(0.12), 1.0 + 2.0 * tilt) * lampsOn + skyColour * open;
}
float ledge(float x, float lo, float hi, float soft) { return clamp((hi - x) / soft + 0.5, 0.0, 1.0) * clamp((x - lo) / soft + 0.5, 0.0, 1.0); }
/** How much of the sun is seen from p, whose height is above the floor. */
float sunAt(vec3 p) {
  float side = sunWay.x < 0.0 ? -1.0 : 1.0;
  float way = (side * ${f(WALL - 0.02)} - p.x) / sunWay.x;
  if (way <= 0.11) return 0.0; // not on the frames of the windows themselves
  vec3 w = p + sunWay * way;
  float cell = floor((${f(FIRST)} - w.z) / ${f(CELL)});
  if (cell < ${f(-PANES.before)} || cell > ${f(STACKS - 1)}) return 0.0;
  float mid = ${f(FIRST)} - (cell + 0.5) * ${f(CELL)};
  vec2 at = vec2(w.z - mid, w.y - ${f(PANES.y)});
  float soft = 0.012 + 0.011 * way;
  float s = ledge(at.x, ${f(0.045 - PANES.w)}, ${f(PANES.w - 0.045)}, soft) * ledge(at.y, ${f(0.045 - PANES.h)}, ${f(PANES.h - 0.045)}, soft);
  if (s < 0.004) return 0.0;
  // The bars of the window.
  float row = at.y / ${f(PANES.h / 2)};
  s *= 1.0 - ledge(at.x, -0.015, 0.015, soft);
  s *= 1.0 - ledge((row - floor(row + 0.5)) * ${f(PANES.h / 2)}, -0.015, 0.015, soft) * step(abs(row), 1.5);
  // Bookcases stand on either side of the way, at first only on one.
  for (float e = -1.0; e < 2.0; e += 2.0) {
    vec2 t = (e * vec2(${f(NAVE)}, ${f(NAVE + REACH)}) - p.x) / sunWay.x;
    float t0 = max(min(t.x, t.y), 0.0), t1 = max(t.x, t.y);
    if (t1 <= 0.0 || p.y + sunWay.y * t0 > 2.96) continue;
    vec2 z = p.z + sunWay.z * vec2(t0, t1) - mid;
    if (cell > -1.5) s *= clamp((min(z.x, z.y) + 0.99) / 0.03, 0.0, 1.0);
    if (cell > -0.5) s *= clamp((0.99 - max(z.x, z.y)) / 0.03, 0.0, 1.0);
  }
  #ifndef CHAIR
  // The armchairs, roughly.
  vec3 d = sunWay / vec3(0.42, 0.5, 0.42);
  vec3 o1 = (p - vec3(3.35, 0.46, ${f(FIRST - 1.5 * CELL + 0.05)})) / vec3(0.42, 0.5, 0.42);
  vec3 o2 = (p - vec3(-0.55, 0.46, ${f(BACK + 0.95)})) / vec3(0.42, 0.5, 0.42);
  float t1 = -dot(o1, d) / dot(d, d), t2 = -dot(o2, d) / dot(d, d);
  if (t1 > 0.0) s *= smoothstep(0.75, 1.1, length(o1 + d * t1));
  if (t2 > 0.0) s *= smoothstep(0.75, 1.1, length(o2 + d * t2));
  #endif
  return s;
}
`;

const LAMPS = `
vec3 hallP = cameraPosition + hallWorld(-vViewPosition);
vec3 hallN = hallWorld(normal);
vec3 hallE = vec3(0.0);
float hallOpen = 1.0;
#ifdef SHEET
{
  vec3 q = vec3((hallP.x + ${f(WALL)}) / ${f(WALL * 2)}, (hallP.y - ${f(FLOOR)}) / ${f(HEIGHT)}, (hallP.z - ${f(BACK)}) / ${f(FRONT - BACK)});
  vec2 on = SHEET == 0 ? q.xz : SHEET == 1 ? q.zy : q.xy;
  on = sheetRect.xy + clamp(on, 0.0, 1.0) * sheetRect.zw;
  vec3 t = texture2D(sheetLight, on).rgb;
  float k = texture2D(skySheet, on).r;
  hallE = t * t * 6.0 * lampsOn + skyColour * k * k * ${f(SKY)};
}
#else
{
  float ax = abs(hallP.x), side = hallP.x < 0.0 ? -1.0 : 1.0;
  float y = hallP.y - ${f(FLOOR)};
  float cell = clamp(floor((${f(FIRST)} - hallP.z) / ${f(CELL)}), -1.0, ${f(STACKS - 1)});
  float mid = ${f(FIRST)} - (cell + 0.5) * ${f(CELL)};
  // The nearest bookcase: where its middle is and which way its shelves face.
  float centre = ${f(FIRST)} - clamp(floor((${f(FIRST)} - hallP.z) / ${f(CELL)} + 0.5), 0.0, ${f(STACKS - 1)}) * ${f(CELL)};
  float start = ${f(NAVE)}, face = hallP.z < centre ? -1.0 : 1.0;
  if (hallP.z < ${f(BACK + 0.5)}) { centre = ${f(BACK + 0.012)}; start = 1.4; face = 1.0; }
  float s = (hallP.z - centre) * face;
  vec3 at = hallP + hallN * 0.1;
  float depth = 0.0, lo = 0.0, hi = 0.0, l = 0.0, r = 0.0;
  if (ax > start && ax < start + ${f(REACH)} && y < 2.86 && s < 0.293) {
    depth = 0.293 - s;
    float row = clamp(floor((y - 0.08) / 0.345), 0.0, 7.0);
    lo = 0.094 + row * 0.345; hi = lo + 0.317;
    l = start + floor((ax - start) / 0.9) * 0.9 + 0.03; r = l + 0.84;
    vec4 room = max(vec4(hi - y, y - lo, r - ax, ax - l), 0.001);
    vec4 open = room / sqrt(room * room + depth * depth);
    hallOpen = mix(1.0, 0.25 * (open.x + open.y) * (open.z + open.w), smoothstep(0.0, 0.012, depth));
    #ifdef BOOKS
    // Rounded spines shade each other where they meet.
    if (vPart < 0.5) hallOpen *= 1.0 - 0.72 * smoothstep(0.45, 0.95, abs(dot(hallN, vec3(1.0, 0.0, 0.0))));
    #endif
    at.z = centre + face * 0.38;
  }
  #ifdef CHAIR
  hallOpen *= vSeen.x;
  #endif
  hallE = airLightOn(at, hallN) * pow(vec3(max(hallOpen, 0.02)), vec3(0.94, 1.02, 1.1));

  vec4 lamps[2]; vec3 power[2];
  lamps[0] = vec4(0.0, ${f(NAVE_LAMP_Y)}, mid, 0.11); power[0] = vec3(9.6, 6.1, 3.0);
  lamps[1] = vec4(side * 2.75, ${f(ALCOVE_LAMP_Y)}, mid, 0.085); power[1] = vec3(6.6, 4.1, 1.9);
  for (int i = 0; i < 2; i++) {
    vec3 to = lamps[i].xyz - hallP;
    float d2 = dot(to, to), lit = 1.0;
    if (depth > 0.003) {
      // Where the way to the lamp leaves the shelf, is it clear of the boards?
      float ahead = (lamps[i].z - centre) * face;
      float t = depth / max(ahead - s, 0.001);
      vec2 out2 = vec2(ax + to.x * side * t, y + to.y * t);
      float soft = lamps[i].w * 2.0 * t + 0.003;
      lit = mix(1.0, ledge(out2.y, lo, hi, soft) * ledge(out2.x, l, r, soft), smoothstep(0.003, 0.012, depth)) * step(0.0, ahead - 0.293);
    }
    #ifdef CHAIR
    lit *= i == 0 ? vSeen.y : vSeen.z;
    #endif
    directLight.direction = normalize(mat3(viewMatrix) * to);
    directLight.color = power[i] * lampsOn * lit / (d2 + 0.02);
    directLight.visible = true;
    RE_Direct(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
  }
}
#endif
if (sunColour.r > 0.0 && dot(hallN, sunWay) > 0.0) {
  float sun = sunAt(vec3(hallP.x, hallP.y - ${f(FLOOR)}, hallP.z) + hallN * 0.004);
  #ifdef CHAIR
  sun *= smoothstep(0.35, 0.75, vSeen.x);
  #endif
  if (sun > 0.0) {
    directLight.direction = normalize(mat3(viewMatrix) * sunWay);
    directLight.color = sunColour * sun;
    directLight.visible = true;
    RE_Direct(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
  }
}
`;

const INDIRECT = `
irradiance = hallE;
radiance *= min(1.4, dot(hallE, vec3(0.35, 0.5, 0.15)) * 1.1) * mix(hallOpen, 1.0, 0.1);
#ifdef MIRROR
{
  // Polished parquet: the hall upside down, drawn out lengthwise the way a worn finish does.
  vec2 at = gl_FragCoord.xy / screen;
  at.y = 1.0 - at.y;
  float grainy = (dot(diffuseColor.rgb, vec3(0.6, 0.3, 0.1)) - 0.09) * 0.05;
  // The reflection stretches with the distance from the eye to the floor.
  float blur = smoothstep(1.0, 7.0, length(vViewPosition));
  vec3 sum = vec3(0.0); float weight = 0.0;
  for (int i = -3; i <= 3; i++) {
    float w = exp(-float(i * i) * 0.18);
    sum += textureLod(mirror, clamp(at + vec2(grainy, float(i) * mix(0.006, 0.014, blur)), 0.002, 0.998), 1.3 + blur).rgb * w; weight += w;
  }
  radiance = sum / weight * 2.4; // varnish
}
#endif
`;

async function unzip(url: string): Promise<Uint8Array<ArrayBuffer>> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return new Uint8Array(await new Response(response.body!.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}

/** From the files made by scripts/light/bake.sh. */
export async function hallLight() {
  const pictures = new THREE.TextureLoader();
  const [sheets, skySheet, volume, open, chairs] = await Promise.all([
    pictures.loadAsync(file('room/light.webp')), pictures.loadAsync(file('room/light-sky.webp')),
    unzip(file('room/light-air.bin')), unzip(file('room/light-sky.bin')), unzip(file('room/light-chairs.bin')),
  ]);
  for (const t of [sheets, skySheet]) {
    t.flipY = false;
    t.generateMipmaps = false;
    t.minFilter = THREE.LinearFilter;
  }
  const rgba = new Uint8Array((volume.length / 3) * 4);
  for (let i = 0, j = 0; i < volume.length; i += 3, j += 4) {
    rgba[j] = volume[i];
    rgba[j + 1] = volume[i + 1];
    rgba[j + 2] = volume[i + 2];
    rgba[j + 3] = 255;
  }
  const air = new THREE.Data3DTexture(rgba, VOLUME.x, VOLUME.y * 4, VOLUME.z);
  const skyAir = new THREE.Data3DTexture(open, VOLUME.x, VOLUME.y, VOLUME.z);
  for (const t of [air, skyAir]) {
    t.minFilter = t.magFilter = THREE.LinearFilter;
    t.needsUpdate = true;
  }
  const mirror = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, samples: 0 });
  const now = { lampsOn: { value: 1 }, skyColour: { value: new THREE.Vector3() }, sunColour: { value: new THREE.Vector3() }, sunWay: { value: new THREE.Vector3(1, 1, 0) } };
  const shared = { ...now, sheetLight: { value: sheets }, airLight: { value: air }, skySheet: { value: skySheet }, skyAir: { value: skyAir }, mirror: { value: mirror.texture }, screen: { value: new THREE.Vector2(1, 1) } };

  const patch = <T extends THREE.Material>(material: T, defines: Record<string, string | number>, rect?: THREE.Vector4, also?: (s: THREE.WebGLProgramParametersWithUniforms) => void): T => {
    material.defines = { ...material.defines, ...defines };
    material.customProgramCacheKey = () => `hall${also ? material.name : ''}`;
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, shared, { sheetRect: { value: rect ?? new THREE.Vector4() } });
      also?.(shader);
      if ('CHAIR' in defines) {
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nattribute vec3 seen; varying vec3 vSeen;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSeen = seen;');
      }
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${PARS}`)
        .replace('#include <lights_fragment_begin>', `#include <lights_fragment_begin>\n${LAMPS}`)
        .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>\n${INDIRECT}`);
    };
    return material;
  };
  return {
    chairs, mirror, screen: shared.screen.value, now,
    /** The light of another hour. */
    set(sky: Sky, hour: number): void {
      now.lampsOn.value = sky.lamps;
      now.skyColour.value.set(...sky.sky);
      now.sunColour.value.set(...sky.sun);
      now.sunWay.value.set(...sunAt(hour));
    },
    /** For furniture and anything else standing in the hall. */
    lit: <T extends THREE.Material>(m: T, also?: (s: THREE.WebGLProgramParametersWithUniforms) => void) => patch(m, also ? { BOOKS: 1 } : {}, undefined, also),
    // The wax fills the grain. Keep a broad highlight even on the smoothest streaks.
    desk: (m: THREE.MeshStandardMaterial) => patch(m, {}, undefined, (s) => {
      s.fragmentShader = s.fragmentShader
        .replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb = mix(vec3(0.098, 0.046, 0.022), diffuseColor.rgb, 0.82);')
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = 0.16 + 0.82 * roughnessFactor;');
    }),
    chair: <T extends THREE.Material>(m: T) => patch(m, { CHAIR: 1 }),
    /** For the flat surfaces of the room, which carry their light in a picture. */
    sheet: <T extends THREE.Material>(m: T, name: Sheet, mirrored = false) => {
      const [x, y, w, h, way] = SHEETS[name];
      return patch(m, { SHEET: way, ...(mirrored ? { MIRROR: 1 } : {}) }, new THREE.Vector4((x + 0.5) / ATLAS.w, (y + 0.5) / ATLAS.h, (w - 1) / ATLAS.w, (h - 1) / ATLAS.h));
    },
  };
}
