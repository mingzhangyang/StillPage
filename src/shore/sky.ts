import * as THREE from 'three';

/*
 * The sky over the bay. Its colours are not chosen but worked out: sunlight is followed through
 * a model of the air, so that noon, a red evening, the blue hour and a moonlit night come out
 * of the height of the sun and the moon alone. The shapes of the clouds are taken from a photograph
 * and lit anew for every hour.
 */

const SUN = 20; // sunlight before it meets the air; everything else is measured by it
const MOON = 0.16;
const rad = THREE.MathUtils.degToRad;
const { clamp, lerp, smoothstep } = THREE.MathUtils;

const towards = (azimuth: number, height: number) => new THREE.Vector3(
  Math.sin(rad(azimuth)) * Math.cos(rad(height)), Math.sin(rad(height)), -Math.cos(rad(azimuth)) * Math.cos(rad(height)));

/** Both rise on the left and set on the right, over the sea and always before the reader, so that neither shines on the page. */
export function sunAt(hour: number): THREE.Vector3 {
  const t = (hour - 6.6) / 10.8;
  // Below the horizon it goes on at the pace at which it set.
  const height = t > 0 && t < 1 ? 58 * Math.sin(t * Math.PI) : -58 * Math.PI * Math.min(Math.abs(t), Math.abs(t - 1), 0.4);
  return towards(lerp(-24, 21, clamp(t, -0.1, 1.1)), height);
}
export function moonAt(hour: number): THREE.Vector3 {
  const t = (((hour - 17.6) % 24) + 24) % 24 / 12.6;
  return towards(lerp(-27, 24, Math.min(t, 1.1)), t < 1 ? 22 * Math.sin(t * Math.PI) : -20);
}

/** What the air takes from light that comes in at this height: Rayleigh, haze and ozone. */
function through(way: THREE.Vector3, from = 0): THREE.Vector3 {
  const ground = 6360;
  const at = new THREE.Vector3(0, ground + from + 0.02, 0);
  const b = at.dot(way);
  const inside = b * b - at.lengthSq() + ground * ground;
  const far = -b + Math.sqrt(b * b - at.lengthSq() + 6460 ** 2);
  const lost = new THREE.Vector3();
  const steps = 48;
  for (let i = 0; i < steps; i++) {
    const h = at.clone().addScaledVector(way, (far * (i + 0.5)) / steps).length() - ground;
    if (h < 0 && inside > 0 && way.y < -0.02) return new THREE.Vector3();
    const r = Math.exp(-Math.max(h, 0) / 8), m = Math.exp(-Math.max(h, 0) / 1.2) * 0.0052, o = Math.max(0, 1 - Math.abs(h - 25) / 15);
    lost.add(new THREE.Vector3(0.0058 * r + m + 0.00065 * o, 0.0135 * r + m + 0.00188 * o, 0.0331 * r + m + 0.000085 * o).multiplyScalar(far / steps));
  }
  return new THREE.Vector3(Math.exp(-lost.x), Math.exp(-lost.y), Math.exp(-lost.z));
}

