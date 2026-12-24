import * as THREE from 'three';
import { GLSL3 } from 'three';
import { AIR, type Air } from './air';

/*
 * From the woods to the screen. The scene is drawn into a picture of its own; then the air is
 * put into it, lit wherever the sun finds a way between the crowns; corners are darkened,
 * lights get their glow, and the eye gets used to the brightness of the hour.
 */
const FULL = 'out vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const triangle = new THREE.BufferGeometry();
triangle.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));

export function picture(renderer: THREE.WebGLRenderer, air: Air, world: THREE.Scene, camera: THREE.PerspectiveCamera) {
  const eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const sheet = (options: THREE.ShaderMaterialParameters) => {
    const material = new THREE.ShaderMaterial({ glslVersion: GLSL3, vertexShader: FULL, depthTest: false, depthWrite: false, toneMapped: false, ...options });
    const mesh = new THREE.Mesh(triangle, material);
    mesh.frustumCulled = false;
    const scene = new THREE.Scene();
    scene.add(mesh);
    return { scene, material, uniforms: material.uniforms };
  };
  const half16 = { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false };
  const main = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
  main.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
  const mist = [0, 1].map(() => new THREE.WebGLRenderTarget(2, 2, { ...half16, count: 2 }));
  const LEVELS = 5;
  const glow = Array.from({ length: LEVELS }, () => new THREE.WebGLRenderTarget(2, 2, half16));

  const lens = { depth: { value: main.depthTexture }, inverse: { value: new THREE.Matrix4() }, eyeAt: { value: new THREE.Vector3() }, near: { value: 0.05 }, far: { value: 400 }, size: { value: new THREE.Vector2() }, tall: { value: 1 } };
  const LENS = /* glsl */`
    uniform highp sampler2D depth; uniform mat4 inverse; uniform vec3 eyeAt; uniform float near, far, tall; uniform vec2 size;
    float away(float z) { return near * far / (far - z * (far - near)); }
    vec3 placeOf(vec2 uv, float z) { vec4 p = inverse * vec4(vec3(uv, z) * 2.0 - 1.0, 1.0); return p.xyz / p.w; }`;
  const haze = sheet({
    uniforms: { ...air.now, ...lens }, defines: { STEPS: 14 },
    fragmentShader: /* glsl */`
      in vec2 vUv; layout(location = 0) out vec4 light; layout(location = 1) out vec4 corner;
      ${AIR}${LENS}
      float hash(vec3 q) { q = fract(q * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float soft(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
          mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
      void main() {
        // The middle of one of the four dots this one stands for.
        ivec2 dot0 = min(ivec2(gl_FragCoord.xy) * 2, ivec2(size) - 1);
        vec2 uv = (vec2(dot0) + 0.5) / size;
        float z = texelFetch(depth, dot0, 0).r;
        vec3 p = placeOf(uv, z), d = p - eyeAt;
        float span = length(d); d /= span;
        float end = min(span, 95.0);
        float g = dither(gl_FragCoord.xy);
        // How the haze throws light on: mostly ahead.
        float c = dot(d, sunWay);
        float phase = 0.17 / pow(1.27 - c, 1.5) + 0.08;
        vec3 sum = vec3(0.0); float left = 1.0, before = 0.0;
        for (int i = 0; i < STEPS; i++) {
          float t = (float(i) + g) / float(STEPS); t = end * t * t * 0.75 + end * t * 0.25;
          float next = (float(i) + 1.0) / float(STEPS); next = end * next * next * 0.75 + end * next * 0.25;
          vec3 q = eyeAt + d * t;
          float drift = soft(vec3(q.x * 0.16 + clock * 0.035, q.y * 0.4, q.z * 0.16 - clock * 0.02));
          float thick = 0.0026 * haze * exp(-max(q.y, 0.0) * 0.045) + 0.0095 * mist * exp(-max(q.y + 0.7, 0.0) / 1.15) * smoothstep(0.2, 0.85, drift);
          vec3 w = inMap(wideAt, q).xyz; w.z -= 0.0015;
          float lit = inside(w.xy, 0.01) > 0.0 ? texture(wideShade, w) : 0.5;
          float open = openTo(q);
          vec3 l = sunLight * lit * phase + mix(rimLight, skyLight, 0.5) * (0.06 + 0.34 * open);
          float pass = exp(-thick * (next - before));
          sum += l * left * (1.0 - pass);
          left *= pass; before = next;
        }
        // Lamps glow in it, however far apart the steps are.
        for (int i = 0; i < ${2}; i++) {
          vec3 o = lampAt[i].xyz - eyeAt; float b = dot(o, d), h = sqrt(max(dot(o, o) - b * b, 0.0)) + 0.06;
          sum += lampLight[i] * vec3(1.0, 0.72, 0.7) * (0.005 * haze + 0.006 * mist) * (atan((end - b) / h) + atan(b / h)) / h * 0.5;
        }
        light = vec4(sum, left);
        /* Corners: how much of what is round a point stands above it. */
        float hollow = 0.0;
        if (z < 0.99999 && span < 45.0) {
          vec2 e = 2.0 / size;
          float zr = texelFetch(depth, min(dot0 + ivec2(1, 0), ivec2(size) - 1), 0).r, zl = texelFetch(depth, max(dot0 - ivec2(1, 0), ivec2(0)), 0).r;
          float zu = texelFetch(depth, min(dot0 + ivec2(0, 1), ivec2(size) - 1), 0).r, zd = texelFetch(depth, max(dot0 - ivec2(0, 1), ivec2(0)), 0).r;
          vec2 one = 1.0 / size;
          vec3 dx = abs(zr - z) < abs(zl - z) ? placeOf(uv + vec2(one.x, 0.0), zr) - p : p - placeOf(uv - vec2(one.x, 0.0), zl);
          vec3 dy = abs(zu - z) < abs(zd - z) ? placeOf(uv + vec2(0.0, one.y), zu) - p : p - placeOf(uv - vec2(0.0, one.y), zd);
          vec3 n = normalize(cross(dx, dy));
          float reach = clamp(span * 0.09, 0.09, 0.8);
          float r = min(reach / span * tall, 0.16);
          float turn = g * 6.2831853, seen = 0.0;
          for (int i = 0; i < 9; i++) {
            float k = (float(i) + 0.5 + 0.5 * g) / 9.5, a = turn + float(i) * 2.399963;
            vec2 q = uv + vec2(cos(a) * size.y / size.x, sin(a)) * r * k;
            if (q.x <= 0.0 || q.y <= 0.0 || q.x >= 1.0 || q.y >= 1.0) continue;
            vec3 o = placeOf(q, textureLod(depth, q, 0.0).r) - p;
            float l = length(o);
            seen += max(0.0, dot(o, n) / l - 0.12) * smoothstep(reach * 1.6, reach * 0.5, l);
          }
          hollow = clamp(seen / 9.0 * 2.1, 0.0, 1.0) * smoothstep(45.0, 25.0, span);
        }
        corner = vec4(1.0 - hollow, 0.0, 0.0, 1.0);
      }`,
  });
  const smooth = sheet({
    uniforms: { ...lens, light: { value: mist[0].textures[0] }, corner: { value: mist[0].textures[1] } },
    fragmentShader: /* glsl */`
      in vec2 vUv; layout(location = 0) out vec4 lightOut; layout(location = 1) out vec4 cornerOut;
      uniform sampler2D light, corner; ${LENS}
      void main() {
        ivec2 at = ivec2(gl_FragCoord.xy), most = textureSize(light, 0) - 1;
        float here = away(texelFetch(depth, min(at * 2, ivec2(size) - 1), 0).r);
        vec4 l = vec4(0.0); float c = 0.0, sum = 0.0;
        for (int y = -2; y < 3; y++) for (int x = -2; x < 3; x++) {
          ivec2 q = clamp(at + ivec2(x, y), ivec2(0), most);
          float d = away(texelFetch(depth, min(q * 2, ivec2(size) - 1), 0).r);
          float w = exp(-abs(d - here) / (0.03 * here + 0.02)) + 1e-4;
          l += texelFetch(light, q, 0) * w; c += texelFetch(corner, q, 0).r * w; sum += w;
        }
        lightOut = l / sum; cornerOut = vec4(c / sum);
      }`,
  });
  const down = sheet({
    uniforms: { from: { value: null }, one: { value: new THREE.Vector2() }, first: { value: 0 } },
    fragmentShader: /* glsl */`
      in vec2 vUv; out vec4 colour; uniform sampler2D from; uniform vec2 one; uniform float first;
      vec3 get(vec2 o) { vec3 c = texture(from, vUv + o * one).rgb; return first > 0.5 ? min(c, vec3(24.0)) / (1.0 + max(c.r, max(c.g, c.b)) * 0.05) : c; }
      void main() { colour = vec4(get(vec2(0.0)) * 0.5 + 0.125 * (get(vec2(1.0)) + get(vec2(-1.0)) + get(vec2(1.0, -1.0)) + get(vec2(-1.0, 1.0))), 1.0); }`,
  });
  const up = sheet({
    uniforms: { from: { value: null }, one: { value: new THREE.Vector2() }, share: { value: 1 } }, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    fragmentShader: /* glsl */`
      in vec2 vUv; out vec4 colour; uniform sampler2D from; uniform vec2 one; uniform float share;
      void main() {
        vec3 c = texture(from, vUv + vec2(-2.0, 0.0) * one).rgb + texture(from, vUv + vec2(2.0, 0.0) * one).rgb + texture(from, vUv + vec2(0.0, 2.0) * one).rgb + texture(from, vUv - vec2(0.0, 2.0) * one).rgb;
        c += 2.0 * (texture(from, vUv + one).rgb + texture(from, vUv - one).rgb + texture(from, vUv + vec2(one.x, -one.y)).rgb + texture(from, vUv + vec2(-one.x, one.y)).rgb);
        colour = vec4(c / 12.0 * share, 1.0);
      }`,
  });
  const last = sheet({
    uniforms: { ...lens, drawn: { value: main.texture }, light: { value: mist[1].textures[0] }, corner: { value: mist[1].textures[1] }, glow: { value: glow[0].texture }, exposure: { value: 1 }, close: { value: 0 } },
    fragmentShader: /* glsl */`
      in vec2 vUv; out vec4 colour;
      uniform sampler2D drawn, light, corner, glow; uniform float exposure, close; ${LENS}
      // AgX, after Troy Sobotka, in the fit by Benjamin Wrensch; with a little more bite.
      vec3 tone(vec3 c) {
        const mat3 into = mat3(0.842479062253094, 0.0423282422610123, 0.0423756549057051, 0.0784335999999992, 0.878468636469772, 0.0784336, 0.0792237451477643, 0.0791661274605434, 0.879142973793104);
        const mat3 back = mat3(1.19687900512017, -0.0528968517574562, -0.0529716355144438, -0.0980208811401368, 1.15190312990417, -0.0980434501171241, -0.0990297440797205, -0.0989611768448433, 1.15107367264116);
        c = clamp((log2(max(into * c, vec3(1e-10))) + 12.47393) / 16.5, 0.0, 1.0);
        vec3 x2 = c * c, x4 = x2 * x2;
        c = 15.5 * x4 * x2 - 40.14 * x4 * c + 31.96 * x4 - 6.868 * x2 * c + 0.4298 * x2 + 0.1191 * c - 0.00232;
        c = pow(max(c, vec3(0.0)), vec3(1.2));
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        return pow(max(back * max(l + (c - l) * 1.3, vec3(0.0)), vec3(0.0)), vec3(2.2));
      }
      void main() {
        ivec2 at = ivec2(gl_FragCoord.xy);
        vec3 c = texelFetch(drawn, at, 0).rgb;
        float here = away(texelFetch(depth, at, 0).r);
        // Take the air from those of the four dots around that are as far away.
        vec2 p = gl_FragCoord.xy * 0.5 - 0.5; ivec2 b = ivec2(floor(p)), most = textureSize(light, 0) - 1; vec2 f = fract(p);
        vec4 l = vec4(0.0); float k = 0.0, sum = 0.0;
        for (int i = 0; i < 4; i++) {
          ivec2 o = ivec2(i & 1, i >> 1), q = clamp(b + o, ivec2(0), most);
          float d = away(texelFetch(depth, min(q * 2, ivec2(size) - 1), 0).r);
          float w = (o.x == 1 ? f.x : 1.0 - f.x) * (o.y == 1 ? f.y : 1.0 - f.y) + 0.001;
          w *= exp(-abs(d - here) / (0.04 * here + 0.02)) + 1e-4;
          l += texelFetch(light, q, 0) * w; k += texelFetch(corner, q, 0).r * w; sum += w;
        }
        l /= sum; k /= sum;
        c = c * mix(1.0, k, 0.85) * l.a + l.rgb;
        c = mix(c, texture(glow, vUv).rgb * 0.5, 0.045);
        vec2 e = vUv - 0.5;
        c *= exposure * (1.0 - 0.42 * dot(e, e));
        // Over a page: black ink on paper that stays as light as it is.
        c = mix(c, c * pow(clamp(dot(c, vec3(0.2126, 0.7152, 0.0722)) / 0.62, 0.02, 1.3), 0.55), close);
        c = tone(c);
        c = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0031308)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
        colour = vec4(c + (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0, 1.0);
      }`,
  });
  last.scene.matrixAutoUpdate = false;

  const size = new THREE.Vector2(), old = new THREE.Vector2();
  const draw = (what: { scene: THREE.Scene }, to: THREE.WebGLRenderTarget, clear = true) => {
    renderer.setRenderTarget(to);
    renderer.autoClear = clear;
    renderer.render(what.scene, eye);
  };
  return {
    /** What is left to be drawn on the screen. */
    scene: last.scene,
    /** The woods as they are without air and glow, for whoever has to look at them again. */
    main,
    /** `close`: from 0 to 1, whether there is nothing to be seen but a page. */
    take(exposure: number, close: number): void {
      renderer.getDrawingBufferSize(size);
      if (!size.equals(old)) {
        old.copy(size);
        main.setSize(size.x, size.y);
        const [w, h] = [Math.ceil(size.x / 2), Math.ceil(size.y / 2)];
        for (const t of mist) t.setSize(w, h);
        glow.forEach((t, i) => t.setSize(Math.max(1, w >> i), Math.max(1, h >> i)));
        lens.size.value.copy(size);
      }
      const { autoClear } = renderer, target = renderer.getRenderTarget();
      renderer.setRenderTarget(main);
      renderer.autoClear = true;
      renderer.render(world, camera);
      air.bind();
      lens.inverse.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
      lens.eyeAt.value.copy(camera.position);
      lens.near.value = camera.near;
      lens.far.value = camera.far;
      lens.tall.value = camera.projectionMatrix.elements[5] / 2;
      draw(haze, mist[0]);
      draw(smooth, mist[1]);
      glow.forEach((t, i) => {
        const from = i ? glow[i - 1] : main;
        down.uniforms.from.value = from.texture;
        down.uniforms.one.value.set(1 / from.width, 1 / from.height);
        down.uniforms.first.value = i ? 0 : 1;
        draw(down, t);
      });
      for (let i = LEVELS - 1; i > 0; i--) {
        up.uniforms.from.value = glow[i].texture;
        up.uniforms.one.value.set(1 / glow[i].width, 1 / glow[i].height);
        up.uniforms.share.value = i === 1 ? 0.35 : 0.8;
        draw(up, glow[i - 1], false);
      }
      last.uniforms.exposure.value = exposure;
      last.uniforms.close.value = close;
      renderer.setRenderTarget(target);
      renderer.autoClear = autoClear;
    },
    parts: [haze, smooth, down, up, last],
  };
}
