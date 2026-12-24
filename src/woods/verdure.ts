import * as THREE from 'three';
import { card, type Cell, CELLS } from '../room/growth';
import { AIR, type Air, plain } from './air';
import { ON_MAP } from './ground';
import { dice, ferns, mushrooms } from './land';
import { Mould, V } from './shapes';
import { LEAFLIGHT } from './trees';

/*
 * What grows on the ground. Ferns and mushrooms each have their place. Grass, sorrel, moss,
 * flowers and fallen leaves are only there round the reader: they stand in a square that moves
 * along, each at a place of its own that it comes back to, so that the woods seem full of them.
 */

const LEAF = { leaf: 3 };
interface Carpet {
  shape: Mould;
  count: number;
  /** Width of the square. */
  span: number;
  /** How likely it is to stand at `p`, given `here` (see the map) and `open` sky; GLSL, about 0 to 1. */
  likes: string;
  size: [number, number];
  tint: string;
  through: number;
  /** Lies as the ground lies. */
  flat?: boolean;
}

const tuft = (roll: ReturnType<typeof dice>, cells: Cell[], blades: number, tall: number, wide: number) => {
  const m = new Mould(LEAF);
  const turn = roll() * 3;
  for (let i = 0; i < blades; i++) {
    const a = turn + (i / blades) * Math.PI + roll.between(-0.2, 0.2);
    const across = V(Math.cos(a), 0, Math.sin(a)), lean = V(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(roll.between(-0.35, 0.35));
    card(m, V(roll.between(-0.03, 0.03), -0.012, roll.between(-0.03, 0.03)), V(0, 1, 0).add(lean).normalize(), across, tall * roll.between(0.85, 1.1), wide, roll.pick(cells), [0.9, 1, roll()], roll.between(-0.25, 0.25), 2);
  }
  return m;
};
/** Three-part leaves on thin stalks, held flat to the light. */
const sorrel = (roll: ReturnType<typeof dice>) => {
  const m = new Mould(LEAF);
  for (let i = 0; i < 6; i++) {
    const a = roll() * 7, r = 0.075 * Math.sqrt(roll()) + i * 0.004, high = roll.between(0.035, 0.085);
    const tilt = V(roll.between(-0.35, 0.35), 0, roll.between(-0.35, 0.35));
    const along = V(Math.cos(a), 0, Math.sin(a)).addScaledVector(V(0, 1, 0), tilt.x).normalize(), across = V(-Math.sin(a), tilt.z, Math.cos(a)).normalize();
    const big = roll.between(0.045, 0.075);
    card(m, V(Math.cos(a) * (r - big / 2), high, Math.sin(a) * (r - big / 2)), along, across, big, big, roll.pick(CELLS.sorrel), [roll.between(0.7, 1), 0.4, roll()], 0.18, 1);
  }
  return m;
};
const flower = (roll: ReturnType<typeof dice>, cell: Cell, high: number, big: number) => {
  const m = new Mould(LEAF);
  for (let i = 0; i < 3; i++) {
    const a = roll() * 7, r = i * 0.05, tall = high * roll.between(0.75, 1.15);
    const foot = V(Math.cos(a) * r, 0, Math.sin(a) * r), top = foot.clone().add(V(roll.between(-0.02, 0.02), tall, roll.between(-0.02, 0.02)));
    // The stalk is a strip cut from a blade of grass.
    const [x, y, , h] = CELLS.fern[0];
    card(m, foot, top.clone().sub(foot).normalize(), V(1, 0, 0), tall, 0.0035, [x + 94, y + 300, 6, h / 3], [1, 0.8, 0]);
    const face = V(roll.between(-0.5, 0.5), 1, roll.between(-0.5, 0.5)).normalize();
    const along = V(1, 0, 0).addScaledVector(face, -face.x).normalize(), across = face.clone().cross(along);
    card(m, top.clone().addScaledVector(along, -big / 2), along, across, big, big, cell, [1, 0.8, 0]);
    // One of its own leaves halfway up.
    card(m, foot.clone().lerp(top, 0.35), V(Math.cos(a + 1), 0.4, Math.sin(a + 1)).normalize(), V(-Math.sin(a + 1), 0, Math.cos(a + 1)), 0.05, 0.05, roll.pick(CELLS.sorrel), [0.8, 0.4, 0]);
  }
  return m;
};

const BLOW = /* glsl */`
  float gust = 0.5 + 0.5 * sin(clock * 0.31 + foot.x * 0.09 + foot.z * 0.07);
  vec2 sway = vec2(sin(clock * 1.7 + foot.x * 0.8 + foot.z * 0.5 + leaf.z), sin(clock * 1.3 + foot.z * 0.9 + leaf.z * 4.0)) * wind * (0.25 + 0.75 * gust);`;
const PLANT = (tint: string, spread: string) => /* glsl */`
  in vec3 vWorld, vUp, vLeaf; in vec2 vUv; in float vTone;
  layout(location = 0) out vec4 colour;
  uniform sampler2D growth;
  ${AIR}${LEAFLIGHT}
  void main() {
    vec4 t = texture(growth, vUv);
    float a = cutOut(t.a, vUv, 2048.0);
    if (a < 0.03) discard;
    vec3 face = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
    vec3 albedo = t.rgb * ${tint} * (0.8 + 0.4 * vTone);
    colour = vec4(leafLight(albedo, vWorld, normalize(vUp), face, vLeaf.x * ${spread}, THROUGH), a);
  }`;

/** `dense`: 1, or less for small machines. */
export function verdure(air: Air, land: THREE.Texture, growth: THREE.Texture, dense = 1) {
  const group = new THREE.Group();
  const roll = dice(12);
  const centre = { value: new THREE.Vector2() };
  const uniforms = { land: { value: land }, growth: { value: growth }, centre };
  const carpets: Carpet[] = [
    { shape: tuft(roll, CELLS.grass, 3, 0.2, 0.3), count: 7000, span: 34, likes: 'smoothstep(0.35, 1.0, here.g + n * 0.4) * (0.75 * smoothstep(0.12, 0.6, open) * smoothstep(0.25, 0.8, here.a + n * 0.4) + 0.35 * smoothstep(1.3, 0.55, here.g))', size: [0.65, 1.5], tint: 'vec3(0.95, 1.0, 0.75)', through: 0.7 },
    { shape: tuft(roll, CELLS.grass, 2, 0.13, 0.19), count: 5000, span: 15, likes: 'smoothstep(0.3, 0.9, here.g + n * 0.4) * (0.2 + 0.7 * smoothstep(0.3, 0.8, here.a + n * 0.3))', size: [0.6, 1.3], tint: 'vec3(0.9, 1.0, 0.75)', through: 0.7 },
    { shape: sorrel(roll), count: 5200, span: 22, likes: 'smoothstep(0.4, 0.8, here.g) * smoothstep(0.02, 0.45, n2) * smoothstep(0.3, 0.6, here.a)', size: [0.9, 1.7], tint: 'vec3(0.85, 1.0, 0.7)', through: 0.75 },
    { shape: tuft(roll, CELLS.moss, 3, 0.055, 0.045), count: 6500, span: 8.5, likes: 'smoothstep(0.35, 0.8, here.g) * smoothstep(0.4, 0.62, here.a + n * 0.25)', size: [0.7, 1.5], tint: 'vec3(0.95, 1.0, 0.65)', through: 0.7 },
    { shape: flower(roll, CELLS.windflower[0], 0.13, 0.05), count: 1500, span: 26, likes: 'smoothstep(0.5, 0.9, here.g) * smoothstep(0.32, 0.6, n3) * smoothstep(0.2, 0.5, open) * 0.8', size: [0.85, 1.4], tint: 'vec3(1.0)', through: 0.5 },
    { shape: flower(roll, CELLS.buttercup[0], 0.17, 0.034), count: 900, span: 26, likes: 'smoothstep(0.4, 0.9, here.g) * smoothstep(0.35, 0.6, -n3) * smoothstep(0.4, 0.7, open + 0.3 * smoothstep(3.0, 0.5, here.b))', size: [0.8, 1.5], tint: 'vec3(1.0)', through: 0.4 },
    { shape: (() => {
      const m = new Mould(LEAF);
      card(m, V(-0.5, 0.05, 0), V(1, 0.05, 0).normalize(), V(0, 0.12, 1).normalize(), 1, 1, CELLS.leaf[1], [1, 0, 0], 0.16, 2);
      return m;
    })(), count: 2600, span: 20, likes: '0.12 + 0.6 * smoothstep(0.0, 0.5, n2)', size: [0.028, 0.05], tint: 'mix(vec3(0.62, 0.38, 0.22), vec3(1.0, 0.85, 0.5), vTone)', through: 0.25, flat: true },
  ];
  for (const { shape, count: most, span, likes, size, tint, through, flat } of carpets) {
    const count = Math.round(most * dense);
    const g = new THREE.InstancedBufferGeometry().copy(shape.geometry() as THREE.InstancedBufferGeometry);
    g.instanceCount = count;
    const at = new Float32Array(count * 4);
    // Evenly spread, and yet not in rows.
    const across = Math.ceil(Math.sqrt(count));
    for (let i = 0; i < count; i++) at.set([(((i % across) + roll()) / across) * span, ((Math.floor(i / across) + roll()) / across) * span, roll() * Math.PI * 2, roll()], i * 4);
    g.setAttribute('at', new THREE.InstancedBufferAttribute(at, 4));
    const mesh = new THREE.Mesh(g, plain(air.now, {
      uniforms, side: THREE.DoubleSide, alphaToCoverage: true, defines: { THROUGH: through.toFixed(2), SUNNY: '0.9' },
      vertexShader: /* glsl */`
        in vec3 leaf; in vec4 at;
        out vec3 vWorld, vUp, vLeaf; out vec2 vUv; out float vTone;
        uniform float clock, wind; uniform vec2 centre; uniform sampler2D openSky;
        ${ON_MAP}
        float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
        float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y) * 2.0 - 1.0; }
        void main() {
          const float SPAN = ${span.toFixed(1)};
          vec2 p = centre + mod(at.xy - centre, SPAN) - 0.5 * SPAN;
          vec4 here = landAt(p);
          vec2 q = (p - vec2(0.0, -15.0)) / 176.0 + 0.5;
          float open = textureLod(openSky, q, 0.0).r;
          float n = soft(p * 0.9), n2 = soft(p * 0.42 + 31.0), n3 = soft(p * 0.33 + 77.0);
          float likes = ${likes};
          float k = smoothstep(SPAN * 0.5, SPAN * 0.4, length(p - centre)) * step(at.w, likes) * step(${flat ? '0.0' : '0.12'}, here.b);
          // Few dare to grow where the reader sits.
          ${flat ? '' : 'k *= smoothstep(1.2, 3.4, length(p - vec2(0.1, 0.2)) + n * 0.6);'}
          float turn = at.z; mat2 r = mat2(cos(turn), sin(turn), -sin(turn), cos(turn));
          float tone = fract(at.w * 37.0 + at.z);
          vec3 l = position * mix(${size[0].toFixed(3)}, ${size[1].toFixed(3)}, tone) * k;
          l.xz = r * l.xz;
          vec2 e = vec2(0.25, 0.0);
          vec2 slope = vec2(landAt(p + e.xy).r - landAt(p - e.xy).r, landAt(p + e.yx).r - landAt(p - e.yx).r) * 2.0;
          vec3 foot = vec3(p.x, here.r + dot(l.xz, slope), p.y);
          ${BLOW}
          vec3 w = foot + l;
          w.xz += sway * l.y * l.y * 1.1 * leaf.y;
          vWorld = w; vUp = normalize(vec3(-slope.x, 1.0, -slope.y)); vLeaf = leaf; vUv = uv; vTone = tone;
          vLeaf.x *= ${flat ? '1.0' : 'mix(0.55, 1.0, smoothstep(0.0, 0.1, position.y))'};
          gl_Position = k > 0.0 ? projectionMatrix * viewMatrix * vec4(w, 1.0) : vec4(0.0, 0.0, 2.0, 1.0);
        }`,
      fragmentShader: PLANT(tint, '1.0'),
    }));
    mesh.frustumCulled = false;
    group.add(mesh);
  }

  /* Ferns: fronds that rise from the middle, lean out and hang over. */
  const fern = (n: number, steps: number, stout: number) => {
    const m = new Mould(LEAF);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 * 1.02 + roll.between(-0.25, 0.25);
      const out = V(Math.cos(a), 0, Math.sin(a)), across = V(-Math.sin(a), 0, Math.cos(a)).addScaledVector(V(0, 1, 0), roll.between(-0.25, 0.25)).normalize();
      const long = roll.between(0.7, 1.05), wide = long * 0.13 * stout;
      const rise = roll.between(0.95, 1.25), droop = roll.between(1.3, 2);
      const cell = roll.pick(CELLS.fern), beat = roll();
      const p = V(out.x * 0.03, 0, out.z * 0.03);
      const first = m.count;
      for (let k = 0; k <= steps; k++) {
        const t = k / steps, pitch = rise - droop * t ** 1.3;
        const along = out.clone().multiplyScalar(Math.cos(pitch)).addScaledVector(V(0, 1, 0), Math.sin(pitch));
        const up = across.clone().cross(along).normalize();
        if (up.y < 0) up.negate();
        for (const s of [-1, 0, 1]) {
          const at = p.clone().addScaledVector(across, s * wide).addScaledVector(up, Math.abs(s) * wide * 0.28);
          const [x, y, w, h] = cell;
          m.point(at, up.clone().addScaledVector(across, -s * 0.3).normalize(), (x + 2 + ((s + 1) / 2) * (w - 4)) / 2048, 1 - (y + h - 2 - t * (h - 4)) / 2048, { leaf: [0.35 + 0.65 * Math.min(1, t * 1.6), t, beat] });
        }
        if (k) for (const s of [0, 1]) {
          const c = first + k * 3 + s;
          m.quad(c - 3, c - 2, c + 1, c);
        }
        p.addScaledVector(along, long / steps);
      }
    }
    return m;
  };
  /** Three of them, and a simpler one for each to stand in for it from further off. */
  const NEAR = 13;
  const fernShapes = [9, 11, 12].flatMap((n) => [fern(n, 7, 1), fern(7, 3, 1.25)]);
  const fernLeaves = plain(air.now, {
    uniforms, side: THREE.DoubleSide, alphaToCoverage: true, defines: { THROUGH: '0.75', SUNNY: '0.9' },
    vertexShader: /* glsl */`
      in vec3 leaf; in float tone;
      out vec3 vWorld, vUp, vLeaf; out vec2 vUv; out float vTone; uniform float clock, wind;
      void main() {
        vec4 w = instanceMatrix * vec4(position, 1.0);
        vec3 foot = instanceMatrix[3].xyz;
        ${BLOW}
        w.xz += sway * leaf.y * leaf.y * 0.028; w.y += sway.x * leaf.y * 0.012;
        vWorld = w.xyz; vUp = normalize(mat3(instanceMatrix) * normal + vec3(0.0, 0.6, 0.0)); vLeaf = leaf; vUv = uv; vTone = tone;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: PLANT('mix(vec3(0.72, 0.95, 0.55), vec3(1.15, 1.1, 0.6), vTone)', '1.0'),
  });
  const matrixOf = ({ x, y, z, turn, size }: { x: number; y: number; z: number; turn: number; size: number }) =>
    new THREE.Matrix4().compose(V(x, y - 0.01, z), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), turn), V(size, size, size));
  const fronds = fernShapes.map((shape, i) => {
    const mine = ferns.filter((f) => f.form % 3 === i >> 1).map((f) => ({ ...f, matrix: matrixOf(f) }));
    const g = shape.geometry();
    const tone = new THREE.InstancedBufferAttribute(new Float32Array(mine.length), 1);
    g.setAttribute('tone', tone);
    const mesh = new THREE.InstancedMesh(g, fernLeaves, mine.length);
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    group.add(mesh);
    return { mesh, mine, tone, off: i % 2 };
  });

  /* Mushrooms. */
  const caps = [0, 1].map((form) => {
    const m = new Mould({ tint: 3 });
    // Its outline from the foot over the stem to the cap: radius, height, colour.
    const white = [0.78, 0.7, 0.58], under = [0.5, 0.4, 0.28];
    const cap = form ? [0.42, 0.16, 0.05] : [0.5, 0.035, 0.015];
    const line: [number, number, number[]][] = [[0.011, -0.01, white], [0.009, 0.02, white], [0.0075, 0.045, white], [0.0085, 0.052, under], [0.03, 0.05, under], [0.034, 0.054, cap], [0.031, 0.064, cap], [0.022, 0.074, cap], [0.01, 0.0795, cap], [0, 0.081, cap]];
    const sides = 10;
    line.forEach(([r, y, tint], i) => {
      const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]];
      for (let k = 0; k <= sides; k++) {
        const t = (k / sides) * Math.PI * 2;
        m.point(V(Math.cos(t) * r, y, Math.sin(t) * r), V((b[1] - a[1]) * Math.cos(t), a[0] - b[0], (b[1] - a[1]) * Math.sin(t)).normalize(), k / sides, i, { tint });
        if (i && k) { const c = m.count - 1; m.quad(c - 1, c - sides - 2, c - sides - 1, c); }
      }
    });
    return m.geometry();
  });
  const flesh = plain(air.now, {
    vertexShader: 'in vec3 tint; out vec3 vWorld, vN, vTint, vL; void main() { vec4 w = instanceMatrix * vec4(position, 1.0); vWorld = w.xyz; vL = position; vN = mat3(instanceMatrix) * normal; vTint = tint; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: /* glsl */`
      in vec3 vWorld, vN, vTint, vL; layout(location = 0) out vec4 colour; ${AIR}
      void main() {
        vec3 n = normalize(vN), v = normalize(cameraPosition - vWorld), c = vTint;
        if (SPOTS > 0.5 && vL.y > 0.056) { vec2 q = vL.xz / 0.0105; vec2 i = floor(q), f = fract(q) - 0.5; float h = dither(i * 7.0 + 3.0); c = mix(c, vec3(0.75, 0.7, 0.6), smoothstep(0.32, 0.2, length(f - (h - 0.5) * 0.3)) * step(0.35, h)); }
        float s = sunAt(vWorld, n);
        colour.rgb = c * (sunLight * s * max(0.0, dot(n, sunWay) * 0.85 + 0.15) + skyOn(vWorld, n) * smoothstep(-0.02, 0.05, vL.y) + lampsOn(vWorld, n));
        colour.rgb += sunLight * s * 0.05 * pow(max(dot(n, normalize(v + sunWay)), 0.0), 40.0) * 3.0;
        colour.a = 1.0;
      }`,
  });
  caps.forEach((g, form) => {
    const mine = mushrooms.filter((m) => m.form === form);
    const m = flesh.clone();
    Object.assign(m.uniforms, air.now);
    m.defines = { SPOTS: form ? '0.0' : '1.0' };
    const mesh = new THREE.InstancedMesh(g, m, mine.length);
    mine.forEach((s, i) => mesh.setMatrixAt(i, matrixOf({ ...s, size: s.size * 1.3 })));
    group.add(mesh);
  });

  /* What people have planted. Where `leaf` says 2, white flowers are red. */
  const potted = plain(air.now, {
    uniforms, side: THREE.DoubleSide, alphaToCoverage: true, defines: { THROUGH: '0.6', SUNNY: '0.9' },
    vertexShader: /* glsl */`
      in vec3 leaf; out vec3 vWorld, vUp, vLeaf; out vec2 vUv; out float vTone; uniform float clock, wind;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        w.xz += vec2(sin(clock * 1.9 + leaf.z * 6.0), cos(clock * 1.4 + leaf.z * 9.0)) * leaf.y * 0.006 * wind;
        vWorld = w.xyz; vUp = normalize(mat3(modelMatrix) * vec3(0.0, 0.7, 0.7)); vLeaf = leaf; vUv = uv; vTone = leaf.z;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: PLANT('(vTone > 1.5 ? vec3(0.62, 0.05, 0.045) : vec3(0.55, 0.85, 0.5))', '1.0').replace('0.8 + 0.4 * vTone', '1.0'),
  });

  const frustum = new THREE.Frustum(), view = new THREE.Matrix4(), ball = new THREE.Sphere(V(0, 0, 0), 1.3), ahead = V(0, 0, 0);
  return {
    group, potted,
    arrange(camera: THREE.PerspectiveCamera): void {
      camera.getWorldDirection(ahead);
      ahead.y = 0;
      ahead.normalize();
      centre.value.set(camera.position.x + ahead.x * 5, camera.position.z + ahead.z * 5);
      frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      for (const { mesh, mine, tone, off } of fronds) {
        let n = 0;
        for (const f of mine) {
          const far = Math.hypot(f.x - camera.position.x, f.z - camera.position.z);
          if (far > 48 || +(far > NEAR) !== off) continue;
          ball.center.set(f.x, f.y + 0.4, f.z);
          if (!frustum.intersectsSphere(ball)) continue;
          mesh.setMatrixAt(n, f.matrix);
          tone.setX(n++, f.tint);
        }
        mesh.count = n;
        mesh.visible = n > 0;
        mesh.instanceMatrix.needsUpdate = tone.needsUpdate = true;
      }
    },
  };
}
