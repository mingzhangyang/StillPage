import * as THREE from 'three';
import { card, CELLS } from '../room/growth';
import { AIR, type Air, plain } from './air';
import { ON_MAP } from './ground';
import { CABIN, dice, GLADE } from './land';
import { Mould, V } from './shapes';
import { LEAFLIGHT } from './trees';

/* All that stirs: dust in the light, fireflies by night, leaves on their way down, butterflies, and birds above the crowns. */

const WRAP = (span: string) => `vec3 q = seed.xyz * ${span}; q.xz = cameraPosition.xz + mod(q.xz + drift.xz - cameraPosition.xz, ${span}) - 0.5 * ${span};`;

export function life(air: Air, land: THREE.Texture, growth: THREE.Texture) {
  const group = new THREE.Group();
  const roll = dice(88);
  const seeds = (n: number) => new THREE.InstancedBufferAttribute(Float32Array.from({ length: n * 4 }, () => roll()), 4);
  const dots = (n: number) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute('seed', new THREE.Float32BufferAttribute(Float32Array.from({ length: n * 4 }, () => roll()), 4));
    return g;
  };
  const glowing = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor } as const;
  const tall = { value: 600 }, dusk = { value: 0 };
  const add = <T extends THREE.Object3D>(o: T, order: number) => { o.frustumCulled = false; o.renderOrder = order; group.add(o); return o; };

  /* Dust and pollen, seen only where the sun finds them. */
  const dust = add(new THREE.Points(dots(700), plain(air.now, {
    ...glowing, uniforms: { tall },
    vertexShader: /* glsl */`
      in vec4 seed; flat out vec3 vLight; uniform float tall;
      #define HERE vec2(0.0)
      ${AIR}
      void main() {
        vec3 drift = vec3(sin(clock * 0.11 + seed.w * 40.0) * 0.6 + clock * 0.05, 0.0, cos(clock * 0.09 + seed.w * 70.0) * 0.6);
        ${WRAP('11.0')}
        q.y = cameraPosition.y - 1.6 + mod(seed.y * 4.6 + sin(clock * 0.16 + seed.w * 50.0) * 0.35 - clock * 0.012, 4.6);
        vec4 view = viewMatrix * vec4(q, 1.0);
        float s = sunAt(q, sunWay), far = length(q - cameraPosition);
        float ahead = max(dot(normalize(q - cameraPosition), sunWay), 0.0);
        vLight = sunLight * s * (0.05 + 0.6 * pow(ahead, 3.0)) * smoothstep(5.5, 3.0, far) * smoothstep(0.25, 0.7, far) * (0.4 + seed.w);
        gl_Position = projectionMatrix * view;
        gl_PointSize = clamp((0.0026 + 0.003 * seed.w) * tall / max(-view.z, 0.1), 1.0, 7.0);
      }`,
    fragmentShader: 'flat in vec3 vLight; out vec4 colour; void main() { vec2 p = gl_PointCoord * 2.0 - 1.0; colour = vec4(vLight * smoothstep(1.0, 0.1, dot(p, p)), 0.0); }',
  })), 9);

  /* Fireflies: along the brook, over the glade and about the table. */
  const flies = dots(190);
  const home = flies.attributes.position;
  for (let i = 0; i < home.count; i++) {
    const at = i % 3 ? (i % 3 === 1 ? [7 + roll.between(-4, 5), -14 + roll.between(-9, 7)] : [GLADE.x + roll.between(-8, 8), GLADE.z + roll.between(-7, 8)]) : [roll.between(-7, 6), roll.between(-9, 4)];
    home.setXYZ(i, at[0], roll.between(0.25, 1.9), at[1]);
  }
  add(new THREE.Points(flies, plain(air.now, {
    ...glowing, uniforms: { tall, dusk, land: { value: land } },
    vertexShader: /* glsl */`
      in vec4 seed; out float vGlow; uniform float clock, tall, dusk; ${ON_MAP}
      void main() {
        float t = clock * (0.16 + 0.12 * seed.x) + seed.y * 60.0;
        vec3 q = position + vec3(sin(t) + 0.5 * sin(t * 2.3 + seed.z * 9.0), 0.35 * sin(t * 1.7 + seed.w * 7.0), cos(t * 0.9) + 0.5 * cos(t * 2.1 + seed.w * 5.0)) * (0.7 + seed.z);
        q.y = max(q.y, 0.15) + landAt(q.xz).r;
        // Each has its own rhythm: a slow glow, and a long pause.
        float beat = fract(clock * (0.14 + 0.09 * seed.z) + seed.w);
        vGlow = smoothstep(0.0, 0.12, beat) * smoothstep(0.55, 0.28, beat) * dusk;
        vec4 view = viewMatrix * vec4(q, 1.0);
        gl_Position = projectionMatrix * view;
        gl_PointSize = vGlow > 0.0 ? clamp(0.075 * tall / max(-view.z, 0.2), 3.0, 90.0) : 0.0;
      }`,
    fragmentShader: 'in float vGlow; out vec4 colour; void main() { vec2 p = gl_PointCoord * 2.0 - 1.0; float d = length(p); colour = vec4((vec3(0.9, 1.0, 0.25) * 2.6 * smoothstep(0.17, 0.05, d) + vec3(0.42, 0.62, 0.07) * 0.13 * pow(max(0.0, 1.0 - d), 2.0)) * vGlow, 0.0); }',
  })), 9);

  /* Leaves that let go. */
  const leaf = new Mould({ leaf: 3 });
  card(leaf, V(-0.5, 0, 0), V(1, 0, 0), V(0, 0, 1), 1, 1, CELLS.leaf[1], [1, 0, 0], 0.2, 2);
  const falling = new THREE.InstancedBufferGeometry().copy(leaf.geometry() as THREE.InstancedBufferGeometry);
  falling.instanceCount = 46;
  falling.setAttribute('seed', seeds(46));
  add(new THREE.Mesh(falling, plain(air.now, {
    side: THREE.DoubleSide, alphaToCoverage: true, uniforms: { land: { value: land }, growth: { value: growth } }, defines: { SUNNY: '1.0' },
    vertexShader: /* glsl */`
      in vec4 seed; out vec3 vWorld, vUp; out vec2 vUv; uniform float clock, wind; ${ON_MAP}
      void main() {
        float speed = 0.42 + 0.3 * seed.w, high = 9.0, t = clock * speed / high + seed.y, turnOf = floor(t); t = fract(t);
        vec3 drift = vec3(sin(clock * 0.8 + seed.w * 30.0) * 0.5 + turnOf * 7.3, 0.0, cos(clock * 0.63 + seed.x * 30.0) * 0.5 + turnOf * 4.1);
        ${WRAP('26.0')}
        float ground = landAt(q.xz).r + 0.02;
        q.y = max(ground, ground + (1.0 - t * 1.08) * high);
        float down = step(q.y, ground + 0.001);
        // Turning over and over, until it lies.
        float a = clock * (1.6 + seed.x * 2.2) + seed.z * 20.0, b = clock * (1.1 + seed.y * 1.6);
        a = mix(a, 0.15, down); b = mix(b, seed.z * 6.0, down);
        mat3 m = mat3(cos(b), 0.0, -sin(b), 0.0, 1.0, 0.0, sin(b), 0.0, cos(b)) * mat3(1.0, 0.0, 0.0, 0.0, cos(a), sin(a), 0.0, -sin(a), cos(a));
        vWorld = q + m * position * (0.032 + 0.018 * seed.w); vUp = m * normal; vUv = uv;
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
        // None under the roof.
        vec2 o = q.xz - vec2(${CABIN.x.toFixed(2)}, ${CABIN.z.toFixed(2)});
        o = vec2(o.x * ${Math.cos(CABIN.turn).toFixed(4)} - o.y * ${Math.sin(CABIN.turn).toFixed(4)}, o.x * ${Math.sin(CABIN.turn).toFixed(4)} + o.y * ${Math.cos(CABIN.turn).toFixed(4)});
        if (abs(o.x) < ${(CABIN.wide + 0.9).toFixed(2)} && o.y > ${(-CABIN.deep - 0.9).toFixed(2)} && o.y < ${(CABIN.deep + CABIN.porch + 0.7).toFixed(2)} && q.y < 7.0) gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
      }`,
    fragmentShader: `in vec3 vWorld, vUp; in vec2 vUv; layout(location = 0) out vec4 colour; uniform sampler2D growth; ${AIR}${LEAFLIGHT}
      void main() { vec4 t = texture(growth, vUv); float a = cutOut(t.a, vUv, 2048.0); if (a < 0.03) discard; vec3 n = normalize(vUp); colour = vec4(leafLight(t.rgb * vec3(1.0, 0.85, 0.5), vWorld, n, n, 1.0, 0.7), a); }`,
  })), 0);

  /* Butterflies by day, and birds far up. */
  const wings = (span: number, deep: number) => {
    const m = new Mould({ side: 1 });
    for (const s of [-1, 1]) {
      const first = m.count;
      for (const [x, z] of [[0, -0.35], [0.7, -0.75], [1, -0.45], [0.62, 0.02], [0.72, 0.5], [0.3, 0.72], [0, 0.32]]) m.point(V(s * x * span, 0, z * deep), V(0, 1, 0), x, z * 0.5 + 0.5, { side: [s] });
      for (let i = 1; i < 6; i++) m.faces.push(first, first + i, first + i + 1);
    }
    return m.geometry();
  };
  const flyers = (geometry: THREE.BufferGeometry, n: number, path: string, flap: string, fragment: string) => {
    const g = new THREE.InstancedBufferGeometry().copy(geometry as THREE.InstancedBufferGeometry);
    g.instanceCount = n;
    g.setAttribute('seed', seeds(n));
    return add(new THREE.Mesh(g, plain(air.now, {
      side: THREE.DoubleSide, uniforms: { land: { value: land }, dusk },
      vertexShader: /* glsl */`
        in vec4 seed; in float side; out vec3 vWorld, vUp; out vec2 vUv; flat out float vKind; uniform float clock, dusk; ${ON_MAP}
        vec3 way(float t) { ${path} }
        void main() {
          float t = clock + seed.x * 300.0;
          vec3 p = way(t), ahead = normalize(way(t + 0.08) - p);
          vec3 across = normalize(cross(vec3(0, 1, 0), ahead)), up = cross(ahead, across);
          float a = ${flap};
          vec3 l = vec3(position.x * cos(a), abs(position.x) * sin(a), position.z);
          vWorld = p + across * l.x + up * l.y - ahead * l.z;
          vUp = normalize(up * cos(a) - across * side * sin(a)); vUv = uv; vKind = seed.w;
          gl_Position = dusk > 0.35 ? vec4(0.0, 0.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
        }`,
      fragmentShader: `in vec3 vWorld, vUp; in vec2 vUv; flat in float vKind; layout(location = 0) out vec4 colour; ${AIR} void main() { ${fragment} }`,
    })), 0);
  };
  flyers(wings(0.026, 0.03), 9, `
    float a = t * (0.13 + 0.07 * seed.y) + seed.z * 40.0;
    vec2 c = seed.w < 0.45 ? vec2(-1.0, -4.5) : seed.w < 0.75 ? vec2(-2.5, -36.0) : vec2(5.5, -10.0);
    vec2 q = c + vec2(cos(a) + 0.6 * sin(a * 2.7 + seed.x * 9.0), sin(a * 1.2) + 0.6 * cos(a * 3.1)) * (1.4 + 2.4 * seed.y);
    float h = 0.55 + 0.35 * sin(a * 3.3 + seed.z * 5.0) + 0.09 * sin(t * 5.7);
    return vec3(q.x, landAt(q).r + h, q.y);`, '0.35 + 1.05 * sin(t * (17.0 + 5.0 * seed.y))', `
    vec3 c = vKind < 0.4 ? vec3(0.85, 0.32, 0.03) : vKind < 0.7 ? vec3(0.75, 0.74, 0.62) : vec3(0.12, 0.25, 0.62);
    float edge = max(abs(vUv.y - 0.5) * 1.7, vUv.x);
    c = mix(c, vec3(0.02), smoothstep(0.72, 0.86, edge) + 0.8 * smoothstep(0.13, 0.08, distance(vUv, vec2(0.62, 0.32))));
    vec3 n = normalize(vUp); float s = sunAt(vWorld, sunWay);
    colour = vec4(c * (sunLight * s * (0.3 + 0.6 * abs(dot(n, sunWay))) + skyOn(vWorld, vec3(0, 1, 0))), 1.0);`);
  flyers(wings(0.42, 0.2), 7, `
    float a = t * 0.07 + seed.z * 0.9;
    vec2 q = vec2(4.0, -30.0) + vec2(cos(a), sin(a)) * (26.0 + 12.0 * seed.y) + vec2(sin(a * 3.0 + seed.x * 6.0), cos(a * 2.3)) * 5.0;
    return vec3(q.x, 24.0 + 7.0 * seed.w + 2.0 * sin(a * 4.0), q.y);`, '0.12 + 0.55 * sin(t * 8.5 + seed.y * 9.0) * smoothstep(-0.2, 0.5, sin(t * 0.7 + seed.z * 20.0))',
    'colour = vec4(vec3(0.02, 0.019, 0.017) * (sunLight * 0.4 + skyLight), 1.0);');

  return {
    group,
    /** What the hour brings out: `night` from 0 to 1; and how many dots high the picture is. */
    at(night: number, height: number): void {
      dusk.value = night;
      tall.value = height;
      dust.visible = night < 0.9;
    },
  };
}
