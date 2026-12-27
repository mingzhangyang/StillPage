import * as THREE from 'three';
import { ground, MAX_WASH, outAt, reachOf } from './coast';
import { V } from './shapes';

/* Footprints in the sand, that the next big wave takes away. */

const MANY = 160;

export function prints(lightWay: THREE.IUniform<THREE.Vector3>) {
  const g = new THREE.PlaneGeometry(0.2, 0.36).rotateX(-Math.PI / 2);
  const kept = new THREE.InstancedBufferAttribute(new Float32Array(MANY * 2), 2);
  g.setAttribute('kept', kept);
  const material = new THREE.ShaderMaterial({
    uniforms: { lightWay },
    // Twice the product of what is there and what is drawn: middle grey changes nothing.
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -12,
    blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.SrcColorFactor,
    vertexShader: `
      attribute vec2 kept; uniform vec3 lightWay; varying vec2 on; varying vec2 sun; varying float there;
      void main() {
        on = position.xz * vec2(kept.y, -1.0); there = kept.x;
        vec3 l = normalize(lightWay) * mat3(instanceMatrix);
        sun = l.xz / max(l.y, 0.35) * vec2(kept.y, -1.0);
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying vec2 on; varying vec2 sun; varying float there;
      float blob(vec2 p, vec2 c, vec2 r) { vec2 d = (p - c) / r; return 1.0 - dot(d, d); }
      /** How deep the foot went in here, 0 to 1. */
      float sunk(vec2 p) {
        float d = blob(p, vec2(0.002, -0.088), vec2(0.031, 0.036));
        d = max(d, blob(p, vec2(0.014, -0.02), vec2(0.021, 0.07)) * 0.8);
        d = max(d, blob(p, vec2(0.001, 0.052), vec2(0.042, 0.037)));
        d = max(d, blob(p, vec2(-0.024, 0.108), vec2(0.014, 0.018)));
        for (float i = 0.0; i < 4.0; i++) d = max(d, blob(p, vec2(-0.003 + i * 0.0135, 0.109 - i * i * 0.0022 - i * 0.002), vec2(0.0082 - i * 0.0006, 0.0105)));
        return smoothstep(0.0, 0.55, d);
      }
      void main() {
        const float e = 0.006;
        float d = sunk(on);
        vec2 slope = vec2(sunk(on + vec2(e, 0.0)) - sunk(on - vec2(e, 0.0)), sunk(on + vec2(0.0, e)) - sunk(on - vec2(0.0, e)));
        // The side towards the light lies in the shade, the far one catches it.
        float lit = 0.5 + 0.17 * clamp(dot(slope, normalize(sun + 0.0001)) * min(length(sun), 1.4), -1.0, 1.0) - 0.085 * d;
        gl_FragColor = vec4(vec3(mix(0.5, lit, there)), 1.0);
      }`,
  });
  const mesh = new THREE.InstancedMesh(g, material, MANY);
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  mesh.count = 0;
  const all: { x: number; z: number; land: number; left: number }[] = [];
  let next = 0, side = 1;
  let last: THREE.Vector3 | null = null;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), turn = new THREE.Quaternion();
  return {
    mesh,
    /** Whoever walks is here now, on foot or not. Answers whether a foot was set down. */
    follow(at: THREE.Vector3, afoot: boolean): boolean {
      if (!afoot) { last = null; return false; }
      if (!last) { last = at.clone(); return false; }
      const dx = at.x - last.x, dz = at.z - last.z, far = Math.hypot(dx, dz);
      if (far < 0.62) return false;
      // Too far for one step: carried there, not walked.
      if (far > 3) { last = at.clone(); return false; }
      side = -side;
      const way = Math.atan2(-dx, -dz), x = at.x + Math.cos(way) * 0.085 * side, z = at.z - Math.sin(way) * 0.085 * side;
      last = at.clone();
      const land = -outAt(x, z);
      if (land < 0.1) return true;
      const e = 0.15;
      const up = V(ground(x - e, z) - ground(x + e, z), 2 * e, ground(x, z - e) - ground(x, z + e)).normalize();
      q.setFromUnitVectors(V(0, 1, 0), up).multiply(turn.setFromAxisAngle(V(0, 1, 0), way - 0.09 * side));
      mesh.setMatrixAt(next, m.compose(V(x, ground(x, z) + 0.006, z), q, V(1, 1, 1)));
      mesh.instanceMatrix.needsUpdate = true;
      all[next] = { x, z, land, left: 1 };
      kept.setXY(next, 1, side);
      kept.needsUpdate = true;
      next = (next + 1) % MANY;
      mesh.count = all.length;
      return true;
    },
    wash(clock: number, dt: number): void {
      let changed = false;
      all.forEach((p, i) => {
        if (p.left <= 0 || p.land > MAX_WASH || reachOf(p.x, clock) < p.land) return;
        p.left = Math.max(0, p.left - dt * 1.6);
        kept.setX(i, p.left);
        changed = true;
      });
      if (changed) kept.needsUpdate = true;
    },
  };
}