const AIR = `
const float GROUND = 6360.0;
float leave(vec3 o, vec3 d, float r) { float b = dot(o, d); return -b + sqrt(max(b * b - dot(o, o) + r * r, 0.0)); }
vec3 lossAt(float h, out vec3 thin, out float haze) {
  thin = vec3(0.0058, 0.0135, 0.0331) * exp(-h / 8.0);
  haze = 0.0047 * exp(-h / 1.2);
  return thin + haze * 1.11 + vec3(0.00065, 0.00188, 0.000085) * max(0.0, 1.0 - abs(h - 25.0) / 15.0);
}
vec3 through(vec3 p, vec3 l) {
  float far = leave(p, l, 6460.0) / 14.0;
  vec3 lost = vec3(0.0), thin; float haze;
  for (int i = 0; i < 14; i++) lost += lossAt(max(length(p + l * far * (float(i) + 0.5)) - GROUND, 0.0), thin, haze) * far;
  // The earth is in the way, but not with a hard edge.
  float up = dot(normalize(p), l), rim = -sqrt(max(1.0 - (GROUND * GROUND) / dot(p, p), 0.0));
  return exp(-lost) * smoothstep(rim - 0.012, rim + 0.012, up);
}
vec3 skylight(vec3 d, vec3 l) {
  vec3 o = vec3(0.0, GROUND + 0.02, 0.0), seen = vec3(1.0), sum = vec3(0.0), thin; float haze;
  float far = leave(o, d, 6460.0), c = dot(d, l), before = 0.0;
  float air = 0.0597 * (1.0 + c * c);
  const float g = 0.78;
  float dust = 0.0796 * (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * c, 1.5);
  for (int i = 0; i < 30; i++) {
    float t = far * pow((float(i) + 1.0) / 30.0, 2.2), dt = t - before;
    vec3 p = o + d * (before + dt * 0.5);
    before = t;
    vec3 loss = lossAt(length(p) - GROUND, thin, haze), lit = through(p, l);
    // The last term stands for light that has been thrown about more than once.
    vec3 here = lit * (thin * air + haze * dust) + sqrt(lit) * (thin + haze) * 0.03 * smoothstep(-0.12, 0.12, l.y);
    sum += seen * here * (1.0 - exp(-loss * dt)) / loss;
    seen *= exp(-loss * dt);
  }
  return sum;
}`;

/** The clear sky by direction; the lower it is, the more room it has. Needs `uniform sampler2D clearSky`. */
export const SKY = `
uniform sampler2D clearSky;
vec3 skyTowards(vec3 d) {
  return texture2D(clearSky, vec2(atan(d.x, -d.z) * 0.15915494 + 0.5, sqrt(asin(clamp(d.y, 0.0, 1.0)) * 0.63661977))).rgb;
}
/** What the air between here and there adds and takes. */
uniform vec4 haze;
vec3 intoAir(vec3 colour, vec3 way, float far) {
  vec3 kept = exp(-far * haze.rgb);
  return colour * kept + skyTowards(normalize(vec3(way.x, max(way.y, 0.0) + 0.035 * length(way.xz), way.z))) * (1.0 - kept);
}`;

/** The whole sky, clouds and all, as a picture all round: what water and wet sand mirror. */
export const ROUND = `
uniform sampler2D wholeSky;
vec3 mirrored(vec3 d, float blur) {
  return textureLod(wholeSky, vec2(atan(d.z, d.x) * 0.15915494 + 0.5, asin(clamp(d.y, -1.0, 1.0)) * 0.31830989 + 0.5), blur).rgb;
}`;

const CLOUDS = `
uniform sampler2D clouds; uniform float drift; uniform vec3 sunWay; uniform vec3 moonWay;
uniform vec3 onClouds; uniform vec3 moonOnClouds; uniform vec3 above;
/** Puts the clouds in front of the clear sky in this direction. */
vec3 clouded(vec3 sky, vec3 d) {
  float up = sqrt(asin(clamp(d.y, 0.0, 1.0)) * 0.63661977);
  vec2 at = vec2(fract(atan(d.x, -d.z) * 0.15915494 + 0.5 + drift), clamp(up, 0.002, 0.998) * 0.5);
  float thick = textureLod(clouds, at + vec2(0.0, 0.5), 0.0).r;
  float shade = textureLod(clouds, at, 0.0).r;
  thick *= smoothstep(0.03, 0.2, up) * (1.0 - 0.75 * smoothstep(0.72, 0.9, up));
  float lit = smoothstep(0.22, 0.78, shade);
  float near = max(dot(d, sunWay), 0.0), moonNear = max(dot(d, moonWay), 0.0);
  // Thin edges let the light through when it comes from behind.
  float about = 0.0;
  for (float i = 0.0; i < 8.0; i++) about += textureLod(clouds, at + vec2(0.0, 0.5) + vec2(cos(i * 2.4), sin(i * 2.4)) * vec2(0.0022, 0.0045) * sqrt(i + 0.5), 0.0).r;
  float edge = smoothstep(1.0, 0.3, about * 0.125);
  float rim = edge * (0.2 * pow(near, 5.0) + 0.42 * pow(near, 40.0));
  vec3 cloud = onClouds * (0.035 + 0.13 * lit + rim) + above * (0.55 + 0.75 * lit)
    + moonOnClouds * (0.03 + 0.1 * lit + edge * (0.3 * pow(moonNear, 8.0) + 0.6 * pow(moonNear, 60.0)));
  // Far clouds are seen through more air.
  cloud = mix(cloud, sky, 0.62 * exp(-up * up * 14.0));
  return mix(sky, cloud, thick * 0.94);
}`;

