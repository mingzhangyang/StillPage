import * as THREE from 'three';
import type { Veil } from '../room/picture';
import { paint, sheet, warmSheets } from '../room/sheet';
import { LOWLAND } from './range';
import type { Heavens } from './sky';
import { SKY } from './sky';

/*
 * The sea of clouds. It is drawn on maps first, which have the reader in the middle and get coarser
 * outwards, as the eye does: how high the clouds stand, which of them lie in the shade of others or
 * of the mountains, and how much light falls on each. The first map goes all round; the second only
 * as far as one can see at the moment, but in every detail. Then the eye is followed out over them,
 * and into them, step by step.
 */
export const NEAR = 40, OUT = 70000;
/** Metres by which the earth falls away: this times the distance squared. The air bends the light a little after it. */
const FALL = 1 / (2 * 6371000 * (7 / 6));

/** The floor of the valleys, in metres below the terrace. */
const FLOOR = -440;

/**
 * Cloud displacement in metres. Integrate the varying wind analytically so
 * slow frames and pauses do not change the path. The last two components are
 * bounded crosswind shear and lift for the smaller curls.
 */
export function cloudDrift(t: number, out: THREE.Vector4): void {
  out.set(
    3.4 * t + 8 * Math.sin(t * 0.078) + 1.1 * Math.sin(t * 0.31),
    1.1 * t + 4.5 * Math.sin(t * 0.11),
    6 * Math.sin(t * 0.16) + 1.7 * Math.sin(t * 0.39),
    3.8 * Math.sin(t * 0.19) + 0.9 * Math.sin(t * 0.42),
  );
}

/** Everything on a map is `u` across, all round or as far as one sees, and `v` outwards. */
const MAPS = /* glsl */`
const float NEAR = ${NEAR.toFixed(1)}, SPAN = ${Math.log(OUT / NEAR).toFixed(6)};
uniform vec2 eyeOn, shadeOrigin;
float outwards(float r) { return log(max(r, NEAR) / NEAR) / SPAN; }
vec2 onRound(vec2 p) { p -= shadeOrigin; return vec2(atan(p.x, -p.y) * 0.15915494 + 0.5, outwards(length(p))); }
`;

