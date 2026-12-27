import * as THREE from 'three';

/** The covers cut off the light arriving from all round, even under a roof.
 * Work on the actual surface so that gaps between the slats stay clear. */
export function bookContact(surface: THREE.MeshStandardMaterial, toDesk: THREE.Matrix4) {
  // Width of each board, half length, and how much of the left board is down.
  const cover = new THREE.Vector3();
  const finish = surface.onBeforeCompile, key = surface.customProgramCacheKey();
  surface.customProgramCacheKey = () => `${key} under book`;
  surface.onBeforeCompile = (shader, renderer) => {
    finish.call(surface, shader, renderer);
    shader.uniforms.toDesk = { value: toDesk };
    shader.uniforms.cover = { value: cover };
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform mat4 toDesk; uniform vec3 cover;')
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        if (cover.x > 0.0) {
          vec3 p = (toDesk * vec4(cameraPosition - vViewPosition * mat3(viewMatrix), 1.0)).xyz;
          // The right board stays down as the left lifts away from the spine.
          float left = cover.x * cover.z;
          vec2 outside = vec2(max(-left - p.x, p.x - cover.x), abs(p.z) - cover.y);
          float d = length(max(outside, vec2(0.0)));
          float gap = max(0.003 - p.y, 0.0);
          float edge = 1.0 - smoothstep(0.0, 0.008 + gap, d);
          float soft = 1.0 - smoothstep(0.0, 0.028 + gap, d);
          float shade = (0.42 * edge + 0.20 * soft) * (1.0 - smoothstep(0.004, 0.035, abs(p.y)));
          reflectedLight.indirectDiffuse *= 1.0 - shade;
          reflectedLight.indirectSpecular *= 1.0 - shade;
        }`);
  };
  return (size: THREE.Vector3 | null, fold = 0) => {
    if (!size) cover.setScalar(0);
    else cover.set(size.z, size.y / 2, 1 - THREE.MathUtils.smoothstep(fold, 0, 0.16));
  };
}
