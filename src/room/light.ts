import * as THREE from 'three';

/** Size of the panorama in public/room/light.bin. */
export const LIGHT = { width: 256, height: 128 };

/** Where in the room it is seen from. */
export const EYE = new THREE.Vector3(0, 0.75, -0.9);

/** The light the room throws back on itself, worked out ahead of time by bake.ts. */
export async function loadLight(url: string): Promise<THREE.DataTexture> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  const texture = new THREE.DataTexture(
    new Uint32Array(await response.arrayBuffer()),
    LIGHT.width,
    LIGHT.height,
    THREE.RGBFormat,
    THREE.UnsignedInt5999Type,
    THREE.EquirectangularReflectionMapping,
  );
  texture.internalFormat = 'RGB9_E5';
  texture.wrapS = THREE.RepeatWrapping;
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}