/** How high the clouds stand over a place, in metres; `blur`: how many metres a dot of the map measures there. */
const SWELL = /* glsl */`
uniform sampler2D wool; uniform float level, swell; uniform vec4 drift;
const float FLOOR = ${FLOOR.toFixed(1)};
const mat2 TURN = mat2(0.8, 0.6, -0.6, 0.8);
float wooll(vec2 p, float tile, float blur, int kind) { return textureLod(wool, p / tile, log2(max(blur * 1024.0 / tile, 1.0)))[kind]; }
/** The land under them: wooded ridges with valleys in between. The highest look out of the clouds, like islands. x: how high; y: how near to a ridge that does. */
float isle(vec2 p, vec4 at, float way) { p -= at.xy; p = vec2(cos(way) * p.x + sin(way) * p.y, cos(way) * p.y - sin(way) * p.x) / at.zw; return exp(-p.x * p.x - 1.5 * sqrt(p.y * p.y + 0.02) + 0.21); }
vec2 soilAt(vec2 p, float blur) {
  float r = length(p);
  vec2 bent = p + 420.0 * (vec2(wooll(p, 4100.0, blur, 1), wooll(TURN * p + 900.0, 4100.0, blur, 1)) - 0.53) * 2.0;
  float isles = max(max(isle(bent, vec4(-900.0, -2900.0, 1000.0, 330.0), 0.5), 1.1 * isle(bent, vec4(1750.0, -4300.0, 1500.0, 430.0), -0.42)), max(1.1 * isle(bent, vec4(-3900.0, -6900.0, 2300.0, 560.0), 0.25), 1.2 * isle(bent, vec4(1300.0, -9800.0, 2900.0, 700.0), -0.2)));
  isles = max(1.08 * isles, max(max(1.2 * isle(bent, vec4(7400.0, -9200.0, 3000.0, 700.0), -0.7), isle(bent, vec4(3600.0, -1300.0, 1500.0, 420.0), -1.1)), max(isle(bent, vec4(-3700.0, 900.0, 1700.0, 450.0), 1.2), isle(bent, vec4(900.0, 4300.0, 1900.0, 480.0), 0.2))));
  float main = 1.0 - min(abs(wooll(TURN * p + 5000.0, 13000.0, blur, 1) - 0.53) / 0.2, 1.0), side = 1.0 - min(abs(wooll(p + 1700.0, 3300.0, blur, 1) - 0.52) / 0.2, 1.0), small = 1.0 - min(abs(wooll(TURN * p + 300.0, 1300.0, blur, 1) - 0.53) / 0.2, 1.0);
  isles *= 0.62 + 0.42 * smoothstep(0.32, 0.74, wooll(p + 2200.0, 5200.0, blur, 1));
  float h = (main * 110.0 + side * 80.0 * (0.4 + main) + small * 40.0) * smoothstep(200.0, 1100.0, r) * (1.0 - 0.75 * smoothstep(17000.0, 30000.0, r)) + isles * (225.0 + side * 130.0 + small * 90.0);
  // The reader's own mountain goes down among them.
  return vec2(max(FLOOR + h - 0.5 * max(h - 370.0, 0.0), -20.0 - r * 1.05), isles);
}
/** x: the height; y: whether that is up on a dome or down in a furrow; z: how far they close there. */
vec3 topAt(vec2 p, float blur, bool fine) {
  // Rotate the noise coordinates *after* advection. All scales travel down
  // the valley together, with faster wisps peeling away from the domes.
  vec2 wind = drift.xy, shear = vec2(-0.31, 0.95) * drift.z;
  float r = length(p);
  float broad = wooll(TURN * (p + wind * 0.6), 23000.0, blur, 1), lie = wooll(p + wind * 0.8 + 900.0, 8200.0, blur, 1);
  float h = (broad - 0.53) * 130.0 + (lie - 0.53) * 80.0;
  // Here it is heaped up, there drawn out smooth.
  float heaped = smoothstep(0.52, 0.72, wooll(TURN * (p + wind * 0.7) + 4000.0, 15500.0, blur, 3) * 0.5 + broad * 0.5);
  float big = wooll(p + wind, 5600.0, blur, 0) - 0.74, mid = wooll(TURN * (p + wind * 1.12 + shear * 0.4), 1900.0, blur, 0) - 0.74;
  h += big * mix(48.0, 185.0, heaped) + mid * mix(12.0, 78.0, heaped) * (0.9 + big);
  float crest = big * 0.75 + mid * mix(0.5, 0.85, heaped), ragged = 0.0;
  if (fine) {
    float small = wooll(p + wind * 1.23 + shear, 1500.0, blur, 2) - 0.74, least = wooll(TURN * (p + wind * 1.37 + shear * (1.3 + mid)), 420.0, blur, 2) - 0.74;
    float lively = mix(0.14, 0.8, heaped) * (0.75 + big);
    h += (small * 32.0 + least * 13.0) * lively;
    crest += (small * 0.75 + least * 0.45) * lively * 1.2; ragged = small + least * 0.7;
  }
  // Close to the summit they keep lower.
  h = swell * h * mix(0.45, 1.0, smoothstep(250.0, 2600.0, r)) - 26.0 * (1.0 - smoothstep(200.0, 900.0, r));
  // They do not close everywhere: along the ridges they get thin and break up, and one sees down into the valleys. Farther out the gaps are wider, or the nearer clouds would hide them; where the mountains begin there are none.
  float isles = soilAt(p, blur).y;
  float close = mix(wooll(TURN * (p + wind * 0.5) + 11000.0, 10500.0, blur, 1) * 0.42 + wooll(p + wind * 0.75 + 2600.0, 5200.0, blur, 3) * 0.58, wooll(p + wind * 0.6 + 7000.0, 34000.0, blur, 1), 0.4 * smoothstep(2500.0, 9000.0, r));
  close += 0.2 * smoothstep(3300.0, 6800.0, r) + 0.12 * smoothstep(6500.0, 10500.0, r) - 0.1 * smoothstep(0.03, 0.5, isles) + big * 0.12;
  // Before the terrace the wind keeps some of them open: long ones, that lead away from the reader, or one would only see the clouds behind.
  close -= 0.125 * max(max(isle(p, vec4(-300.0, -1050.0, 560.0, 210.0), 1.05), isle(p, vec4(430.0, -1500.0, 720.0, 230.0), -1.0)), max(isle(p, vec4(-1250.0, -2000.0, 900.0, 300.0), 0.8), isle(p, vec4(1500.0, -2300.0, 900.0, 300.0), -0.75)));
  float cover = smoothstep(0.51, 0.645, close + ragged * 0.1 * smoothstep(1500.0, 5000.0, r));
  return vec3(level + h * (0.4 + 0.6 * cover) - 52.0 * (1.0 - smoothstep(0.46, 0.66, close)), crest, cover);
}`;

