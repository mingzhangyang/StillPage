import * as THREE from 'three';
import { GLSL3 } from 'three';
import { warm } from './warm';

/* Pictures worked out dot by dot, with nothing in them but a sheet that fills the view. */

const FULL = 'out vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const triangle = new THREE.BufferGeometry();
triangle.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
const eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

/** The fragment shader finds in `vUv` where on the sheet it is. */
export function sheet(options: THREE.ShaderMaterialParameters) {
  const material = new THREE.ShaderMaterial({ glslVersion: GLSL3, vertexShader: FULL, depthTest: false, depthWrite: false, toneMapped: false, ...options });
  const mesh = new THREE.Mesh(triangle, material);
  mesh.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(mesh);
  return { scene, material, uniforms: material.uniforms };
}

/** Get the shaders of these ready, to paint them into a picture, or on the screen. */
export const warmSheets = (renderer: THREE.WebGLRenderer, all: { scene: THREE.Scene }[], into: THREE.WebGLRenderTarget | null): Promise<unknown> =>
  Promise.all(all.map(({ scene }) => warm(renderer, scene, eye, into)));

/** Paint it `into` a picture, or into one layer of a solid one, over what is there already if `clear` is false. */
export function paint(renderer: THREE.WebGLRenderer, what: { scene: THREE.Scene }, into: THREE.WebGLRenderTarget | THREE.WebGL3DRenderTarget, { clear = true, layer = 0 } = {}): void {
  const { autoClear } = renderer, target = renderer.getRenderTarget();
  renderer.setRenderTarget(into, layer);
  renderer.autoClear = clear;
  renderer.render(what.scene, eye);
  renderer.setRenderTarget(target);
  renderer.autoClear = autoClear;
}
