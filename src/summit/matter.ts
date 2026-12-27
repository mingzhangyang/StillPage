import * as THREE from 'three';
import { BREEZE } from '../room/wind';
import type { Heavens } from './sky';

/* What things on the summit are made of: standard materials, with rock and turf laid on from three sides, and leaves that let light through. */

type Shader = THREE.WebGLProgramParametersWithUniforms;
type Parts = Record<string, string>;
export interface Change {
  /** Names the change; materials changed alike share a program. */
  name: string;
  uniforms?: Record<string, THREE.IUniform>;
  /** Shader code put in after certain chunks of three.js, or round them where it says `#chunk`. */
  vertex?: Parts;
  fragment?: Parts;
}
export function change<T extends THREE.Material>(material: T, { name, uniforms = {}, vertex = {}, fragment = {} }: Change, also?: (shader: Shader) => void): T {
  const put = (code: string, parts: Parts) => {
    for (const [chunk, more] of Object.entries(parts)) {
      if (!code.includes(`#include <${chunk}>`)) throw new Error(`${name}: no ${chunk}`);
      code = code.replace(`#include <${chunk}>`, more.includes('#chunk') ? more.replace('#chunk', `#include <${chunk}>`) : `#include <${chunk}>\n${more}`);
    }
    return code;
  };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    also?.(shader);
    shader.vertexShader = put(shader.vertexShader, vertex);
    shader.fragmentShader = put(shader.fragmentShader, fragment);
  };
  material.customProgramCacheKey = () => `summit ${name}`;
  return material;
}

/** Hands the place in the world, and the way the surface faces there, on to the fragment shader. */
export const WORLDLY: Parts = {
  common: 'varying vec3 vWorld; varying vec3 vFacing;',
  project_vertex: `#chunk
    { vec4 w = vec4(transformed, 1.0); vec3 f = objectNormal;
    #ifdef USE_INSTANCING
      w = instanceMatrix * w; f = mat3(instanceMatrix) * (f / vec3(dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz), dot(instanceMatrix[1].xyz, instanceMatrix[1].xyz), dot(instanceMatrix[2].xyz, instanceMatrix[2].xyz)));
    #endif
    vWorld = (modelMatrix * w).xyz; vFacing = mat3(modelMatrix) * f; }`,
};
export const NOISE = /* glsl */`
float hash1(vec3 q) { q = fract(q * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float soft(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash1(i), hash1(i + vec3(1, 0, 0)), f.x), mix(hash1(i + vec3(0, 1, 0)), hash1(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash1(i + vec3(0, 0, 1)), hash1(i + vec3(1, 0, 1)), f.x), mix(hash1(i + vec3(0, 1, 1)), hash1(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`;

export interface Pictures { granite: THREE.Texture; graniteRelief: THREE.Texture; turf: THREE.Texture; turfRelief: THREE.Texture; growth: THREE.Texture; bark: THREE.Texture; barkRelief: THREE.Texture; planks: THREE.Texture }

