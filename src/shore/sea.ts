import * as THREE from 'three';
import { COAST, MAX_WASH, SEA_BREEZE } from './coast';
import { ROUND, SKY } from './sky';
import { warm } from '../room/warm';

/*
 * The sea. Three things on top of each other: ripples of all lengths, each running at the speed
 * water gives it, drawn into a small picture that is repeated; the swell, which grows steep on the
 * way in, topples and runs up the sand; and foam, thick where a wave breaks and torn to lace after it.
 */

type Shared = Record<string, THREE.IUniform>;

/* ---------- Ripples ---------- */

const TILE = 23; // metres
const WAVES = 44;

function ripples(renderer: THREE.WebGLRenderer) {
  const picture = new THREE.WebGLRenderTarget(256, 256, {
    type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter,
    wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping,
  });
  picture.texture.anisotropy = 4;
  let seed = 5;
  const chance = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  // Whole numbers of waves to a tile, most of them coming in from the sea.
  const waves: { k: THREE.Vector2; steep: number; speed: number; phase: number }[] = [];
  let sum = 0;
  while (waves.length < WAVES) {
    const long = 1.6 * (30 / 1.6) ** (waves.length / (WAVES - 1)); // waves to a tile
    const way = 0.35 + (chance() + chance() + chance() - 1.5) * 1.5;
    const k = new THREE.Vector2(Math.round(Math.sin(way) * long), Math.round(Math.cos(way) * long));
    if (!k.lengthSq() || waves.some((w) => w.k.equals(k))) { if (chance() < 0.98) continue; }
    const steep = long ** -0.28 * (0.5 + chance());
    const real = (k.length() * Math.PI * 2) / TILE;
    waves.push({ k, steep, speed: Math.sqrt(9.8 * real + 0.000074 * real ** 3), phase: chance() * 6.283 });
    sum += steep * steep;
  }
  const strength = 0.17 / Math.sqrt(sum); // so steep the water is altogether
  const set = waves.map(() => new THREE.Vector4());
  const material = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, uniforms: { waves: { value: set } },
    vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `varying vec2 at; uniform vec4 waves[${WAVES}];
      void main() {
        vec2 slope = vec2(0.0); float high = 0.0;
        for (int i = 0; i < ${WAVES}; i++) {
          vec4 w = waves[i];
          float a = 6.2831853 * dot(w.xy, at) - w.w, s = sin(a);
          // Crests are narrower than troughs.
          slope += normalize(w.xy) * w.z * cos(a) * (1.0 + 0.55 * s);
          high += w.z * s / length(w.xy);
        }
        gl_FragColor = vec4(slope, dot(slope, slope), high);
      }`,
  });
  const pass = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  pass.frustumCulled = false;
  const camera = new THREE.Camera();
  return {
    texture: picture.texture,
    warm: () => warm(renderer, pass, camera, picture),
    move(clock: number): void {
      waves.forEach(({ k, steep, speed, phase }, i) => set[i].set(k.x, k.y, steep * strength, (speed * clock + phase) % 6.2831853));
      const before = renderer.getRenderTarget();
      renderer.setRenderTarget(picture);
      renderer.render(pass, camera);
      renderer.setRenderTarget(before);
    },
  };
}

/* ---------- The surface ---------- */

/** A net whose lines lie close where the waves break and wide apart towards the horizon. */
function net(): THREE.BufferGeometry {
  const rows: number[] = [];
  for (let out = -MAX_WASH - 0.17; out < 18; out += 0.17) rows.push(out);
  for (let step = 0.18; rows.at(-1)! < 5200; step *= 1.09) rows.push(rows.at(-1)! + step);
  const half: number[] = [];
  for (let x = 0.18; x < 20; x += 0.36) half.push(x);
  for (let step = 0.4; half.at(-1)! < 5200; step *= 1.1) half.push(half.at(-1)! + step);
  const cols = [...half.map((x) => -x).reverse(), ...half];
  const at = new Float32Array(rows.length * cols.length * 3);
  const index: number[] = [];
  rows.forEach((out, r) => cols.forEach((x, c) => {
    const i = r * cols.length + c;
    at.set([x, 0, out], i * 3);
    if (r && c) index.push(i, i - 1, i - cols.length, i - 1, i - cols.length - 1, i - cols.length);
  }));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(at, 3));
  g.setIndex(index);
  return g;
}

