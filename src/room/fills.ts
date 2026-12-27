import * as THREE from 'three';

const way = new THREE.Vector3();

/**
 * Whether there is nothing in view but the top of a table `high` metres up, and what stands on it:
 * then nothing else has to be drawn. `top`: a part of it without holes or bays, from above.
 */
export function fills(camera: THREE.PerspectiveCamera, top: THREE.Box2, high: number): boolean {
  // The view is cut out by four planes through the eye: if its corners fall on the table, all of it does.
  return [-1, 1].every((x) => [-1, 1].every((y) => {
    way.set(x, y, 0.5).unproject(camera).sub(camera.position);
    if (way.y >= 0) return false;
    way.multiplyScalar((high - camera.position.y) / way.y).add(camera.position);
    return way.x > top.min.x && way.x < top.max.x && way.z > top.min.y && way.z < top.max.y;
  }));
}
