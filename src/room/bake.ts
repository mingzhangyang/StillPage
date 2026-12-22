import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { EYE, LIGHT } from './light';

/** Pack linear RGB into the shared-exponent format read by `loadLight`. */
function pack(r: number, g: number, b: number): number {
  const max = Math.max(r, g, b, 1e-9);
  let exponent = Math.max(-16, Math.floor(Math.log2(max))) + 16;
  if (Math.round(max / 2 ** (exponent - 24)) === 512) exponent++;
  const scale = 2 ** (exponent - 24);
  const part = (v: number) => Math.min(511, Math.round(v / scale));
  return ((exponent << 27) | (part(b) << 18) | (part(g) << 9) | part(r)) >>> 0;
}

/**
 * Work out how the finished room lights itself, for public/room/light.bin.
 * Development only: open `/?bake` after changing the room or its lamps.
 */
export function bakeLight(renderer: THREE.WebGLRenderer, scene: THREE.Scene): Uint32Array<ArrayBuffer> {
  scene.environment = null;
  const pmrem = new THREE.PMREMGenerator(renderer);
  // Each pass adds light that has bounced once more.
  for (let bounce = 0; bounce < 2; bounce++) {
    scene.environment = pmrem.fromScene(scene, 0, 0.05, 20, { position: EYE }).texture;
  }

  const cube = new THREE.WebGLCubeRenderTarget(512, { type: THREE.HalfFloatType });
  const camera = new THREE.CubeCamera(0.05, 20, cube);
  camera.position.copy(EYE);
  const toneMapping = renderer.toneMapping;
  renderer.toneMapping = THREE.NoToneMapping;
  camera.update(renderer, scene);

  // Unroll the cube into a panorama, in the layout three.js expects of one.
  const { width, height } = LIGHT;
  const target = new THREE.WebGLRenderTarget(width, height, { type: THREE.FloatType });
  const quad = new FullScreenQuad(
    new THREE.ShaderMaterial({
      uniforms: { cube: { value: cube.texture } },
      vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `
        uniform samplerCube cube;
        varying vec2 at;
        vec3 look(vec2 p) {
          float a = (p.x - 0.5) * 6.28318531, b = (p.y - 0.5) * 3.14159265;
          vec3 d = vec3(cos(b) * cos(a), sin(b), cos(b) * sin(a));
          return textureCube(cube, vec3(-d.x, d.yz)).rgb;
        }
        void main() {
          vec3 sum = vec3(0.0);
          for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++)
            sum += look(at + (vec2(x, y) - 1.5) / 4.0 / vec2(${width}.0, ${height}.0));
          gl_FragColor = vec4(sum / 16.0, 1.0);
        }`,
    }),
  );
  renderer.setRenderTarget(target);
  quad.render(renderer);
  const pixels = new Float32Array(width * height * 4);
  renderer.readRenderTargetPixels(target, 0, 0, width, height, pixels);
  renderer.setRenderTarget(null);
  renderer.toneMapping = toneMapping;

  const packed = new Uint32Array(width * height);
  for (let i = 0; i < packed.length; i++) packed[i] = pack(pixels[i * 4], pixels[i * 4 + 1], pixels[i * 4 + 2]);
  return packed;
}