const SWELL = `
uniform float clock;
${COAST}
/** Height of the water above the sea at rest, and how far the crest leans towards the shore. */
vec2 swell(float x, float off) {
  float first = floor((clock + travel(off)) / PERIOD + 0.5);
  vec2 sum = vec2(0.0);
  for (float i = -1.0; i < 2.0; i++) {
    float k = first + i, z = sizeOf(k, x), topple = breakAt(z);
    float age = clock + travel(off) - k * PERIOD - late(k, x);
    float tall = z * 0.64 * (off > topple ? pow(topple / off, 0.42) : mix(0.16, 1.0, max(off, 0.0) / topple));
    float front = mix(0.3, 1.25, smoothstep(topple - 2.0, topple + 16.0, off));
    float w = age < 0.0 ? age / front : age / 1.5;
    float c = 1.0 / cosh(clamp(w * 1.25, -8.0, 8.0));
    float shape = c * c;
    // As the lip spills forward, the crest loses height and the shoulder broadens.
    float spill = (1.0 - smoothstep(topple - 0.8, topple + 3.0, off)) * smoothstep(topple - 6.0, topple - 1.8, off);
    float lip = shape * shape * spill;
    float shoulder = smoothstep(-0.1, 0.55, age) * shape;
    sum += vec2(tall * (shape - 0.16 * lip + 0.22 * spill * shoulder - 0.2 * exp(-(age + 1.5) * (age + 1.5))),
      z * (1.15 * lip + 0.34 * spill * shoulder));
  }
  return sum;
}
/** Depth of the water that runs up and down the sand. */
float film(float x, float off) {
  float last = floor(clock / PERIOD + 0.4), deep = 0.0;
  for (float i = -2.0; i < 1.0; i++) {
    float k = last + i, age = clock - k * PERIOD - late(k, x), behind = edgeOf(k, x, age) + off;
    if (behind > 0.0) deep = max(deep, (0.05 + 0.09 * sizeOf(k, x)) * (1.0 - exp(-behind / 0.9)) * pow(1.0 - age / STAY, 0.7));
  }
  return deep;
}
/** Where the water at rest at (x, off) is now: x, height, off. */
vec3 surface(vec2 q) {
  vec2 s = swell(q.x, q.y);
  float level = s.x * smoothstep(-1.0, 0.6, q.y);
  float wash = q.y < 5.0 ? slopeAt(q.y) + film(q.x, q.y) : -9.0;
  float y = max(level, wash);
  return vec3(q.x, y, q.y - s.y);
}
vec3 world(vec3 s) {
  // Close in, the waves follow the bend of the bay; far out they come straight from the sea.
  float line = mix(waterline(s.x), min(-10.0, waterline(s.x) * 0.55), smoothstep(14.0, 90.0, s.z));
  return vec3(s.x, s.y, line - s.z / mix(turned(s.x), 1.0, smoothstep(14.0, 90.0, s.z)));
}`;

