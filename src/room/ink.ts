import type { Material } from 'three';

/** Dots of the picture of a page that each dot of the screen looks at, across and down. */
const TAPS = 4;

/*
 * Small letters turn grey and soft when they are looked up like any other picture: a copy at half
 * the size is taken for them, and that once more from between its dots. So add up just what lies
 * under each dot of the screen, the way letters are drawn everywhere else.
 */
const LETTERS = /* glsl */`
#ifdef USE_MAP
{
  vec2 across = dFdx(vMapUv), down = dFdy(vMapUv);
  vec4 sum = vec4(0.0);
  for (int i = 0; i < ${TAPS * TAPS}; i++) {
    vec2 at = (vec2(i % ${TAPS}, i / ${TAPS}) + 0.5) / ${TAPS}.0 - 0.5;
    vec4 dot0 = textureGrad(map, vMapUv + across * at.x + down * at.y, across / ${TAPS}.0, down / ${TAPS}.0);
    sum += vec4(dot0.rgb * dot0.a, dot0.a);
  }
  float ink = sum.a / ${TAPS * TAPS}.0;
  #ifndef TONE_MAPPING
    // Drawn into a picture of its own, ink and paper are mixed as light, and the paper outshines a thin stroke. Give it back the weight it has in print.
    ink = 1.0 - pow(1.0 - min(ink, 1.0), 1.6);
  #endif
  diffuseColor *= vec4(sum.rgb / max(sum.a, 1e-4), ink);
}
#endif`;

/** For the material of what is printed, once it is lit: letters as sharp as the screen can show them, in ink that has no shine. */
export function inked<T extends Material>(type: T): T {
  const finish = type.onBeforeCompile, key = type.customProgramCacheKey();
  type.customProgramCacheKey = () => `${key} in ink`;
  type.onBeforeCompile = (shader, renderer) => {
    finish.call(type, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', LETTERS)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        material.specularColor = material.specularColorBlended = vec3(0.0);
        material.specularF90 = 0.0;`);
  };
  return type;
}
