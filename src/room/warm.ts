import * as THREE from 'three';

/*
 * Getting shaders ready in the background, all at the same time, while the curtain is still down.
 * Any that is left out is made when it is first drawn with, and until it is done nothing moves.
 */

/** `into`: the picture it will be drawn into, or null for the screen; the shaders are not the same. `among`: whose light falls on it, if not its own. */
export function warm(renderer: THREE.WebGLRenderer, what: THREE.Object3D, camera: THREE.Camera, into: THREE.WebGLRenderTarget | null, among?: THREE.Scene): Promise<unknown> {
  const target = renderer.getRenderTarget();
  renderer.setRenderTarget(into);
  // Only the waiting is put off; the shaders are asked for at once.
  const ready = renderer.compileAsync(what, camera, among);
  renderer.setRenderTarget(target);
  return ready;
}

const OTHER_SIDE = { [THREE.FrontSide]: THREE.BackSide, [THREE.BackSide]: THREE.FrontSide, [THREE.DoubleSide]: THREE.DoubleSide };
/**
 * The shaders things throw their shade with. three.js leaves them out, as it only settles on them
 * when it draws the shade. This follows `getDepthMaterial` in its WebGLShadowMap: should that
 * change, the shade stays the same, but some shaders may be made late again.
 */
export function warmShade(renderer: THREE.WebGLRenderer, world: THREE.Scene, camera: THREE.Camera): Promise<unknown> {
  const stand = new THREE.Group();
  /** All things without a material for this of their own share one, which keeps its shader until something of another kind comes along. */
  const usual = {};
  const kinds = new Map<object, string>();
  world.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || !o.castShadow || Array.isArray(o.material)) return;
    const seen = o.material as THREE.MeshStandardMaterial;
    const cut = seen.alphaToCoverage || (seen.alphaTest > 0 && !!(seen.map || seen.alphaMap));
    const many = o instanceof THREE.InstancedMesh;
    const kind = `${many} ${many && !!o.instanceColor}`, whose = o.customDepthMaterial ?? (cut ? seen : usual);
    if (kinds.get(whose) === kind) return;
    kinds.set(whose, kind);
    const thrown = Object.assign(o.customDepthMaterial ?? new THREE.MeshDepthMaterial(), {
      side: seen.shadowSide ?? OTHER_SIDE[seen.side], map: seen.map ?? null, alphaMap: seen.alphaMap ?? null, alphaTest: seen.alphaToCoverage ? 0.5 : seen.alphaTest,
    });
    if (many) {
      const one = new THREE.InstancedMesh(o.geometry, thrown, 1);
      one.instanceColor = o.instanceColor;
      stand.add(one);
    } else stand.add(new THREE.Mesh(o.geometry, thrown));
  });
  // Into any picture, as long as it is not the screen; and shade knows no fog.
  const any = new THREE.WebGLRenderTarget(1, 1), { fog } = world;
  world.fog = null;
  const ready = warm(renderer, stand, camera, any, world);
  world.fog = fog;
  any.dispose();
  return ready;
}
