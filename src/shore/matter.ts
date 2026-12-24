import * as THREE from 'three';
import { SKY } from './sky';

type Shader = THREE.WebGLProgramParametersWithUniforms;
export type Shared = Record<string, THREE.IUniform>;
export interface Change {
  /** Names the change; materials changed alike share a program. */
  name: string;
  uniforms?: Shared;
  /** Shader code put before `main`, and in place of or after certain chunks of three.js. */
  vertex?: Record<string, string>;
  fragment?: Record<string, string>;
}

/** Everything out here is seen through the same air, and leaves and cloth let light through. */
export function matters(now: Shared) {
  const change = <T extends THREE.Material>(material: T, { name, uniforms = {}, vertex = {}, fragment = {} }: Change): T => {
    material.onBeforeCompile = (shader: Shader) => {
      Object.assign(shader.uniforms, now, uniforms);
      const put = (code: string, parts: Record<string, string>) => {
        for (const [chunk, more] of Object.entries(parts)) {
          if (!code.includes(`#include <${chunk}>`)) throw new Error(`${name}: no ${chunk}`);
          code = code.replace(`#include <${chunk}>`, more.includes('#chunk') ? more.replace('#chunk', `#include <${chunk}>`) : `#include <${chunk}>\n${more}`);
        }
        return code;
      };
      shader.vertexShader = put(shader.vertexShader, vertex);
      shader.fragmentShader = put(shader.fragmentShader, { ...fragment, common: `${SKY}\n${fragment.common ?? ''}`,
        tonemapping_fragment: `vec3 toHere = -vViewPosition * mat3(viewMatrix);\ngl_FragColor.rgb = intoAir(gl_FragColor.rgb, toHere, length(toHere));\n#chunk` });
    };
    material.customProgramCacheKey = () => name;
    return material;
  };
  return {
    change,
    std: (options: THREE.MeshStandardMaterialParameters, more: Partial<Change> = {}) => change(new THREE.MeshStandardMaterial(options), { name: 'aired', ...more }),
    /** Light that falls on the far side of a leaf or of cloth comes through in this colour; `leaf` is GLSL for a vec3. */
    through: (leaf: string) => `#chunk\nreflectedLight.directDiffuse += directLight.color * RECIPROCAL_PI * max(dot(-normal, directLight.direction), 0.0) * ${leaf};`,
  };
}
export type Matters = ReturnType<typeof matters>;
