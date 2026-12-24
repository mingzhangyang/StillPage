import * as THREE from 'three';
import { COAST, ground, outAt } from './coast';
import type { Matters } from './matter';

/* The beach: dry and trodden above, smooth and dark where the waves reach, a mirror just behind them. */

/** Something standing on the sand, that keeps the light of the sky off it: a rounded box seen from above. */
export interface Footing { x: number; z: number; w: number; d: number; turn?: number; soft: number; dark: number }
const FOOTINGS = 12;

/** Lines close together about the camp and wider apart farther off. */
const lines = (from: number, to: number, fine: number, flat: number) => {
  const half = [0];
  for (let step = fine; half.at(-1)! < Math.max(-from, to); step = half.at(-1)! < flat ? fine : step * 1.07) half.push(half.at(-1)! + step);
  return [...half.slice(1).map((v) => -v).reverse(), ...half].filter((v) => v >= from - 1 && v <= to + 1);
};

export function sand({ change }: Matters, maps: { sand: THREE.Texture; grain: THREE.Texture; ripple: THREE.Texture; trodden: THREE.Texture }, footings: Footing[]) {
  const xs = lines(-150, 150, 0.4, 16), zs = lines(-95, 62, 0.4, 14);
  const at = new Float32Array(xs.length * zs.length * 3);
  const up = new Float32Array(at.length);
  const index: number[] = [];
  const e = 0.2;
  zs.forEach((z, r) => xs.forEach((x, c) => {
    const i = r * xs.length + c;
    at.set([x, ground(x, z), z], i * 3);
    new THREE.Vector3(ground(x - e, z) - ground(x + e, z), 2 * e, ground(x, z - e) - ground(x, z + e)).normalize().toArray(up, i * 3);
    // Further out than this no eye gets through the water.
    if (r && c && outAt(x, z) < 6.5) index.push(i, i - xs.length, i - 1, i - 1, i - xs.length, i - xs.length - 1);
  }));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(at, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(up, 3));
  g.setIndex(index);

  const boxes = Array.from({ length: FOOTINGS }, (_, i) => { const f = footings[i]; return f ? new THREE.Vector4(f.x, f.z, f.w / 2, f.d / 2) : new THREE.Vector4(0, 0, 0, -1); });
  const how = Array.from({ length: FOOTINGS }, (_, i) => { const f = footings[i]; return new THREE.Vector3(f?.turn ?? 0, f?.soft ?? 1, f?.dark ?? 0); });
  const material = change(new THREE.MeshStandardMaterial({ roughness: 1 }), {
    name: 'sand',
    uniforms: { sandMap: { value: maps.sand }, grainMap: { value: maps.grain }, rippleMap: { value: maps.ripple }, troddenMap: { value: maps.trodden }, boxes: { value: boxes }, how: { value: how } },
    vertex: {
      common: 'varying vec3 vOn; varying vec3 vUp;',
      begin_vertex: 'vOn = position; vUp = normal;',
    },
    fragment: {
      common: `
        uniform sampler2D sandMap; uniform sampler2D grainMap; uniform sampler2D rippleMap; uniform sampler2D troddenMap; uniform float clock; uniform vec3 lightWay; uniform vec3 light;
        uniform vec4 boxes[${FOOTINGS}]; uniform vec3 how[${FOOTINGS}];
        varying vec3 vOn; varying vec3 vUp;
        ${COAST}
        float wet = 0.0, sheet = 0.0, open = 1.0; vec3 lies = vec3(0.0, 1.0, 0.0);
        vec2 bump(sampler2D map, vec2 at) { return texture2D(map, at).xy * 2.0 - 1.0; }`,
      map_fragment: `
        float land = -outAt(vOn.xz);
        const mat2 turn = mat2(0.8, 0.6, -0.6, 0.8);
        vec2 on = vOn.xz;
        float broad = texture2D(sandMap, on * 0.031).g, other = texture2D(sandMap, turn * on * 0.11).g;
        vec3 grains = texture2D(sandMap, on * 0.476).rgb;
        // The photograph is of greyer sand than ours.
        vec3 pale = pow(grains / vec3(0.37, 0.335, 0.28), vec3(1.25)) * vec3(0.60, 0.475, 0.325);
        pale *= (0.72 + 0.28 * other / 0.335) * (0.72 + 0.28 * broad / 0.335);

        /* Water */
        float jag = 0.35 * sin(on.x * 0.9) + 0.22 * sin(on.x * 2.1 + 1.0) + 0.8 * (texture2D(grainMap, on * 0.05).x - 0.5);
        wet = 1.0 - smoothstep(4.6, 6.4, land + jag);
        float last = floor(clock / PERIOD + 0.4);
        for (float i = -3.0; i < 1.0; i++) {
          float k = last + i, age = clock - k * PERIOD - late(k, on.x), high = 1.2 + 3.3 * sizeOf(k, on.x) - 0.12 * jag;
          if (land > high || age <= 0.0) continue;
          float q = clamp(1.0 - land / high, 0.0, 1.0);
          float came = STAY * CLIMB * (1.0 - sqrt(1.0 - clamp(land / high, 0.0, 1.0)));
          if (age < came) continue;
          float since = age - STAY * (CLIMB + (1.0 - CLIMB) * pow(q, 0.625));
          sheet = max(sheet, since < 0.0 ? 1.0 : exp(-since / 2.4));
        }
        sheet = max(sheet, smoothstep(2.4, 0.2, land + 0.5 * jag) * 0.85);
        wet = max(wet, sheet);

        /* Relief: trodden above, combed by the wind in places, washed smooth below */
        float dry = smoothstep(4.8, 8.5, land + jag);
        float far = length(vViewPosition);
        vec2 rise = bump(grainMap, on * 0.476) * mix(0.12, 0.55, dry);
        rise += bump(troddenMap, on * 0.232 + 0.13) * dry * 0.8 * (1.0 - smoothstep(14.0, 24.0, land));
        rise += bump(troddenMap, turn * on * 0.141) * dry * 0.6;
        rise += turn * bump(rippleMap, turn * on * 0.16) * (0.5 * smoothstep(0.31, 0.36, broad) * dry + smoothstep(12.0, 20.0, land) * 0.7);
        rise += vec2(0.0, 0.05) * bump(rippleMap, on * 0.09).y * (1.0 - dry);
        // Under a low sun every grain would throw its shade; sand is kinder than that.
        rise *= (1.0 - 0.93 * sheet) * (0.5 + 0.5 * smoothstep(0.05, 0.5, lightWay.y));
        // A picture's y runs against z.
        lies = normalize(vec3(vUp.x + rise.x, vUp.y, vUp.z - rise.y));
        pale *= mix(1.0, 0.86 + 0.14 * clamp(1.0 - length(rise), 0.0, 1.0), dry);
        diffuseColor.rgb = pale * mix(vec3(1.0), vec3(0.40, 0.355, 0.31), wet * 0.92);
        // The line of the last high water, with what it left behind.
        float mark = abs(land + jag * 1.4 - 6.9 - 0.4 * sin(on.x * 0.37));
        diffuseColor.rgb *= 1.0 - 0.35 * smoothstep(0.5, 0.0, mark) * smoothstep(0.45, 0.62, texture2D(grainMap, on * 1.3).x + 0.25 * other);

        for (int i = 0; i < ${FOOTINGS}; i++) {
          vec2 d = on - boxes[i].xy; float a = how[i].x;
          d = abs(vec2(d.x * cos(a) - d.y * sin(a), d.x * sin(a) + d.y * cos(a))) - boxes[i].zw;
          float away = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
          open *= 1.0 - how[i].z * (1.0 - smoothstep(-how[i].y * 0.5, how[i].y, away));
        }`,
      roughnessmap_fragment: `#chunk\nroughnessFactor = mix(mix(1.0, 0.7, wet), 0.09, sheet * sheet);`,
      normal_fragment_maps: 'normal = normalize(mat3(viewMatrix) * lies);',
      lights_fragment_end: `#chunk
        reflectedLight.indirectDiffuse *= open * 1.15;
        // Sunlit sand all round lights up the shade.
        reflectedLight.indirectDiffuse += BRDF_Lambert(diffuseColor.rgb) * light * max(lightWay.y, 0.0) * 0.045 * open;
        reflectedLight.indirectSpecular *= mix(0.25, 1.0, wet) * open;`,
    },
  });
  const mesh = new THREE.Mesh(g, material);
  mesh.receiveShadow = true;
  return mesh;
}
