import * as THREE from 'three';
import { paint, sheet, warmSheets } from './sheet';
import { warm, warmShade } from './warm';

/*
 * From a place out of doors to the screen. The scene is drawn into a picture of its own; then the
 * air is put into it, with whatever hangs in it and is lit there; corners are darkened, lights get
 * their glow, and the eye gets used to the brightness of the hour.
 */
export interface Veil {
  uniforms: Record<string, THREE.IUniform>;
  /** GLSL for `vec4 veil(vec3 d, float end, float g)`: the light that comes from between the eye (`eyeAt`) and what is `end` metres off
   * in the direction `d`, and how much gets through from beyond. `g` is a different number between 0 and 1 for each dot. */
  code: string;
  /** Called before the air is drawn, when all the rest is. */
  ready?: () => void;
  /** Over how many dots the grain left by `g` is spread to each side. */
  spread: number;
  /** Those further away count for less. */
  crisp?: boolean;
  /** Things stand dark before something bright, or bright before something dark: smooth the steps along their edges. */
  edges?: boolean;
}
/** Looking up changes the contrast faster than the eye adjusts to the light.
 * With reduced motion or on the first frame the new view is already at rest. */
export class Exposure {
  gain = 1;
  close = 1;

  adapt(over: boolean, target: number, dt: number): void {
    this.gain = dt ? THREE.MathUtils.damp(this.gain, target, 3.2, dt) : target;
    this.close = dt ? THREE.MathUtils.damp(this.close, +over, 10, dt) : +over;
  }
}