const quad = `varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

/** What the hour does that does not follow from the sun: how hazy it is, and how much the lantern gives. */
interface Hour { haze: number; lantern: number }
const HOURS: [number, Hour][] = [
  [0, { haze: 1, lantern: 1 }],
  [5.8, { haze: 1, lantern: 1 }],
  [6.4, { haze: 1.9, lantern: 0.8 }],
  [6.8, { haze: 1.9, lantern: 0.4 }],
  [8, { haze: 1.2, lantern: 0.12 }],
  [10, { haze: 0.9, lantern: 0.1 }],
  [15, { haze: 0.9, lantern: 0.1 }],
  [16.4, { haze: 1.2, lantern: 0.2 }],
  [17.2, { haze: 1.5, lantern: 0.5 }],
  [17.7, { haze: 1.5, lantern: 0.9 }],
  [18.2, { haze: 1.2, lantern: 1 }],
  [24, { haze: 1, lantern: 1 }],
];
export function hourAt(hour: number): Hour {
  const h = ((hour % 24) + 24) % 24;
  const i = HOURS.findIndex(([at]) => at > h);
  const [[from, a], [to, b]] = [HOURS[i - 1], HOURS[i]];
  const t = smoothstep(h, from, to);
  return { haze: lerp(a.haze, b.haze, t), lantern: lerp(a.lantern, b.lantern, t) };
}

/** Eyes get used to the dark, but not altogether: how bright things look for the light that falls on them. */
const SEEN: [light: number, seen: number][] = [[0.004, 0.1], [0.02, 0.15], [0.045, 0.19], [0.2, 0.25], [0.72, 0.36], [2.5, 1.02], [6.6, 2.15], [12.5, 3.45], [18, 4.6]];
/** What an open book gets besides, from bright sand and cloth all round it, seen in the same way. There is always enough to read by. */
const PAGE: typeof SEEN = [[0.02, 0.32], [0.045, 0.36], [0.2, 0.75], [0.72, 1.35], [2.5, 2.1], [12.5, 2.5]];
function along(steps: typeof SEEN, light: number): number {
  const beyond = steps.findIndex(([l]) => l > light);
  const i = beyond < 0 ? steps.length - 1 : Math.max(1, beyond);
  const [[a, from], [b, to]] = [steps[i - 1], steps[i]];
  return from * (to / from) ** clamp(Math.log(light / a) / Math.log(b / a), 0, 1);
}

/*
 * A little more contrast and colour than AgX gives by itself. In place of the empty function that
 * three.js keeps for this, so that the library is not touched.
 */
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', `
vec3 CustomToneMapping( vec3 color ) {
  vec3 c = pow(AgXToneMapping(color), vec3(1.0 / 2.2));
  c = mix(c, c * c * (3.0 - 2.0 * c), 0.45);
  c = max(mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, 1.26), 0.0);
  return pow(c, vec3(2.2));
}`);

/** `clouds`: opacity in the upper half of the picture, shade in the lower one. */
export function heavens(renderer: THREE.WebGLRenderer, clouds: THREE.Texture, calmSky: boolean) {
  const target = (w: number, h: number, mips: boolean) => new THREE.WebGLRenderTarget(w, h, {
    type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: mips,
    minFilter: mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter, wrapS: THREE.RepeatWrapping,
  });
  const clear = target(256, 160, false);
  const whole = target(1024, 512, true);
  whole.texture.mapping = THREE.EquirectangularReflectionMapping;
  clouds.wrapS = THREE.RepeatWrapping;
  clouds.generateMipmaps = false;
  clouds.minFilter = THREE.LinearFilter;

  /** Shared by every material out here. */
  const now = {
    clock: { value: 0 },
    clearSky: { value: clear.texture },
    wholeSky: { value: whole.texture },
    sunWay: { value: new THREE.Vector3() },
    moonWay: { value: new THREE.Vector3() },
    /** The stronger of the two lights, as it arrives. */
    lightWay: { value: new THREE.Vector3(0, 1, 0) },
    light: { value: new THREE.Vector3() },
    /** Light from all of the sky together on level ground. */
    skyLight: { value: new THREE.Vector3() },
    pageLight: { value: new THREE.Vector3() },
    haze: { value: new THREE.Vector4() },
    night: { value: 0 },
  };
  const own = {
    clouds: { value: clouds }, drift: { value: 0.03 }, onClouds: { value: new THREE.Vector3() }, moonOnClouds: { value: new THREE.Vector3() },
    above: { value: new THREE.Vector3() }, moonShare: { value: 0 }, tint: { value: new THREE.Vector3(1, 1, 1) }, sunShare: { value: SUN }, sand: { value: new THREE.Vector3() }, sea: { value: new THREE.Vector3() },
  };
  const uniforms = { ...now, ...own };

  const pass = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  pass.frustumCulled = false;
  const camera = new THREE.Camera();
  const air = new THREE.ShaderMaterial({
    uniforms, vertexShader: quad, depthTest: false, depthWrite: false,
    fragmentShader: `varying vec2 at; uniform vec3 sunWay; uniform vec3 moonWay; uniform float sunShare; uniform float moonShare; uniform vec3 tint; ${AIR}
      void main() {
        float a = (at.x - 0.5) * 6.2831853, h = at.y * at.y * 1.5707963;
        vec3 d = vec3(sin(a) * cos(h), sin(h), -cos(a) * cos(h));
        vec3 l = skylight(d, sunWay) * sunShare * tint;
        if (moonShare > 0.0) l += skylight(d, moonWay) * moonShare * vec3(0.5, 0.85, 1.35);
        // After sunset the whole vault goes on glowing, long after the sun has left the air one looks through.
        float set = sunWay.y, low = exp(-h * 4.5), side = 0.5 + 0.5 * dot(normalize(d.xz + 0.0001), normalize(sunWay.xz));
        float glow = exp(-pow(max(-set, 0.0) / 0.13, 1.35)) * smoothstep(0.1, -0.03, set);
        l += 0.075 * glow * (vec3(0.19, 0.35, 0.92) * (0.55 + 0.6 * low) + mix(vec3(1.0, 0.44, 0.22), vec3(0.72, 0.40, 0.58), smoothstep(0.0, 0.3, h)) * low * side * side * 1.5);
        gl_FragColor = vec4(l + vec3(0.0008, 0.0014, 0.0029), 1.0);
      }`,
  });
  const round = new THREE.ShaderMaterial({
    uniforms, vertexShader: quad, depthTest: false, depthWrite: false,
    fragmentShader: `varying vec2 at; uniform vec3 sand; uniform vec3 sea; ${SKY} ${CLOUDS}
      void main() {
        float a = (at.x - 0.5) * 6.2831853, h = (at.y - 0.5) * 3.1415927;
        vec3 d = vec3(cos(a) * cos(h), sin(h), sin(a) * cos(h));
        vec3 low = normalize(vec3(d.x, max(d.y, 0.004), d.z));
        vec3 l = clouded(skyTowards(low), low);
        // Below the horizon lie the sea before us and the sand under us.
        vec3 under = mix(sand, sea, smoothstep(0.15, 0.4, -d.z) * smoothstep(-0.55, -0.12, d.y));
        gl_FragColor = vec4(mix(under, l, smoothstep(-0.03, 0.0, d.y)), 1.0);
      }`,
  });
  const run = (material: THREE.ShaderMaterial, into: THREE.WebGLRenderTarget) => {
    const before = renderer.getRenderTarget();
    pass.material = material;
    renderer.setRenderTarget(into);
    renderer.render(pass, camera);
    renderer.setRenderTarget(before);
  };

  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), new THREE.ShaderMaterial({
    uniforms, side: THREE.BackSide, depthWrite: false,
    vertexShader: `varying vec3 d; void main() { d = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: `varying vec3 d; uniform float night; uniform float clock; ${SKY} ${CLOUDS}
      float rnd(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
      float soft(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(rnd(i), rnd(i + vec3(1,0,0)), f.x), mix(rnd(i + vec3(0,1,0)), rnd(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(rnd(i + vec3(0,0,1)), rnd(i + vec3(1,0,1)), f.x), mix(rnd(i + vec3(0,1,1)), rnd(i + vec3(1,1,1)), f.x), f.y), f.z); }
      vec3 stars(vec3 v) {
        vec3 sum = vec3(0.0);
        for (int k = 0; k < 2; k++) {
          float fine = k == 0 ? 74.0 : 150.0;
          vec3 q = v * fine, i = floor(q);
          float r = rnd(i + float(k) * 71.0);
          if (r < (k == 0 ? 0.045 : 0.07)) {
            vec3 c = normalize(i + 0.5 + 0.55 * (vec3(rnd(i + 11.0), rnd(i + 23.0), rnd(i + 37.0)) - 0.5));
            float off = length(cross(c, v)) * fine, bright = pow(rnd(i + 5.0), 5.0);
            float beat = 0.75 + 0.25 * sin(clock * (2.0 + 4.0 * rnd(i + 3.0)) + r * 900.0);
            sum += mix(vec3(1.0, 0.82, 0.62), vec3(0.7, 0.84, 1.0), rnd(i + 9.0)) * exp(-off * off * (k == 0 ? 170.0 : 60.0)) * (0.05 + bright) * beat * (k == 0 ? 1.0 : 0.4);
          }
        }
        // The Milky Way.
        vec3 pole = normalize(vec3(0.62, 0.42, 0.66));
        float across = dot(v, pole);
        float dust = soft(v * 7.0) * 0.6 + soft(v * 17.0) * 0.4;
        sum += vec3(0.6, 0.66, 0.85) * exp(-across * across * 26.0) * smoothstep(0.25, 0.85, dust) * 0.045;
        return sum;
      }
      void main() {
        vec3 v = normalize(d);
        vec3 l = skyTowards(v);
        float up = smoothstep(0.0, 0.16, v.y);
        if (night > 0.0 && v.y > 0.0) l += stars(v) * night * up * 0.11;
        // The sun is a little larger than life, and so is the moon.
        float sun = acos(clamp(dot(v, sunWay), -1.0, 1.0));
        l += onClouds * (26.0 * smoothstep(0.0076, 0.0058, sun) + 1.6 * exp(-sun * 60.0) + 0.16 * exp(-sun * 11.0));
        float moon = acos(clamp(dot(v, moonWay), -1.0, 1.0));
        if (moon < 0.03) {
          vec3 right = normalize(cross(moonWay, vec3(0.0, 1.0, 0.0)));
          vec2 on = vec2(dot(v, right), dot(v, cross(right, moonWay))) / 0.0125;
          float seas = soft(vec3(on * 2.1 + 4.0, 1.0)) * 0.6 + soft(vec3(on * 5.0, 2.0)) * 0.4;
          l = mix(l, moonOnClouds * mix(3.4, 1.7, smoothstep(0.42, 0.72, seas)), smoothstep(1.0, 0.93, length(on)));
        }
        l = clouded(l, normalize(vec3(v.x, max(v.y, 0.0), v.z)));
        gl_FragColor = vec4(l, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        // Too smooth for eight bits.
        gl_FragColor.rgb += (rnd(vec3(gl_FragCoord.xy, 1.0)) - 0.5) / 255.0;
      }`,
  }));
  dome.frustumCulled = false;
  dome.renderOrder = 5;

  const pmrem = new THREE.PMREMGenerator(renderer);
  let around: THREE.WebGLRenderTarget | null = null;
  let exposure = 1;

  return {
    dome, now,
    /** How the camera must see it. */
    get exposure() { return exposure; },
    /** The sky of an hour. */
    set(hour: number): void {
      const sun = sunAt(hour), moon = moonAt(hour);
      const dark = 1 - smoothstep(sun.y, -0.2, -0.06);
      now.sunWay.value.copy(sun);
      now.moonWay.value.copy(moon);
      now.night.value = 1 - smoothstep(sun.y, -0.24, -0.1);
      own.moonShare.value = dark * MOON;
      const sunlight = through(sun).multiplyScalar(SUN * smoothstep(sun.y, -0.012, 0.012));
      // Eyes used to the dark see little red.
      const moonlight = through(moon).multiply(new THREE.Vector3(0.62, 0.95, 1.45)).multiplyScalar(MOON * dark * smoothstep(moon.y, 0, 0.05));
      // A low sun reddens dust and salt that the model knows nothing of; and the eye takes some of the orange back.
      const low = smoothstep(sun.y, -0.2, -0.02) * (1 - smoothstep(sun.y, 0.06, 0.3));
      own.tint.value.set(1 + 0.1 * low, 1 - 0.09 * low, 1 + 0.2 * low);
      const grey = (sunlight.x + sunlight.y + sunlight.z) / 3;
      sunlight.lerp(new THREE.Vector3(grey, grey * 0.94, grey * 0.9), 0.46 * low);
      const byDay = sunlight.length() > moonlight.length();
      now.lightWay.value.copy(byDay ? sun : moon);
      now.light.value.copy(byDay ? sunlight : moonlight);
      // High up, the sun is still there when it has set down here.
      own.onClouds.value.copy(through(sun, 4)).multiplyScalar(SUN * smoothstep(sun.y, -0.075, 0.0));
      own.moonOnClouds.value.copy(moonlight);
      const { haze } = hourAt(hour);
      now.haze.value.set(0.00006 + 0.00011 * haze, 0.00009 + 0.00012 * haze, 0.00014 + 0.00013 * haze, 0);
      run(air, clear);

      // How much light that is altogether, from a handful of directions.
      const pixels = new Uint16Array(256 * 160 * 4);
      renderer.readRenderTargetPixels(clear, 0, 0, 256, 160, pixels);
      const total = new THREE.Vector3();
      const overhead = new THREE.Vector3();
      let share = 0;
      for (let y = 4; y < 160; y += 12) for (let x = 0; x < 256; x += 16) {
        const v = (y + 0.5) / 160, h = v * v * 1.5708, part = Math.sin(h) * Math.cos(h) * v;
        const [r, g, b] = [0, 1, 2].map((c) => THREE.DataUtils.fromHalfFloat(pixels[(y * 256 + x) * 4 + c]));
        total.add(new THREE.Vector3(r, g, b).multiplyScalar(part));
        share += part;
      }
      overhead.copy(total).divideScalar(share);
      now.skyLight.value.copy(overhead).multiplyScalar(Math.PI);
      own.above.value.copy(overhead);
      const bright = ({ x, y, z }: THREE.Vector3) => 0.21 * x + 0.72 * y + 0.07 * z;
      const falls = now.light.value.clone().multiplyScalar(Math.max(now.lightWay.value.y, 0)).add(now.skyLight.value);
      const much = bright(falls);
      exposure = Math.min(7, along(SEEN, much) / much);
      now.pageLight.value.set(1, 0.97, 0.9).lerp(falls.divideScalar(much), much < 0.1 ? 0.42 : 0.24).multiplyScalar(along(PAGE, much) / exposure);
      const level = now.light.value.clone().multiplyScalar(Math.max(now.lightWay.value.y, 0)).add(now.skyLight.value).divideScalar(Math.PI);
      own.sand.value.set(0.5, 0.42, 0.32).multiply(level);
      own.sea.value.set(0.02, 0.07, 0.085).multiply(level).addScaledVector(overhead, 0.12);
      run(round, whole);
    },
    /** What falls on everything from all round. */
    around(): THREE.Texture {
      const old = around;
      around = pmrem.fromEquirectangular(whole.texture);
      old?.dispose();
      return around.texture;
    },
    /** Clouds move on; what mirrors them follows now and then. */
    mirror(): void { run(round, whole); },
    move(clock: number): void {
      if (!calmSky) own.drift.value = 0.03 + clock * 0.000011;
    },
  };
}
