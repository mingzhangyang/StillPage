import * as THREE from 'three';
import { SKYLIGHT, through } from '../room/atmosphere';
import { paint, sheet } from '../room/sheet';
import { dayAt, hourAt, moonAt, nightAt, sunAt } from './hours';

/*
 * The light on the summit. As on the beach, the colours are worked out, not chosen: sunlight is
 * followed through a model of the air, up here where there is only two thirds of it left. The sky
 * is painted together with the mountains that stand against it (see range.ts).
 */
const SUN = 5; // sunlight before it meets the air; everything else is measured by it
const MOON = 0.042;
/** How high the reader sits, for the light, and how high the snow peaks are, in kilometres. The clouds breathe out some haze: it is as if one were not quite so high up. */
const HERE = 2.6, PEAKS = 5.6;
const { smoothstep } = THREE.MathUtils;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/** The clear sky by direction; the lower it is, the more room it has. And what the air between here and there adds and takes. */
export const SKY = /* glsl */`
uniform sampler2D clearSky; uniform vec4 thick;
vec3 skyTowards(vec3 d) { return textureLod(clearSky, vec2(atan(d.x, -d.z) * 0.15915494 + 0.5, sqrt(asin(clamp(d.y, 0.0, 1.0)) * 0.63661977)), 0.0).rgb; }
vec3 intoAir(vec3 colour, vec3 way, float far) {
  vec3 kept = exp(-far * thick.rgb);
  return colour * kept + skyTowards(normalize(vec3(way.x, max(way.y, 0.0) + 0.03, way.z))) * (1.0 - kept);
}`;