export function picture(renderer: THREE.WebGLRenderer, world: THREE.Scene, camera: THREE.PerspectiveCamera, veil: Veil) {
  const half16 = { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false };
  const main = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
  main.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
  const mist = [0, 1].map(() => new THREE.WebGLRenderTarget(2, 2, { ...half16, count: 2 }));
  const LEVELS = 5;
  const glow = Array.from({ length: LEVELS }, () => new THREE.WebGLRenderTarget(2, 2, half16));

  const lens = { depth: { value: main.depthTexture }, seen: { value: main.texture }, inverse: { value: new THREE.Matrix4() }, eyeAt: { value: new THREE.Vector3() }, near: { value: 0.05 }, far: { value: 400 }, size: { value: new THREE.Vector2() }, tall: { value: 1 } };
  const LENS = /* glsl */`
    uniform highp sampler2D depth; uniform sampler2D seen; uniform mat4 inverse; uniform vec3 eyeAt; uniform float near, far, tall; uniform vec2 size;
    // What is painted on the sky says in its alpha how far off it is, in times of what the eye can reach.
    float away(ivec2 at) { float z = texelFetch(depth, at, 0).r; return z < 0.99999 ? near * far / (far - z * (far - near)) : far * max(texelFetch(seen, at, 0).a, 1.0); }
    vec3 placeOf(vec2 uv, float z) { vec4 p = inverse * vec4(vec3(uv, z) * 2.0 - 1.0, 1.0); return p.xyz / p.w; }`;
  const haze = sheet({
    uniforms: { ...veil.uniforms, ...lens },
    fragmentShader: /* glsl */`
      in vec2 vUv; layout(location = 0) out vec4 light; layout(location = 1) out vec4 corner;
      ${LENS}${veil.code}
      void main() {
        // The middle of one of the four dots this one stands for.
        ivec2 dot0 = min(ivec2(gl_FragCoord.xy) * 2, ivec2(size) - 1);
        vec2 uv = (vec2(dot0) + 0.5) / size;
        float z = texelFetch(depth, dot0, 0).r;
        vec3 p = placeOf(uv, z), d = p - eyeAt;
        float span = length(d); d /= span;
        float g = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
        light = veil(d, z < 0.99999 ? span : far * max(texelFetch(seen, dot0, 0).a, 1.0), g);
        /* Corners: how much of what is round a point stands above it. */
        float hollow = 0.0;
        if (z < 0.99999 && span < 45.0) {
          float zr = texelFetch(depth, min(dot0 + ivec2(1, 0), ivec2(size) - 1), 0).r, zl = texelFetch(depth, max(dot0 - ivec2(1, 0), ivec2(0)), 0).r;
          float zu = texelFetch(depth, min(dot0 + ivec2(0, 1), ivec2(size) - 1), 0).r, zd = texelFetch(depth, max(dot0 - ivec2(0, 1), ivec2(0)), 0).r;
          vec2 one = 1.0 / size;
          vec3 dx = abs(zr - z) < abs(zl - z) ? placeOf(uv + vec2(one.x, 0.0), zr) - p : p - placeOf(uv - vec2(one.x, 0.0), zl);
          vec3 dy = abs(zu - z) < abs(zd - z) ? placeOf(uv + vec2(0.0, one.y), zu) - p : p - placeOf(uv - vec2(0.0, one.y), zd);
          vec3 n = cross(dx, dy);
          n /= max(length(n), 1e-12);
          float reach = clamp(span * 0.09, 0.09, 0.8);
          float r = min(reach / span * tall, 0.16);
          float turn = g * 6.2831853, seen = 0.0;
          for (int i = 0; i < 9; i++) {
            float k = (float(i) + 0.5 + 0.5 * g) / 9.5, a = turn + float(i) * 2.399963;
            // Spend more of the nine taps close to contact. Reconstruct at the centre
            // of the actual depth texel so sloping surfaces do not shade themselves.
            float radius = max(1.5, r * size.y * mix(k * k, k, 0.4));
            ivec2 at = dot0 + ivec2(round(vec2(cos(a), sin(a)) * radius));
            if (any(lessThan(at, ivec2(0))) || any(greaterThanEqual(at, ivec2(size)))) continue;
            vec3 o = placeOf((vec2(at) + 0.5) / size, texelFetch(depth, at, 0).r) - p;
            float l = max(length(o), 1e-6);
            seen += max(0.0, dot(o, n) / l - 0.12) * (1.0 - smoothstep(reach * 0.5, reach * 1.6, l));
          }
          hollow = min(seen / 9.0 * 1.85, 0.65) * (1.0 - smoothstep(25.0, 45.0, span));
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
        float here = away(min(at * 2, ivec2(size) - 1));
        vec4 l = vec4(0.0); float c = 0.0, sum = 0.0;
        for (int y = -${veil.spread}; y <= ${veil.spread}; y++) for (int x = -${veil.spread}; x <= ${veil.spread}; x++) {
          ivec2 q = clamp(at + ivec2(x, y), ivec2(0), most);
          float d = away(min(q * 2, ivec2(size) - 1));
          float w = exp(-abs(d - here) / (0.03 * here + 0.02)${veil.crisp ? ' - 0.55 * float(x * x + y * y)' : ''}) + 1e-4;
          l += texelFetch(light, q, 0) * w; c += texelFetch(corner, q, 0).r * w; sum += w;
        }
        lightOut = l / sum; cornerOut = vec4(c / sum);
      }`,
  });
  const down = sheet({
    uniforms: { from: { value: null }, one: { value: new THREE.Vector2() }, first: { value: 0 } },
    fragmentShader: /* glsl */`
      in vec2 vUv; out vec4 colour; uniform sampler2D from; uniform vec2 one; uniform float first;
      vec3 get(vec2 o) {
        vec3 c = texture(from, vUv + o * one).rgb;
        if (first < 0.5) return c;
        // A single dot that is not a number would spread with the glow, and black out half the picture.
        if (any(isnan(c))) return vec3(0.0);
        return min(c, vec3(24.0)) / (1.0 + max(c.r, max(c.g, c.b)) * 0.05);
      }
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
    uniforms: { ...lens, light: { value: mist[1].textures[0] }, corner: { value: mist[1].textures[1] }, glow: { value: glow[0].texture }, exposure: { value: 1 }, close: { value: 0 } },
    fragmentShader: /* glsl */`
      in vec2 vUv; out vec4 colour;
      uniform sampler2D light, corner, glow; uniform float exposure, close; ${LENS}
      // AgX, after Troy Sobotka, in the fit by Benjamin Wrensch; with a little more bite.
      vec3 tone(vec3 c, float nearby) {
        const mat3 into = mat3(0.842479062253094, 0.0423282422610123, 0.0423756549057051, 0.0784335999999992, 0.878468636469772, 0.0784336, 0.0792237451477643, 0.0791661274605434, 0.879142973793104);
        const mat3 back = mat3(1.19687900512017, -0.0528968517574562, -0.0529716355144438, -0.0980208811401368, 1.15190312990417, -0.0980434501171241, -0.0990297440797205, -0.0989611768448433, 1.15107367264116);
        c = clamp((log2(max(into * c, vec3(1e-10))) + 12.47393) / 16.5, 0.0, 1.0);
        vec3 x2 = c * c, x4 = x2 * x2;
        c = 15.5 * x4 * x2 - 40.14 * x4 * c + 31.96 * x4 - 6.868 * x2 * c + 0.4298 * x2 + 0.1191 * c - 0.00232;
        // A gentler toe in nearby shade. Keep the curve over the page and in the sky.
        float shade = nearby * (1.0 - close) * (1.0 - smoothstep(0.08, 0.47, dot(c, vec3(0.2126, 0.7152, 0.0722))));
        c = pow(max(c, vec3(0.0)), vec3(1.2 - 0.24 * shade));
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        return pow(max(back * max(l + (c - l) * (1.3 - 0.24 * shade), vec3(0.0)), vec3(0.0)), vec3(2.2));
      }
      void main() {
        ivec2 at = ivec2(gl_FragCoord.xy);
        vec3 c = texelFetch(seen, at, 0).rgb;
        float here = away(at);
        // Take the air from those of the four dots around that are as far away.
        vec2 p = gl_FragCoord.xy * 0.5 - 0.5; ivec2 b = ivec2(floor(p)), most = textureSize(light, 0) - 1; vec2 f = fract(p);
        vec4 l = vec4(0.0); float k = 0.0, sum = 0.0;
        for (int i = 0; i < 4; i++) {
          ivec2 o = ivec2(i & 1, i >> 1), q = clamp(b + o, ivec2(0), most);
          float d = away(min(q * 2, ivec2(size) - 1));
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
        c = tone(c, 1.0 - smoothstep(15.0, 45.0, here));
        c = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0031308)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
        colour = vec4(c + (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0, 1.0);
      }`,
  });
  last.scene.matrixAutoUpdate = false;
  // After Timothy Lottes: along an edge, take the colour from between the dots.
  const done = veil.edges ? new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false }) : null;
  const along = done && sheet({
    uniforms: { from: { value: done.texture }, close: last.uniforms.close },
    fragmentShader: /* glsl */`
      in vec2 vUv; out vec4 colour; uniform sampler2D from; uniform float close;
      float bright(vec2 p) { return dot(textureLod(from, p, 0.0).rgb, vec3(0.299, 0.587, 0.114)); }
      void main() {
        vec2 one = 1.0 / vec2(textureSize(from, 0)); vec3 m = textureLod(from, vUv, 0.0).rgb;
        float a = bright(vUv + vec2(-0.5, 0.5) * one * 2.0), b = bright(vUv + one), c = bright(vUv - one), d = bright(vUv + vec2(1.0, -1.0) * one), l = dot(m, vec3(0.299, 0.587, 0.114));
        float low = min(l, min(min(a, b), min(c, d))), high = max(l, max(max(a, b), max(c, d)));
        colour = vec4(m, 1.0);
        // But not the letters on a page.
        if (close > 0.5 || high - low < max(0.045, high * 0.11)) return;
        vec2 way = vec2((c + d) - (a + b), (a + c) - (b + d));
        way = clamp(way / (min(abs(way.x), abs(way.y)) + max((a + b + c + d) * 0.03, 0.008)), -8.0, 8.0) * one;
        vec3 near0 = 0.5 * (textureLod(from, vUv - way / 6.0, 0.0).rgb + textureLod(from, vUv + way / 6.0, 0.0).rgb);
        vec3 wide = near0 * 0.5 + 0.25 * (textureLod(from, vUv - way * 0.5, 0.0).rgb + textureLod(from, vUv + way * 0.5, 0.0).rgb);
        float w = dot(wide, vec3(0.299, 0.587, 0.114));
        colour = vec4(w < low || w > high ? near0 : wide, 1.0);
      }`,
  });
  if (along) along.scene.matrixAutoUpdate = false;

  const size = new THREE.Vector2(), old = new THREE.Vector2();
  const draw = (what: Parameters<typeof paint>[1], to: THREE.WebGLRenderTarget, clear = true) => paint(renderer, what, to, { clear });
  return {
    /** What is left to be drawn on the screen. */
    scene: along ? along.scene : last.scene,
    /** The scene as it is without air and glow, for whoever has to look at them again. */
    main,
    /** `close`: from 0 to 1, whether there is nothing to be seen but a page. */
    take(exposure: number, close: number): void {
      renderer.getDrawingBufferSize(size);
      if (!size.equals(old)) {
        old.copy(size);
        main.setSize(size.x, size.y);
        done?.setSize(size.x, size.y);
        const [w, h] = [Math.ceil(size.x / 2), Math.ceil(size.y / 2)];
        for (const t of mist) t.setSize(w, h);
        glow.forEach((t, i) => t.setSize(Math.max(1, w >> i), Math.max(1, h >> i)));
        lens.size.value.copy(size);
      }
      const { autoClear } = renderer, target = renderer.getRenderTarget();
      renderer.setRenderTarget(main);
      renderer.autoClear = true;
      renderer.render(world, camera);
      veil.ready?.();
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
      if (done) draw(last, done);
      renderer.setRenderTarget(target);
      renderer.autoClear = autoClear;
    },
    /** Get all shaders ready: of the scene and its shade, and of what is made of it afterwards. */
    prepare: (): Promise<unknown> => Promise.all([
      warm(renderer, world, camera, main), warmShade(renderer, world, camera),
      warmSheets(renderer, [haze, smooth, down, up, ...(along ? [last] : [])], main), warmSheets(renderer, [along ?? last], null),
    ]),
  };
}
