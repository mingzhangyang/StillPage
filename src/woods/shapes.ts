import * as THREE from 'three';

export { Mould, stem, V, type V3 } from '../room/shapes';

/** Let a thing throw shadows: fine ones near by, coarse ones far off. */
export function shades<T extends THREE.Object3D>(o: T, fine = true, coarse = true): T {
  o.traverse((m) => {
    if (!(m instanceof THREE.Mesh)) return;
    m.castShadow = true;
    if (fine) m.layers.enable(1);
    if (coarse) m.layers.enable(2);
  });
  return o;
}
