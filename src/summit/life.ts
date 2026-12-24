import * as THREE from 'three';
import { dice, PI } from '../room/chance';
import { Mould, V } from '../room/shapes';

/* A few big birds that circle over the clouds without moving a feather, and once in a while beat their wings. */
export function birds(count: number) {
  const roll = dice(4), m = new Mould({ span: 1 });
  // Seen from above, beak towards -z: a body, a fan of a tail, and broad wings with fingers at their tips.
  const both = (points: [number, number, number][]) => {
    for (const s of [1, -1]) {
      const first = m.count;
      for (const [x, y, z] of points) m.point(V(x * s, y, z), V(0, 1, 0), 0, 0, { span: [Math.abs(x)] });
      for (let i = 1; i < points.length - 1; i++) if (s < 0) m.faces.push(first, first + i, first + i + 1); else m.faces.push(first, first + i + 1, first + i);
    }
  };
  both([[0, 0.02, -0.42], [0.05, 0.02, -0.34], [0.075, 0.03, -0.1], [0.06, 0.02, 0.2], [0, 0.02, 0.3]]);
  both([[0, 0.015, 0.2], [0.05, 0.015, 0.22], [0.15, 0.015, 0.5], [0.06, 0.015, 0.55], [0, 0.015, 0.56]]);
  both([[0.05, 0.03, -0.18], [0.4, 0.06, -0.3], [0.75, 0.09, -0.24], [0.8, 0.09, 0.02], [0.5, 0.06, 0.16], [0.06, 0.03, 0.14]]);
  for (let i = 0; i < 5; i++) both([[0.72, 0.09, -0.23 + i * 0.05], [1.12 - i * 0.035, 0.13, -0.27 + i * 0.105], [1.1 - i * 0.035, 0.13, -0.235 + i * 0.105], [0.74, 0.09, -0.17 + i * 0.05]]);
  const beat = new THREE.InstancedBufferAttribute(new Float32Array(count), 1);
  const shape = m.geometry();
  shape.setAttribute('beat', beat);
  const material = new THREE.MeshStandardMaterial({ color: '#2b231c', roughness: 0.9, side: THREE.DoubleSide });
  material.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float span, beat;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.y += beat * span * span * 0.55 + span * span * 0.1;'); };
  const mesh = new THREE.InstancedMesh(shape, material, count);
  mesh.frustumCulled = false;
  const each = Array.from({ length: count }, (_, i) => {
    const pair = i < count - 2 ? 0 : 1;
    return { x: pair ? 70 : -34, z: pair ? -150 : -92, y: (pair ? 6 : -16) + roll.between(-7, 7), r: roll.between(16, 34), speed: roll.between(0.24, 0.34) * (pair ? -1 : 1), phase: roll() * 7, size: roll.between(1.05, 1.35) };
  });
  const o = new THREE.Object3D();
  o.rotation.order = 'YXZ';
  return {
    mesh,
    fly(clock: number): void {
      each.forEach((b, i) => {
        const a = b.phase + clock * b.speed, r = b.r * (1 + 0.16 * Math.sin(clock * 0.07 + b.phase * 3)), s = Math.sign(b.speed);
        o.position.set(b.x + Math.cos(a) * r + 9 * Math.sin(clock * 0.03 + i), b.y + 2.6 * Math.sin(clock * 0.11 + b.phase), b.z + Math.sin(a) * r);
        o.rotation.set(0.03 * Math.sin(clock * 0.4 + i), -a + (s > 0 ? PI : 0), s * -0.42);
        o.scale.setScalar(b.size);
        o.updateMatrix();
        mesh.setMatrixAt(i, o.matrix);
        // Every now and then a few beats.
        const w = Math.sin(clock * 0.23 + b.phase * 5);
        beat.array[i] = Math.max(0, (w - 0.86) / 0.14) * Math.sin(clock * 9 + i) * 0.7 + 0.05 * Math.sin(clock * 0.9 + i);
      });
      mesh.instanceMatrix.needsUpdate = beat.needsUpdate = true;
    },
  };
}