export function sea(renderer: THREE.WebGLRenderer, now: Shared, foam: THREE.Texture) {
  const small = ripples(renderer);
  const about = { value: 0 };
  const material = new THREE.ShaderMaterial({
    uniforms: { ...now, ripples: { value: small.texture }, foam: { value: foam }, about },
    transparent: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -8,
    vertexShader: `
      uniform float about;
      varying vec2 q; varying vec3 p; varying vec3 n;
      ${SWELL}
      void main() {
        q = vec2(position.x + about, position.z);
        vec3 s = surface(q);
        p = world(s);
        float e = q.y < 20.0 ? 0.12 : 0.03 * q.y;
        vec3 a = world(surface(q + vec2(e, 0.0))) - p, b = world(surface(q + vec2(0.0, e))) - p;
        n = normalize(cross(a, b));
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `
      uniform sampler2D ripples; uniform sampler2D foam;
      uniform vec3 lightWay; uniform vec3 light; uniform vec3 skyLight; uniform float night;
      varying vec2 q; varying vec3 p; varying vec3 n;
      ${SWELL} ${SKY} ${ROUND} ${SEA_BREEZE}
      float blot(vec2 v) { return sin(v.x * 1.7 + 1.3 * sin(v.y * 1.1)) * sin(v.y * 1.3 + 1.7 * sin(v.x * 0.7 + 2.0)); }
      void main() {
        float off = q.y, x = q.x;
        float deep = p.y - slopeAt(off);
        if (off < 1.5 && deep < 0.004) discard;
        vec3 to = cameraPosition - p; float far = length(to); vec3 v = to / far;

        /* How the surface lies */
        // The same wind front moves inland through the palms and dune grass.
        float gust = 0.52 + 0.47 * gustAt(p.xz, onshore, clock) + 0.30 * blot(p.xz * vec2(0.012, 0.03));
        float rough = gust * mix(0.3, 1.0, smoothstep(0.05, 1.6, deep));
        const mat2 turn = mat2(0.8, 0.6, -0.6, 0.8);
        vec4 r = texture2D(ripples, p.xz / ${TILE.toFixed(1)});
        vec4 r2 = texture2D(ripples, turn * p.xz / 6.1 + 0.37);
        vec2 slope = (r.xy + 0.55 * (r2.xy * turn)) * rough;
        // What is too fine to be seen makes the mirror dull instead.
        float spread = (max(r.z - dot(r.xy, r.xy), 0.0) + 0.3 * max(r2.z - dot(r2.xy, r2.xy), 0.0)) * rough * rough + 0.0012;
        vec3 up = normalize(n * (gl_FrontFacing ? 1.0 : 1.0));
        if (up.y < 0.0) up = -up;
        vec3 m = normalize(up + vec3(-slope.x, 0.0, -slope.y));
        float facing = max(dot(m, v), 0.02);

        /* What it mirrors */
        vec3 back = reflect(-v, m);
        back.y = abs(back.y) + 1.6 * sqrt(spread);
        back = normalize(back);
        float share = 0.02 + 0.98 * pow(1.0 - facing, 5.0 * exp(-2.69 * sqrt(spread))) / (1.0 + 22.7 * pow(spread, 0.75));
        vec3 seen = mirrored(back, clamp(log2(170.0 * sqrt(spread)), 0.0, 6.0)) * share;
        vec3 h = normalize(lightWay + v);
        float blurred = 2.0 * spread, c = max(dot(m, h), 0.0);
        float d = blurred / (3.14159 * pow(c * c * (blurred - 1.0) + 1.0, 2.0));
        float glance = 0.02 + 0.98 * pow(1.0 - max(dot(h, v), 0.0), 5.0);
        vec3 glitter = light * min(glance * d / (4.0 * max(facing, 0.12)) * smoothstep(-0.02, 0.05, dot(up, lightWay)), 40.0);

        /* What shines through from below */
        vec3 onIt = light * max(lightWay.y, 0.0) + skyLight;
        const vec3 TAKES = vec3(0.36, 0.055, 0.04);
        float way = deep * 2.2;
        vec3 kept = exp(-TAKES * way);
        float weed = smoothstep(0.1, 0.75, blot(p.xz * vec2(0.021, 0.034) + 1.0) + 0.35 * blot(p.xz * 0.13)) * smoothstep(22.0, 48.0, off);
        vec3 bottom = mix(vec3(0.42, 0.36, 0.27), vec3(0.06, 0.08, 0.05), weed * 0.75);
        vec3 body = mix(vec3(0.004, 0.078, 0.086), vec3(0.003, 0.030, 0.072), smoothstep(6.0, 26.0, way)) * (1.0 - exp(-way * 0.5));
        vec3 below = onIt * 0.3183 * (bottom * kept + body);
        // A crest with the sun behind it glows.
        float thin = smoothstep(0.1, 0.55, p.y) * (1.0 - smoothstep(20.0, 60.0, off));
        below += (light * pow(max(dot(-v, normalize(lightWay * vec3(1.0, 0.35, 1.0))), 0.0), 3.0) * 0.35 + skyLight * 0.12) * vec3(0.012, 0.16, 0.135) * thin * (0.4 + facing);

        /* Foam */
        float first = floor((clock + travel(off)) / PERIOD + 0.5), much = 0.0, fresh = 0.0;
        float runUp = 0.0;
        for (float i = -1.0; i < 2.0; i++) {
          float k = first + i, z = sizeOf(k, x), topple = breakAt(z);
          float age = clock + travel(off) - k * PERIOD - late(k, x);
          float ragged = texture2D(foam, vec2(x * 0.045 + k * 0.37, off * 0.02)).r;
          float broke = 1.0 - smoothstep(topple - 1.6, topple + 0.6, off + 1.8 * (ragged - 0.5));
          float phase = (age - 0.12) / (age < 0.12 ? 0.22 : 0.55);
          float roll = exp(-phase * phase);
          float trail = smoothstep(-0.08, 0.25, age) * exp(-max(age, 0.0) / 3.6) * 0.78;
          // Fade the oldest wake before it leaves the three-crest window.
          much = max(much, broke * max(roll, trail * (1.0 - smoothstep(5.5, 7.8, age))));
          fresh = max(fresh, broke * roll);
        }
        float rim = 0.0;
        if (off < 4.0) {
          float last = floor(clock / PERIOD + 0.4);
          for (float i = -2.0; i < 1.0; i++) {
            float k = last + i, age = clock - k * PERIOD - late(k, x);
            float reach = edgeOf(k, x, age);
            runUp = max(runUp, reach);
            float behind = reach + off;
            behind += 0.12 * sin(x * 2.3 + k) + 0.07 * sin(x * 5.9 + k * 2.0);
            if (behind <= 0.0 || age <= 0.0) continue;
            float went = age / STAY;
            float edge = exp(-behind / mix(0.35, 0.1, went)) * mix(1.0, 0.55, went);
            float lace = 0.72 * exp(-behind / 3.4) * (1.0 - 0.6 * went) + 0.34 * (1.0 - went) * smoothstep(-5.0, 1.0, off);
            float wash = smoothstep(0.0, 0.16, age) * (1.0 - smoothstep(0.88, 1.0, went)) * (1.0 - smoothstep(1.0, 4.0, off));
            much = max(much, max(edge, lace) * wash);
            rim = max(rim, edge * wash);
          }
        }
        // Out at sea a few white horses.
        much = max(much, smoothstep(0.9, 1.25, gust) * smoothstep(0.16, 0.34, r.w * 2.0) * smoothstep(40.0, 90.0, off) * 0.16);
        // One continuous foam field, even where two waves overlap. Follow the
        // advancing edge, reverse on the ebb, and stretch the lace at the waterline.
        float shallow = 1.0 - smoothstep(-1.4, 4.0, off);
        vec2 on = vec2(x, off + runUp * shallow * 0.58) * 0.27;
        on += vec2(0.018, 0.048) * clock;
        on.x += 0.08 * sin(x * 1.3 + off * 0.8 + clock * 0.55) * shallow;
        float lace = texture2D(foam, on).r * 0.72 + texture2D(foam, on * 2.7 + 0.2).r * 0.28;
        float white = smoothstep(1.0 - much, 1.18 - much * 0.95, lace) * smoothstep(0.0, 0.1, much);
        // Old foam thins out as well as it tears.
        white *= mix(smoothstep(0.1, 0.75, texture2D(foam, on * 5.3 + 0.6).r), 1.0, smoothstep(0.25, 0.8, much)) * mix(0.5, 1.0, smoothstep(0.1, 0.6, much));
        white = max(white, smoothstep(0.55, 0.95, fresh + rim * 0.6) * (0.75 + 0.25 * lace));
        // Bubbles just under the surface.
        below += onIt * 0.3183 * vec3(0.05, 0.16, 0.15) * much * (1.0 - white) * smoothstep(0.05, 0.5, deep);
        vec3 froth = 0.3183 * (light * (0.25 + 0.75 * max(dot(normalize(m + vec3(0.0, 0.3, 0.0)), lightWay), 0.0)) + skyLight) * (0.76 + 0.32 * lace);
        froth *= mix(vec3(0.86, 0.95, 0.96), vec3(1.0), white);

        // In deep night the breaking water glows by itself, as it does on some coasts in some nights.
        vec3 spark = vec3(0.004, 0.09, 0.2) * night * night * (fresh * fresh * smoothstep(0.2, 0.9, texture2D(foam, vec2(x * 0.11 - clock * 0.03, 0.4)).r + 0.25) + rim * 0.2) * (0.1 + lace * lace) * 0.24;

        float solid = smoothstep(0.35, 3.2, off);
        float clear = mix(1.0 - kept.g * (1.0 - share), 1.0, solid);
        below = mix(below - onIt * 0.3183 * bottom * kept, below, solid);
        float cover = clamp(max(clear, white), 0.0, 1.0);
        cover = max(cover, min(dot(glitter, vec3(0.3)), 1.0));
        vec3 colour = mix(below * (1.0 - share) + seen + glitter, froth, white) + spark;
        cover *= smoothstep(0.004, 0.03, deep);
        colour = intoAir(colour / max(max(clear, white), 0.05), -to, far);
        gl_FragColor = vec4(colour, cover);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(net(), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  return {
    mesh, warm: small.warm,
    move(clock: number, eye: THREE.Vector3): void {
      small.move(clock);
      about.value = Math.round(eye.x / 0.36) * 0.36;
    },
  };
}