export function matters({ now, cloud }: Heavens, pics: Pictures) {
  const rocky = { granite: { value: pics.granite }, graniteRelief: { value: pics.graniteRelief }, turf: { value: pics.turf }, turfRelief: { value: pics.turfRelief } };
  /** Rock, with turf and lichen on it as far as `green` (a GLSL float) allows. `tone` changes its colour. */
  const rock = (name: string, green: string, tone = 'vec3(1.0)', more: Partial<Change> = {}) => change(new THREE.MeshStandardMaterial({ roughness: 0.93 }), {
    name, uniforms: { ...rocky, ...more.uniforms }, vertex: { ...WORLDLY, ...more.vertex },
    fragment: {
      common: `varying vec3 vWorld; varying vec3 vFacing; uniform sampler2D granite, graniteRelief, turf, turfRelief; ${NOISE}
        vec3 bumped; float hollow0;
        vec3 threeWays(sampler2D t, vec3 q, vec3 k) { return texture2D(t, q.zy).rgb * k.x + texture2D(t, q.xz).rgb * k.y + texture2D(t, q.xy).rgb * k.z; }
        vec3 lean(sampler2D t, vec3 q, vec3 k, out float high) {
          vec3 x = texture2D(t, q.zy).rgb, y = texture2D(t, q.xz).rgb, z = texture2D(t, q.xy).rgb;
          high = x.b * k.x + y.b * k.y + z.b * k.z;
          return vec3(0.0, x.g - 0.5, x.r - 0.5) * k.x + vec3(y.r - 0.5, 0.0, 0.5 - y.g) * k.y + vec3(z.r - 0.5, z.g - 0.5, 0.0) * k.z;
        }
        ${more.fragment?.common ?? ''}`,
      map_fragment: `
        vec3 f = normalize(vFacing), k = pow(abs(f), vec3(4.0)); k /= k.x + k.y + k.z;
        float away = length(vWorld - cameraPosition), n1 = soft(vWorld * 0.55), n2 = soft(vWorld * 2.3), n3 = soft(vWorld * 9.0);
        float h0, h1; vec3 b0 = lean(graniteRelief, vWorld * 0.36, k, h0), b1 = lean(graniteRelief, vWorld * 0.045 + 0.3, k, h1);
        // Near by one sees its grain, far off its clefts.
        float far0 = smoothstep(14.0, 60.0, away);
        vec3 c = mix(threeWays(granite, vWorld * 0.36, k), threeWays(granite, vWorld * 0.045 + 0.3, k), 0.25 + 0.6 * far0);
        float near1 = 1.0 - smoothstep(2.0, 10.0, away);
        if (near1 > 0.0) { float h3; b0 += lean(graniteRelief, vWorld * 1.55 + 0.5, k, h3) * near1 * 0.5; c *= mix(vec3(1.0), threeWays(granite, vWorld * 1.55 + 0.5, k) * 2.7, near1 * 0.6) * mix(1.0, 0.65 + 0.7 * h3, near1); }
        c *= (${tone}) * mix(0.72, 1.16, n1 * 0.55 + n2 * 0.45);
        c = mix(c, c * vec3(0.62, 0.6, 0.56), smoothstep(0.55, 0.75, soft(vWorld * vec3(1.7, 0.35, 1.7) + 7.0)) * (1.0 - abs(f.y)) * 0.8);
        // Lichen: grey green, here and there orange.
        float crust = smoothstep(0.6, 0.72, n2 * 0.5 + n3 * 0.5) * smoothstep(0.35, 0.7, n1 + 0.2 * f.y);
        c = mix(c, mix(vec3(0.27, 0.28, 0.19), vec3(0.36, 0.2, 0.06), step(0.8, soft(vWorld * 3.1 + 20.0))), crust * 0.42 * (1.0 - far0));
        bumped = b0 * mix(1.7, 0.6, far0) + b1 * mix(1.4, 3.0, far0); hollow0 = mix(smoothstep(0.0, 0.5, h0), smoothstep(0.1, 0.6, h1), 0.3 + 0.5 * far0);
        float green = clamp(${green}, 0.0, 1.0);
        if (green > 0.0) {
          float h2; vec3 b2 = lean(turfRelief, vWorld * 0.31, vec3(0.0, 1.0, 0.0), h2), t = texture2D(turf, vWorld.xz * 0.31).rgb;
          t = mix(vec3(dot(t, vec3(0.3, 0.6, 0.1))), t, 0.62) * mix(vec3(0.62, 0.8, 0.6), vec3(1.02, 0.96, 0.84), n1);
          green = smoothstep(0.3, 0.7, green + (h2 - h0) * 0.35 + (n3 - 0.5) * 0.25);
          c = mix(c, t, green); bumped = mix(bumped, b2 * 2.2, green); hollow0 = mix(hollow0, 0.5 + 0.5 * h2, green);
        }
        ${more.fragment?.map_fragment ?? ''}
        diffuseColor.rgb = c;`,
      // Exposed grains catch the sky. Turf, lichen and distant rock stay matte.
      roughnessmap_fragment: `float mineral = smoothstep(0.28, 0.78, h0) * (1.0 - green) * (1.0 - crust) * (1.0 - far0);
        roughnessFactor -= mineral * 0.26;`,
      normal_fragment_maps: 'normal = normalize(mat3(viewMatrix) * normalize(f + bumped));',
      aomap_fragment: `reflectedLight.indirectDiffuse *= 0.35 + 0.65 * hollow0; reflectedLight.indirectSpecular *= (0.3 + 0.45 * mineral) * hollow0; reflectedLight.directDiffuse *= 0.72 + 0.28 * hollow0; ${more.fragment?.aomap_fragment ?? ''}`,
    },
  });
  /** For what lets light through: `getShade()` says how much of the sun gets here, from the same shadow map the lights ask. */
  const shaded = <T extends THREE.Material>(material: T): T => {
    const own = material.onBeforeCompile;
    material.onBeforeCompile = (shader, renderer) => {
      own.call(material, shader, renderer);
      shader.fragmentShader = shader.fragmentShader.replace('void main() {', `float getShade() {
        #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
          DirectionalLightShadow s = directionalLightShadows[0];
          return receiveShadow ? getShadow(directionalShadowMap[0], s.shadowMapSize, s.shadowIntensity, s.shadowBias, s.shadowRadius, vDirectionalShadowCoord[0]) : 1.0;
        #else
          return 1.0;
        #endif
      }\nvoid main() {`);
    };
    return material;
  };
  /** Cut-outs from the sheet of what grows; they move in the wind. `through`: how much light comes out on the far side. */
  const leaves = (name: string, tint: string, through: number, stir = 1) => {
    const uniforms = { clock: now.clock, growth: { value: pics.growth } };
    const sway = `
      { vec4 root = vec4(position, 1.0);
      #ifdef USE_INSTANCING
        root = instanceMatrix * root;
      #endif
      vec2 way = vec2(-0.95, -0.31);
      float gust = gustAt((modelMatrix * root).xz, way, clock);
      float beat = clock * (1.7 + leaf.z) + leaf.z * 40.0 + root.x * 0.9;
      vec3 push = vec3(way.x, 0.0, way.y) * mat3(modelMatrix);
      #ifdef USE_INSTANCING
        push *= mat3(instanceMatrix);
      #endif
      vec3 flutter = vec3(sin(beat), 0.4 * sin(beat * 1.3 + 1.0), cos(beat * 0.83));
      transformed += (normalize(push) + 0.68 * flutter) * leaf.y * gust * ${(0.011 * stir).toFixed(4)}; }`;
    const material = change(new THREE.MeshStandardMaterial({ map: pics.growth, side: THREE.DoubleSide, roughness: 0.75, alphaToCoverage: true }), {
      name, uniforms, vertex: { ...WORLDLY, common: `${WORLDLY.common} attribute vec3 leaf; varying vec3 vLeaf; uniform float clock; ${BREEZE}`, begin_vertex: `vLeaf = leaf; ${sway}` },
      fragment: {
        common: 'varying vec3 vWorld; varying vec3 vFacing; varying vec3 vLeaf;',
        map_fragment: `vec4 cut = texture2D(map, vMapUv);
          { vec2 d = fwidth(vMapUv) * 2048.0; float lod = max(0.0, log2(max(d.x, d.y))); cut.a = mix((cut.a - 0.42) / max(fwidth(cut.a), 0.02) + 0.5, cut.a * (1.2 + 0.5 * lod) - 0.07, smoothstep(0.4, 1.8, lod)); }
          if (cut.a < 0.02) discard;
          diffuseColor = vec4(cut.rgb * ${tint} * (0.8 + 0.4 * fract(vLeaf.z * 7.3)) * mix(0.42, 1.0, vLeaf.x), clamp(cut.a, 0.0, 1.0));`,
        // A tuft is lit like the round thing it is, not like the flat cut-outs it is made of.
        normal_fragment_maps: 'normal = normalize(normal * 0.45 + mat3(viewMatrix) * vec3(0.0, 0.75, 0.0));',
        lights_fragment_begin: `#chunk\nreflectedLight.directDiffuse += directionalLights[0].color * getShade() * RECIPROCAL_PI * diffuseColor.rgb * ${through.toFixed(2)} * (0.35 + 0.9 * pow(max(dot(-geometryViewDir, directionalLights[0].direction), 0.0), 3.0));`,
        aomap_fragment: 'reflectedLight.indirectDiffuse *= 0.35 + 0.65 * vLeaf.x; reflectedLight.indirectSpecular *= 0.25; reflectedLight.directSpecular *= 0.4;',
      },
    });
    return shaded(material);
  };
  /**
   * Canvas and what is under it, by the light of a lantern there. That is worked out here, for these two alone:
   * another lamp in the scene would have to be reckoned with by everything on the summit.
   */
  const underCanvas = () => {
    const lampAt = { value: new THREE.Vector3() }, glow = { value: new THREE.Vector3() }, uniforms = { lampAt, glow, clock: now.clock };
    const canvas = change(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.95 }), {
      name: 'canvas', uniforms, vertex: {
        ...WORLDLY, common: `${WORLDLY.common} attribute float loose; varying vec2 vCloth; uniform float clock; ${BREEZE}`,
        // Where nothing holds it, it fills and falls slack with the wind.
        begin_vertex: `vCloth = uv; { float gust = gustAt((modelMatrix * vec4(position, 1.0)).xz, vec2(-0.95, -0.31), clock);
          transformed += objectNormal * loose * gust * (0.012 * sin(clock * 1.9 + position.z * 1.7) + 0.005 * sin(clock * 5.3 + position.z * 5.0 + position.y * 4.0)); }`,
      },
      fragment: {
        common: `varying vec3 vWorld; varying vec3 vFacing; varying vec2 vCloth; uniform vec3 lampAt, glow; ${NOISE}`,
        map_fragment: `
          vec3 c = vec3(0.62, 0.43, 0.2) * (0.8 + 0.3 * soft(vWorld * 1.9) + 0.1 * soft(vWorld * 11.0));
          // Lengths sewn together; threads, as far as they can be made out; and earth that the rain threw up.
          float seam = abs(fract(vCloth.x / 0.62 + 0.5) - 0.5) * 0.62, dot0 = fwidth(vCloth.x) + 0.0005;
          c *= 1.0 - 0.32 * smoothstep(0.011 + dot0, 0.009, seam) * smoothstep(0.002, 0.004 + dot0, abs(seam - 0.005));
          { vec2 q = vCloth * 620.0, w = fwidth(q); float seen = 1.0 - smoothstep(0.25, 0.7, max(w.x, w.y)); vec2 t = abs(fract(q) - 0.5) * 2.0; c *= mix(1.0, 0.74 + 0.4 * mix(1.0 - t.x * t.x, 1.0 - t.y * t.y, mod(floor(q.x) + floor(q.y), 2.0)), seen); }
          c = mix(c, vec3(0.16, 0.115, 0.07), smoothstep(0.3, 0.0, vWorld.y) * (0.2 + 0.6 * soft(vWorld * vec3(9.0, 3.0, 9.0))));
          diffuseColor.rgb = c;`,
        // Sun and lantern both come through it, whichever side one is on.
        lights_fragment_begin: `#chunk
          reflectedLight.directDiffuse += directionalLights[0].color * getShade() * RECIPROCAL_PI * diffuseColor.rgb * vec3(0.42, 0.34, 0.24) * max(dot(-normal, directionalLights[0].direction), 0.0);
          { vec3 to = lampAt - vWorld; float d2 = dot(to, to), facing = dot(normalize(vFacing) * faceDirection, to) / sqrt(d2);
            reflectedLight.directDiffuse += diffuseColor.rgb * glow * (0.7 * max(facing, 0.0) + smoothstep(-0.05, 0.25, -facing) * (0.45 + 0.55 * max(-facing, 0.0))) / (d2 + 0.12); }`,
      },
    });
    const inside = smooth('underCanvas', {}, { uniforms, fragment: {
      common: 'uniform vec3 lampAt, glow;',
      lights_fragment_begin: `#chunk
        { vec3 to = lampAt - vWorld; float d2 = dot(to, to); reflectedLight.directDiffuse += diffuseColor.rgb * glow * 0.7 * max(dot(normal, (viewMatrix * vec4(to, 0.0)).xyz), 0.0) / sqrt(d2) / (d2 + 0.03); }`,
    } });
    return { canvas: shaded(canvas), inside, lampAt, glow };
  };
  /** Wood, as the joiner leaves it: every piece has its own colour and grain, and has gone grey its own way. */
  const timber = change(new THREE.MeshStandardMaterial({ roughness: 0.74 }), {
    name: 'timber', uniforms: { cloud, planks: { value: pics.planks } },
    vertex: { ...WORLDLY, common: `${WORLDLY.common} attribute vec3 tint; attribute vec4 look; attribute float shade; varying vec3 vTint, vGrain; varying vec4 vLook;`, begin_vertex: 'vTint = tint; vLook = look; vGrain = vec3(uv, shade);' },
    fragment: {
      common: `varying vec3 vWorld; varying vec3 vFacing; varying vec3 vTint, vGrain; varying vec4 vLook; uniform sampler2D planks; uniform vec3 cloud; ${NOISE}`,
      map_fragment: `
        vec3 c = vTint * vTint, f = normalize(vFacing); float seed = vLook.x, spots = soft(vWorld * 3.1) * 0.6 + soft(vWorld * 13.0) * 0.4;
        vec2 q = vec2(vGrain.x * 0.8 + seed * 17.0, vGrain.y * 1.6 + seed * 5.3);
        float fibre = dot(texture2D(planks, q).rgb, vec3(0.9)), line = soft(vec3(q.x * 2.2, q.y * 60.0, seed * 7.0));
        if (vLook.w > 0.5) c *= 0.8 + 0.32 * sin(length(vGrain.xy - 0.5) * 130.0);
        else c *= clamp(0.35 + 0.75 * fibre, 0.0, 1.4) * (1.0 - 0.65 * smoothstep(0.84, 0.97, line) * smoothstep(0.4, 0.7, soft(vec3(q * vec2(3.0, 9.0), 3.0))));
        float grey = vLook.y * smoothstep(0.1, 0.8, spots * 0.7 + 0.35 * (f.y * 0.5 + 0.5) + 0.2);
        c = mix(c, vec3(dot(c, vec3(0.38, 0.4, 0.22))) * vec3(1.2, 1.14, 1.05), grey);
        c = mix(c, vec3(0.05, 0.062, 0.022) * (0.6 + 0.9 * spots), vLook.z * smoothstep(0.45, 0.66, spots * 0.75 + f.y * 0.25));
        diffuseColor.rgb = c;`,
      // The white cloud deck lights the underside of the eaves, even behind a beam.
      lights_fragment_end: 'reflectedLight.indirectDiffuse += diffuseColor.rgb * cloud * (0.08 + 0.28 * max(-f.y, 0.0));',
      aomap_fragment: 'reflectedLight.indirectDiffuse *= vGrain.z; reflectedLight.indirectSpecular *= vGrain.z * 0.7;',
    },
  });
  /** Whatever is smooth: metal, glaze, paper. */
  const smooth = (name = 'smooth', more: THREE.MeshStandardMaterialParameters = {}, also: Partial<Change> = {}) => change(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, ...more }), {
    name, uniforms: also.uniforms, vertex: { ...WORLDLY, common: `${WORLDLY.common} attribute vec3 tint, sheen; varying vec3 vTint, vSheen;`, begin_vertex: 'vTint = tint; vSheen = sheen;' },
    fragment: {
      ...also.fragment,
      common: `varying vec3 vWorld; varying vec3 vFacing; varying vec3 vTint, vSheen; ${NOISE} ${also.fragment?.common ?? ''}`,
      map_fragment: 'diffuseColor.rgb = vTint * (0.86 + 0.28 * soft(vWorld * 60.0));',
      roughnessmap_fragment: '#chunk\nroughnessFactor = mix(0.95, 0.07, vSheen.x) + 0.12 * (soft(vWorld * 35.0) - 0.5) * (1.0 - vSheen.x);',
      metalnessmap_fragment: '#chunk\nmetalnessFactor = vSheen.y;',
    },
  });
  const bark = change(new THREE.MeshStandardMaterial({ map: pics.bark, roughness: 0.95 }), {
    name: 'bark', uniforms: { relief: { value: pics.barkRelief } }, vertex: { ...WORLDLY, common: `${WORLDLY.common} attribute vec3 leaf; varying vec3 vLeaf;`, begin_vertex: 'vLeaf = leaf;' },
    fragment: {
      common: `varying vec3 vWorld; varying vec3 vFacing; varying vec3 vLeaf; uniform sampler2D relief; ${NOISE}`,
      map_fragment: `vec3 r = texture2D(relief, vMapUv).rgb;
        // Old plates below, grey with lichen on the weather side; higher up it is thin and the colour of foxes.
        diffuseColor.rgb = mix(texture2D(map, vMapUv).rgb * mix(0.55, 1.0, r.b), vec3(0.29, 0.135, 0.06) * (0.7 + 0.6 * soft(vWorld * 14.0)), smoothstep(0.45, 0.85, vLeaf.y) * 0.65);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.215, 0.15), 0.6 * smoothstep(0.52, 0.72, soft(vWorld * 5.0) * 0.6 + soft(vWorld * 19.0) * 0.4) * (0.4 + 0.6 * smoothstep(0.0, 1.0, vFacing.y + 0.3)));`,
      normal_fragment_maps: 'normal = normalize(normal + (normalize(cross(normal, vec3(0.0, 1.0, 0.0)) + 1e-4) * (r.r - 0.5) + vec3(0.0, r.g - 0.5, 0.0)) * 1.3);',
      aomap_fragment: 'reflectedLight.indirectDiffuse *= 0.35 + 0.65 * r.b; reflectedLight.indirectSpecular *= 0.2;',
    },
  });
  /** The same cut-outs, for the shadow they throw. */
  const shade = new THREE.MeshDepthMaterial({ map: pics.growth, alphaTest: 0.4, side: THREE.DoubleSide });
  return { rock, leaves, underCanvas, timber, smooth, bark, shade };
}
export type Matters = ReturnType<typeof matters>;