export interface Sea { hours: THREE.Texture }

export function clouds(renderer: THREE.WebGLRenderer, sky: Heavens, maps: { wool: THREE.Texture; fleece: THREE.Texture; sea: THREE.Texture }, small: boolean) {
  const { now } = sky;
  const map = (w: number, h: number, round: boolean) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: round ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping });
  const ROUND: [number, number] = [1024, 384], VIEW: [number, number] = small ? [768, 448] : [1280, 640];
  const lie = map(...ROUND, true), shade = map(...ROUND, true), view = map(...VIEW, false), soil = map(...VIEW, false);
  const own = {
    wool: { value: maps.wool }, fleece: { value: maps.fleece }, land: { value: maps.sea },
    drift: { value: new THREE.Vector4() }, shadeOrigin: { value: new THREE.Vector2() },
    level: now.level, swell: { value: 1 }, eyeOn: { value: new THREE.Vector2() },
    lie: { value: lie.texture }, shade: { value: shade.texture }, view: { value: view.texture }, soil: { value: soil.texture },
    /** What the second map shows: the direction of its middle, and how far to either side it goes. */
    wedge: { value: new THREE.Vector2(0, Math.PI) },
  };
  const uniforms = { ...now, ...own };

  const heights = sheet({
    uniforms,
    fragmentShader: /* glsl */`
      in vec2 vUv; out vec4 colour; ${MAPS}${SWELL}
      void main() {
        float a = (vUv.x - 0.5) * 6.2831853, r = NEAR * exp(vUv.y * SPAN);
        colour = vec4(topAt(eyeOn + vec2(sin(a), -cos(a)) * r, r * 0.012, false), 1.0);
      }`,
  });
  /** Red: how high the shade reaches; green: how much of the sun the mountains leave; blue: how high the clouds round about stand; alpha: glow of towns below. */
  const shades = sheet({
    uniforms,
    fragmentShader: /* glsl */`
      in vec2 vUv; out vec4 colour; ${MAPS} uniform sampler2D lie, land; uniform vec3 lightWay; uniform float passed;
      void main() {
        float a = (vUv.x - 0.5) * 6.2831853, r = NEAR * exp(vUv.y * SPAN);
        vec2 p = eyeOn + vec2(sin(a), -cos(a)) * r;
        float here = textureLod(lie, vUv, 0.0).r, flat0 = length(lightWay.xz), rise = lightWay.y / flat0; vec2 to = lightWay.xz / flat0;
        float dark = -9999.0, s = max(30.0, r * 0.02);
        for (int i = 0; i < 18; i++) {
          vec2 q = p + to * s;
          dark = max(dark, textureLod(lie, onRound(q), 0.0).r - s * rise);
          s *= 1.33; 
        }
        /* The mountains throw their own, far out over the clouds; so does the one the reader sits on. */
        vec3 l = textureLod(land, vec2(vUv.x, vUv.y), 0.0).rgb;
        float lit = smoothstep(l.r - 0.02, l.r + 0.02, passed) * (1.0 - smoothstep(l.b - 0.02, l.b + 0.02, passed));
        float under = 9999.0; s = 12.0;
        for (int i = 0; i < 20; i++) { vec2 q = p + to * s; under = min(under, here + s * rise + length(q) * 1.05 + 6.0); s *= 1.2; }
        lit *= smoothstep(-24.0, 24.0, under);
        float round0 = 0.0;
        for (int i = 0; i < 8; i++) { float t = float(i) * 0.785398; round0 += textureLod(lie, onRound(p + vec2(cos(t), sin(t)) * max(210.0, r * 0.035)), 0.0).r; }
        /* A few towns lie down there; by night the clouds glow over them. */
        vec4 t0 = vec4(-2600.0, -3900.0, 900.0, 0.7), t1 = vec4(6100.0, -5200.0, 1200.0, 0.5), t2 = vec4(-700.0, -1750.0, 330.0, 0.4), t3 = vec4(9000.0, 6000.0, 2600.0, 0.9), t4 = vec4(560.0, -1250.0, 300.0, 0.6);
        float glow = 0.0;
        #define TOWN(t) glow += t.w * exp(-dot(p - t.xy, p - t.xy) / (t.z * t.z));
        TOWN(t0) TOWN(t1) TOWN(t2) TOWN(t3) TOWN(t4)
        colour = vec4(dark, lit, round0 / 8.0, glow);
      }`,
  });
  /** Red: how high the clouds are, with all their detail; green: how much sun, blue: how much sky they get; alpha: how far they close. */
  const sight = sheet({
    uniforms,
    fragmentShader: /* glsl */`
      in vec2 vUv; out vec4 colour; ${MAPS}${SWELL} uniform sampler2D lie, shade; uniform vec3 lightWay; uniform vec2 wedge;
      void main() {
        float a = wedge.x + (vUv.x - 0.5) * 2.0 * wedge.y, r = NEAR * exp(vUv.y * SPAN);
        vec2 p = eyeOn + vec2(sin(a), -cos(a)) * r;
        float dot0 = max(r * 2.0 * wedge.y / ${VIEW[0].toFixed(1)}, r * SPAN / ${VIEW[1].toFixed(1)} * 0.6), e = max(7.0, dot0);
        vec3 top = topAt(p, dot0, true); float h = top.x;
        vec2 slope = vec2(topAt(p + vec2(e, 0.0), dot0, true).x, topAt(p + vec2(0.0, e), dot0, true).x) - h;
        vec3 n = normalize(vec3(-slope.x, e, -slope.y));
        vec4 s = textureLod(shade, onRound(p), 0.0);
        float soft = 9.0 + r * 0.0022;
        float lit = s.g * smoothstep(-soft, soft, h - s.r - 4.0);
        // Light goes into a cloud and comes out of it round the corner.
        float falls = dot(n, lightWay), sun = lit * (0.5 * smoothstep(-0.35, 1.0, falls) + 0.62 * max(falls, 0.0));
        float open = clamp(0.62 + (h - s.b) / 95.0 * 0.5, 0.2, 1.0) * (0.62 + 0.38 * n.y) * clamp(0.96 + top.y * 1.1, 0.3, 1.12);
        sun *= clamp(0.97 + top.y * 0.7, 0.45, 1.1);
        colour = vec4(h, sun, mix(0.95, open, top.z), top.z);
      }`,
  });

  /** The land likewise. Red: how high it is; green: how much sun, blue: how much sky it gets; alpha: what grows there. */
  const earth = sheet({
    uniforms,
    fragmentShader: /* glsl */`
      in vec2 vUv; out vec4 colour; ${MAPS}${SWELL} uniform sampler2D shade; uniform vec3 lightWay; uniform vec2 wedge;
      void main() {
        float a = wedge.x + (vUv.x - 0.5) * 2.0 * wedge.y, r = NEAR * exp(vUv.y * SPAN);
        vec2 p = eyeOn + vec2(sin(a), -cos(a)) * r;
        float dot0 = max(r * 2.0 * wedge.y / ${VIEW[0].toFixed(1)}, r * SPAN / ${VIEW[1].toFixed(1)} * 0.6), e = max(12.0, dot0);
        float h = soilAt(p, dot0).x;
        vec3 n = normalize(vec3(h - soilAt(p + vec2(e, 0.0), dot0).x, e * 0.42, h - soilAt(p + vec2(0.0, e), dot0).x));
        vec4 s = textureLod(shade, onRound(p), 0.0);
        colour = vec4(h, s.g * max(dot(n, lightWay), 0.0), 0.45 + 0.55 * n.y, wooll(p, 700.0, dot0, 3) * 0.6 + wooll(TURN * p, 160.0, dot0, 2) * 0.4);
      }`,
  });

  const STEPS = small ? 48 : 66;
  const veil: Veil = {
    uniforms, spread: 1, crisp: true, edges: true,
    code: /* glsl */`
      ${MAPS}${SKY}
      uniform sampler2D view, shade, soil; uniform highp sampler3D fleece; uniform vec2 wedge; uniform vec4 drift; uniform float level, swell, lamps, night; uniform vec3 lightWay, sunLight, skyLight;
      const float FALL = ${FALL.toExponential(6)}, FLOOR = ${FLOOR.toFixed(1)};
      ${LOWLAND}
      float aside, forward, rim; vec3 glory; // of the way one looks along
      float azimuth;
      float glowAt(float r) { return lamps > 0.0 ? textureLod(shade, vec2(azimuth * 0.15915494 + 0.5, outwards(r)), 0.0).a : 0.0; }
      /** What there is \`t\` metres along the way: how far above the clouds, and the land, one is, what light comes from them, and how thick they are. */
      vec4 cloudAt(vec3 d, float t, float flat0, out float above, out float loose, out float near0, out float clear) {
        float r = t * flat0, y = eyeAt.y + d.y * t + FALL * r * r;
        vec2 at = vec2(aside / (2.0 * wedge.y) + 0.5, outwards(r));
        vec4 c = textureLod(view, at, 0.0);
        clear = y - textureLod(soil, at, 0.0).r;
        above = y - c.r; loose = 12.0 + r * 0.003; near0 = 1.0 - smoothstep(1400.0, 4600.0, t);
        if (above > loose + 14.0 * near0) return vec4(0.0);
        float relief = 0.0, torn = 0.0;
        if (near0 > 0.0) {
          /* Close by they are more than a map can tell: knots and hollows, each with a side to the light. */
          vec3 p = eyeAt + d * t, to = lightWay * vec3(1.0, 1.25, 1.0);
          vec3 q = p * vec3(1.0, 1.25, 1.0) + vec3(drift.x, 0.0, drift.y) * 1.12;
          // Wind pulls the exposed tops faster. Sample the sunward side
          // with the same displacement so the little shadows travel with them.
          float height = clamp((p.y - level) / 90.0, -1.0, 1.0);
          vec3 tuft = q + vec3(-0.31 * drift.z, -drift.w, 0.95 * drift.z) * (1.0 + 0.45 * height);
          float big = textureLod(fleece, q / 240.0, 0.0).r, small = textureLod(fleece, tuft / 71.0 + 0.3, 0.0).r;
          relief = ((big - textureLod(fleece, (q + to * 22.0) / 240.0, 0.0).r) * 1.5 + (small - textureLod(fleece, (tuft + to * 7.0) / 71.0 + 0.3, 0.0).r) * 1.2 + (big - 0.45) * 0.3 + (small - 0.45) * 0.5) * near0;
          torn = ((big - 0.5) * 1.5 + (small - 0.5) * 0.9) * near0;
          above -= ((big - 0.45) * 24.0 + (small - 0.45) * 14.0) * near0;
        }
        // They are not bottomless, and where they do not close there is little to them: a veil, with the valley behind it.
        float full = smoothstep(0.12, 0.97, c.a + torn * (1.0 - c.a) * smoothstep(0.02, 0.4, c.a)), base = -(6.0 + 95.0 * full * full);
        // They thicken slowly from the top down, more in the knots than in the hollows.
        float dense = (1.0 - smoothstep(-loose - 60.0, loose, above)) * smoothstep(base - 16.0, base + 10.0, above) * full * full * clamp(1.0 + torn * 2.6, 0.15, 1.8), edge = 1.0 - smoothstep(-loose, loose * 0.6, -above);
        vec3 l = sunLight * (c.g * (forward * 1.55 + glory) + rim * edge * (0.25 + c.g)) * clamp(1.0 + relief * 1.5, 0.35, 1.7) + skyLight * c.b * 0.92 * clamp(1.0 + relief * 0.5, 0.6, 1.3);
        return vec4((l + vec3(1.0, 0.5, 0.17) * glowAt(r) * lamps * 0.16 * (1.25 - c.b)) * 0.267, dense);
      }
      /** Woods on the slopes far below, the deeper the bluer with haze, and by night the lights of a village. */
      vec3 valley(vec3 p, float r) {
        vec4 c = textureLod(soil, vec2(aside / (2.0 * wedge.y) + 0.5, outwards(r)), 0.0);
        vec3 wood = mix(vec3(0.015, 0.027, 0.018), vec3(0.082, 0.094, 0.05), smoothstep(0.35, 0.8, c.a));
        vec3 l = wood * (sunLight * c.g + skyLight * c.b * 0.9) * 0.3183;
        l = lowland(l, c.r, r);
        vec2 house = floor(p.xz / 26.0); float lit = fract(sin(dot(house, vec2(12.9898, 78.233))) * 43758.5453);
        // A small lamp somewhere on its plot; from far off, only that the plot is lit.
        vec2 off = fract(p.xz / 26.0) - 0.5 - 0.5 * (fract(lit * vec2(971.0, 577.0)) - 0.5);
        float lamp = mix(4.5 * exp(-dot(off, off) * 60.0), 0.6, smoothstep(2200.0, 6000.0, r));
        return l + vec3(1.0, 0.55, 0.2) * glowAt(r) * lamps * (step(0.9, lit) * 0.05 * lamp + 0.004);
      }
      vec4 veil(vec3 d, float end, float g) {
        // No cloud is higher than this, and no ridge.
        float high = max(level + 105.0 * swell + 10.0, FLOOR + 410.0), flat0 = max(length(d.xz), 1e-4);
        // The earth is round: high = eye + d.y t + FALL (flat t)^2, solved for t.
        float bend = FALL * flat0 * flat0, over = eyeAt.y - high, t = 0.0, stop = min(end, 66000.0);
        if (over > 0.0) { float k = d.y * d.y - 4.0 * bend * over; if (d.y >= 0.0 || k <= 0.0) return vec4(0.0, 0.0, 0.0, 1.0); t = 2.0 * over / (-d.y + sqrt(k)); }
        if (t >= stop) return vec4(0.0, 0.0, 0.0, 1.0);
        // Through a gap one sees down to the valleys.
        float down = eyeAt.y - FLOOR, k1 = d.y * d.y - 4.0 * bend * down, floor0 = d.y < 0.0 && k1 > 0.0 ? 2.0 * down / (-d.y + sqrt(k1)) : 1e9;
        bool sees = floor0 < stop; stop = min(stop, floor0);
        float ahead = max(dot(d, lightWay), 0.0);
        forward = 0.55 + 0.5 * pow(ahead, 3.0); rim = 0.9 * pow(ahead, 9.0) + 0.12 * smoothstep(0.2, 1.0, ahead);
        // Opposite the sun, where one's own shadow falls, light comes straight back, in rings of colour: Buddha's light.
        float back = acos(clamp(-dot(d, lightWay), -1.0, 1.0));
        glory = vec3(0.0);
        if (back < 0.2) { vec3 ring = (back - vec3(0.079, 0.0685, 0.058)) / vec3(0.0115, 0.0105, 0.0105), second = (back - vec3(0.142, 0.124, 0.106)) / 0.015; glory = (exp(-ring * ring) * 1.1 + exp(-second * second) * 0.3 + 0.75 * exp(-back * back * 1100.0)) * (1.0 - night); }
        azimuth = atan(d.x, -d.z); aside = azimuth - wedge.x; aside -= 6.2831853 * floor((aside + 3.14159265) / 6.2831853);
        vec3 sum = vec3(0.0); float left = 1.0, at = 0.0, above, loose, near0, clear, was = 0.0, before = t;
        // What a metre of cloud keeps back. Thin enough to see into; when the sun is low they need more body to stand out from the haze.
        float body = mix(0.0135, 0.0085, smoothstep(0.08, 0.5, lightWay.y));
        vec4 c = vec4(0.0);
        t += max(t * 0.0133, 8.0) * g;
        for (int i = 0; i < ${STEPS}; i++) {
          if (t > stop || left < 0.015) break;
          c = cloudAt(d, t, flat0, above, loose, near0, clear);
          if (clear <= 0.0) { stop = mix(before, t, was / max(was - clear, 1e-3)); sees = true; break; }
          before = t; was = clear;
          // Far away one looks along the clouds rather than into them, and longer strides will do.
          float stride, longer = smoothstep(700.0, 2600.0, t);
          if (c.a > 0.0) {
            stride = max(t * mix(0.0133, 0.026, longer), 8.0) * mix(1.8, 1.0, min(c.a * 2.5, 1.0));
            float much = left * (1.0 - exp(-c.a * stride * body));
            sum += c.rgb * much; at += t * much; left -= much;
          } else stride = above > 0.0 ? max(t * mix(0.016, 0.03, longer), min((above - loose) * mix(1.3, 2.4, longer), clear * 1.3)) : max(t * mix(0.009, 0.02, longer), clear * 0.8);
          t += stride;
        }
        // Still in a cloud after the last step: it goes on for a while.
        if (t < stop && c.a > 0.0) { float much = left * (1.0 - exp(-c.a * t * 0.2 * body)); sum += c.rgb * much; at += t * much; left -= much; }
        // Whatever lies in the clouds far away does not show, and near by it does dimly; and through a gap one sees the land.
        if (left > 0.015) {
          if (sees) { sum += valley(eyeAt + d * stop, stop * flat0) * left; at += stop * left; left = 0.0; }
          else if (t >= stop) {
            c = cloudAt(d, stop, flat0, above, loose, near0, clear);
            float much = left * min(c.a * mix(0.3, 1.6, smoothstep(2000.0, 12000.0, stop)), 1.0);
            sum += c.rgb * much; at += stop * much; left -= much;
          }
        }
        float much = 1.0 - left;
        if (much < 0.002) return vec4(0.0, 0.0, 0.0, 1.0);
        return vec4(intoAir(sum / much, d, at / much) * much, left);
      }`,
  };

  const corner = new THREE.Vector3(), ahead = new THREE.Vector3();
  let round = -1e9;
  return {
    veil, maps: { lie, shade, view, wool: maps.wool },
    set(level: number, swell: number): void { own.level.value = level; own.swell.value = swell; round = -1e9; },
    /** Get the shaders of the maps ready. */
    prepare: (): Promise<unknown> => warmSheets(renderer, [heights, shades, sight, earth], view),
    /** Draw the maps for what the camera sees now. */
    chart(camera: THREE.PerspectiveCamera): void {
      const { clock } = now;
      own.eyeOn.value.set(camera.position.x, camera.position.z);
      cloudDrift(clock.value, own.drift.value);
      // Keep cached light in world space while the reader moves, even with motion off.
      if (Math.abs(clock.value - round) > 0.3 || own.shadeOrigin.value.distanceToSquared(own.eyeOn.value) > 16) {
        round = clock.value;
        own.shadeOrigin.value.copy(own.eyeOn.value);
        paint(renderer, heights, lie);
        paint(renderer, shades, shade);
      }
      camera.getWorldDirection(ahead);
      const middle = Math.atan2(ahead.x, -ahead.z);
      let wide = 0.05;
      for (const [x, y] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
        corner.set(x, y, 0.5).unproject(camera).sub(camera.position);
        const off = Math.atan2(corner.x, -corner.z) - middle;
        wide = Math.max(wide, Math.abs(off - Math.PI * 2 * Math.round(off / (Math.PI * 2))));
      }
      own.wedge.value.set(middle, ahead.y < -0.72 ? Math.PI : Math.min(Math.PI, wide * 1.06 + 0.03));
      paint(renderer, sight, view);
      paint(renderer, earth, soil);
    },
  };
}