export function heavens(renderer: THREE.WebGLRenderer) {
  const target = (w: number, h: number) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping });
  const [W, H] = [256, 160];
  const clear = target(W, H), whole = target(512, 256);
  whole.texture.mapping = THREE.EquirectangularReflectionMapping;

  /** Shared by everything that is lit up here. */
  const now = {
    clock: { value: 0 },
    clearSky: { value: clear.texture },
    sunWay: { value: V() }, moonWay: { value: V() },
    /** The stronger of the two lights: from where, as it arrives here, and as it falls on the peaks. */
    lightWay: { value: V(0, 1) }, sunLight: { value: V() }, highLight: { value: V() },
    /** How far that light is on its way, from rising (0) to setting (1). */
    passed: { value: 0 },
    /** Light from all of the sky together on level ground. */
    skyLight: { value: V() },
    /** What the air takes, by the metre. */
    thick: { value: new THREE.Vector4() },
    night: { value: 0 }, lamps: { value: 0 },
    /** How high the clouds stand below us, in metres. */
    level: { value: -170 },
  };
  const own = { sunShare: { value: SUN }, moonShare: { value: 0 }, tint: { value: V(1, 1, 1) }, cloud: { value: V() } };
  const air = sheet({
    uniforms: { ...now, ...own },
    fragmentShader: /* glsl */`
      in vec2 vUv; out vec4 colour; uniform vec3 sunWay, moonWay, tint; uniform float sunShare, moonShare; ${SKYLIGHT}
      void main() {
        float a = (vUv.x - 0.5) * 6.2831853, h = vUv.y * vUv.y * 1.5707963;
        vec3 d = vec3(sin(a) * cos(h), sin(h), -cos(a) * cos(h));
        vec3 l = skylight(d, sunWay, ${HERE}) * sunShare * tint;
        if (moonShare > 0.0) l += skylight(d, moonWay, ${HERE}) * moonShare * vec3(0.5, 0.85, 1.35);
        // After sunset, and before sunrise, the whole vault glows, long before the sun reaches the air one looks through;
        // and opposite, over the shadow of the earth, there is a belt of rose.
        float set = sunWay.y, low = exp(-h * 4.5), side = 0.5 + 0.5 * dot(normalize(d.xz + 0.0001), normalize(sunWay.xz));
        float glow = exp(-pow(max(-set, 0.0) / 0.13, 1.35)) * smoothstep(0.12, -0.03, set);
        l += sunShare * 0.00375 * glow * (vec3(0.19, 0.35, 0.92) * (0.55 + 0.6 * low)
          + mix(vec3(1.0, 0.42, 0.2), vec3(0.72, 0.40, 0.58), smoothstep(0.0, 0.3, h)) * low * side * side * 1.6
          + vec3(0.85, 0.42, 0.52) * exp(-pow((h - 0.16) / 0.09, 2.0)) * (1.0 - side) * (1.0 - side) * 0.9);
        colour = vec4(l + sunShare * vec3(0.00004, 0.00007, 0.000145), 1.0);
      }`,
  });
  /** All round as a picture, for what mirrors it: above the sky, below the clouds. */
  const round = sheet({
    uniforms: { ...now, ...own },
    fragmentShader: /* glsl */`
      in vec2 vUv; out vec4 colour; uniform vec3 cloud; ${SKY}
      void main() {
        float a = (vUv.x - 0.5) * 6.2831853, h = (vUv.y - 0.5) * 3.1415927;
        vec3 d = vec3(cos(a) * cos(h), sin(h), sin(a) * cos(h));
        colour = vec4(mix(cloud, skyTowards(vec3(d.x, max(d.y, 0.004), d.z)), smoothstep(-0.05, 0.02, d.y)), 1.0);
      }`,
  });
  const pmrem = new THREE.PMREMGenerator(renderer);
  let around: THREE.WebGLRenderTarget | null = null;

  return {
    now, cloud: own.cloud,
    /** Before the hour is set: which one it is, for all that is not worked out. */
    set(hour: number): void {
      const sun = sunAt(hour), moon = moonAt(hour);
      const dark = 1 - smoothstep(sun.y, -0.2, -0.06);
      now.sunWay.value.copy(sun);
      now.moonWay.value.copy(moon);
      now.night.value = 1 - smoothstep(sun.y, -0.26, -0.1);
      own.moonShare.value = dark * MOON;
      // A low sun reddens dust that the model knows nothing of; and the eye takes some of the orange back.
      const low = smoothstep(sun.y, -0.2, -0.02) * (1 - smoothstep(sun.y, 0.08, 0.32));
      own.tint.value.set(1 + 0.1 * low, 1 - 0.07 * low, 1 + 0.16 * low);
      const sunlight = (high: number, grey: number) => {
        const l = through(sun, high).multiplyScalar(SUN * smoothstep(sun.y, -0.02, 0.02));
        const g = (l.x + l.y + l.z) / 3;
        return l.lerp(V(g, g * 0.94, g * 0.88), grey * low);
      };
      // Eyes used to the dark see little red.
      const moonlight = through(moon, HERE).multiply(V(0.62, 0.95, 1.45)).multiplyScalar(MOON * dark * smoothstep(moon.y, 0, 0.06));
      const day = sunlight(HERE, 0.2), byDay = day.length() > moonlight.length();
      now.lightWay.value.copy(byDay ? sun : moon);
      now.sunLight.value.copy(byDay ? day : moonlight);
      now.highLight.value.copy(byDay ? sunlight(PEAKS, 0) : moonlight);
      now.passed.value = THREE.MathUtils.clamp(byDay ? dayAt(hour) : nightAt(hour), -0.2, 1.2);
      const { haze, lamps } = hourAt(hour);
      now.lamps.value = lamps;
      now.thick.value.set(3.7e-6 + 5.5e-6 * haze, 8.7e-6 + 5.6e-6 * haze, 21e-6 + 6e-6 * haze, 0);
      paint(renderer, air, clear);

      // How much light that is altogether, from a handful of directions.
      const pixels = new Uint16Array(W * H * 4);
      renderer.readRenderTargetPixels(clear, 0, 0, W, H, pixels);
      const total = V();
      let share = 0;
      for (let y = 4; y < H; y += 12) for (let x = 0; x < W; x += 16) {
        const v = (y + 0.5) / H, h = v * v * 1.5708, part = Math.sin(h) * Math.cos(h) * v, at = (y * W + x) * 4;
        total.addScaledVector(V(...([0, 1, 2] as const).map((c) => THREE.DataUtils.fromHalfFloat(pixels[at + c])) as [number, number, number]), part);
        share += part;
      }
      now.skyLight.value.copy(total).multiplyScalar(Math.PI / share);
      own.cloud.value.copy(now.sunLight.value).multiplyScalar(Math.max(0.12, now.lightWay.value.y) * 0.8).add(now.skyLight.value).multiplyScalar(0.8 / Math.PI);
      paint(renderer, round, whole);
    },
    /** What falls on everything from all round. */
    around(): THREE.Texture {
      const old = around;
      around = pmrem.fromEquirectangular(whole.texture);
      old?.dispose();
      return around.texture;
    },
  };
}
export type Heavens = ReturnType<typeof heavens>;
