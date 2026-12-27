import * as THREE from 'three';
import { ground, outAt } from './coast';
import { BASKET, camp, footings as campFootings, LANTERN } from './camp';
import { far } from './far';
import { matters } from './matter';
import { grass, PALMS, palms } from './palm';
import { prints } from './prints';
import { sand } from './sand';
import { sea } from './sea';
import { chance, V } from './shapes';
import { heavens, hourAt } from './sky';
import { footings, objects, things } from './things';
import { file } from '../files';

/* The whole bay: sky, sea and sand, and everything that stands, lies, flies or runs there. */

export async function bay(renderer: THREE.WebGLRenderer, calm: boolean) {
  const loader = new THREE.TextureLoader();
  const sharp = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const load = async (name: string, colour = false, repeat = true) => {
    const t = await loader.loadAsync(file(`shore/${name}.webp`));
    if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (colour) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = sharp;
    return t;
  };
  const [clouds, foam, grains, grain, ripple, trodden, teak, linen, bark, barkNormal, scanned] = await Promise.all([
    load('clouds', false, false), load('foam'), load('sand', true), load('sand-normal'), load('ripple-normal'), load('trodden-normal'),
    load('teak', true), load('linen-normal'), load('palm', true), load('palm-normal'), objects(),
  ]);

  const scene = new THREE.Scene();
  const sky = heavens(renderer, clouds, calm);
  const { now } = sky;
  const water = sea(renderer, now, foam);
  const m = matters(now);
  const lying = things(m, scanned, { teak, foam });
  const trees = palms(m, { map: bark, normal: barkNormal }, PALMS);
  const yonder = far(m, foam, trodden);
  const steps = prints(now.lightWay);
  const place = camp(m, { teak, linen }, now.clock);
  scene.add(sky.dome, water.mesh, sand(m, { sand: grains, grain, ripple, trodden }, [...campFootings, ...footings]), trees.group, yonder.group, lying.group, lying.flock, lying.bottle, steps.mesh, place.group);
  scene.add(grass(m, 1900, () => {
    const x = chance(-75, 75), z = chance(-14, 40), land = -outAt(x, z);
    return land > 15 + 3 * Math.sin(x * 0.4) + 2 * Math.sin(x * 1.1) && land < 46 && Math.sin(x * 0.7 + z * 0.4) * Math.sin(z * 0.6 - x * 0.3) + 0.25 * Math.sin(x * 2.3) * Math.sin(z * 1.9) > 0.05 ? [x, z] : null;
  }));

  lying.basket.position.copy(BASKET).add(V(0, -0.005, 0));
  lying.basket.rotation.y = -0.5;
  lying.basket.scale.setScalar(2);
  lying.lantern.position.copy(LANTERN).add(V(0, -0.05, 0));
  lying.lantern.rotation.y = 0.75;
  lying.lantern.scale.setScalar(0.7);
  const flame = new THREE.Mesh(new THREE.SphereGeometry(0.0085, 16, 14).scale(1, 2.6, 1).translate(0, 0.187, 0), new THREE.MeshBasicMaterial());
  const wax = new THREE.MeshStandardMaterial({ color: '#efe2c4', roughness: 0.6, emissive: '#ff9a4a' });
  const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.031, 0.14, 32).translate(0, 0.09, 0), wax);
  lying.lantern.add(flame, candle);
  // Its own wood has the flame at its back; what the glass throws round lights it.
  const wood: THREE.MeshStandardMaterial[] = [];
  lying.lantern.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || !(o.material instanceof THREE.MeshStandardMaterial) || o === candle) return;
    if (/glass/.test(o.material.name)) {
      o.material = new THREE.MeshStandardMaterial({ color: '#fff4e0', roughness: 0.08, transparent: true, opacity: 0.1, depthWrite: false, emissive: '#ffb060' });
      o.castShadow = false;
    } else { o.material.emissive.set('#ff9c50'); o.material.emissiveMap = o.material.map; }
    wood.push(o.material);
  });
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { much: { value: 0 } },
    vertexShader: 'varying vec2 on; void main() { on = uv * 2.0 - 1.0; vec4 m = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); m.xy += position.xy * 0.9; m.z += 0.05; gl_Position = projectionMatrix * m; }',
    fragmentShader: 'varying vec2 on; uniform float much; void main() { float r = length(on); gl_FragColor = vec4(vec3(1.0, 0.62, 0.28) * much * pow(max(0.0, 1.0 - r), 2.5) / (0.25 + 6.0 * r), 1.0); }',
  }));
  halo.position.copy(LANTERN).add(V(0, 0.08, 0));
  halo.renderOrder = 9;
  const glow = new THREE.PointLight('#ffcf9c', 0, 9, 1.7);
  glow.position.copy(LANTERN).add(V(0, 0.06, 0));
  scene.add(lying.basket, lying.lantern, glow, halo);

  renderer.shadowMap.enabled = true;
  renderer.toneMapping = THREE.CustomToneMapping;
  const sun = new THREE.DirectionalLight('#fff', 1);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(2048);
  sun.shadow.bias = -0.0001;
  sun.shadow.normalBias = 0.012;
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 15, far: 95 });
  scene.add(sun, sun.target);

  let lit = 1, hour = 9.5;
  const shine = (clock: number) => {
    const { lantern } = hourAt(hour);
    // A flame is never quite still.
    const waver = calm ? 1 : 1 + 0.05 * Math.sin(clock * 7.1) * Math.sin(clock * 3.3) + 0.03 * Math.sin(clock * 13);
    flame.visible = lit > 0.02;
    glow.intensity = 0.9 * lantern * waver * lit * Math.min(1, 4.2 / sky.exposure);
    // Bright to the camera, whatever the camera makes of the hour.
    const seen = 1 / sky.exposure;
    flame.material.color.set('#ffc070').multiplyScalar(9 * seen * lit);
    wax.emissiveIntensity = 0.35 * seen * waver * lit;
    for (const m of wood) m.emissiveIntensity = 0.3 * lantern ** 2 * seen * waver * lit;
    halo.material.uniforms.much.value = 0.5 * lantern ** 1.5 * waver * lit;
  };

  return {
    scene, now, surface: place.surface, steps, bottle: lying.bottle, wash: lying.wash, lantern: lying.lantern,
    /** How the camera must see it at this hour. */
    exposure: () => sky.exposure,
    /** `all`: with everything that mirrors it, which takes a moment. */
    set(to: number, all: boolean): void {
      hour = to;
      sky.set(hour);
      if (all) scene.environment = sky.around();
      yonder.set(1 - THREE.MathUtils.smoothstep(now.sunWay.value.y, -0.12, 0.03));
      sun.color.setRGB(now.light.value.x, now.light.value.y, now.light.value.z);
    },
    /** The lantern: 0 out, 1 lit. */
    light(much: number): void {
      lit = much;
      shine(now.clock.value);
    },
    /** Sunlit sand and the bright cloth overhead throw their light on a book under the parasol. */
    byPage(shader: THREE.WebGLProgramParametersWithUniforms): void {
      shader.uniforms.pageLight = now.pageLight;
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 pageLight;')
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse += BRDF_Lambert(diffuseColor.rgb) * pageLight;');
    },
    /** The middle of what throws a shade. */
    get shaded() { return sun.target.position; },
    /** Everything that moves by itself, `clock` seconds in. */
    live(clock: number, dt: number, eye: THREE.Vector3): void {
      now.clock.value = clock;
      sky.move(clock);
      trees.move(clock);
      water.move(clock, eye);
      yonder.move(clock, eye);
      lying.scurry(clock, dt, eye);
      steps.wash(clock, dt);
      shine(clock);
      // The shade goes where the reader goes, a whole stretch at a time.
      const x = Math.round(eye.x / 4) * 4, z = Math.round((eye.z - 2) / 4) * 4;
      sun.target.position.set(x, ground(x, z), z);
      sun.position.copy(now.lightWay.value).multiplyScalar(50).add(sun.target.position);
      sun.target.updateMatrixWorld();
    },
    mirror: sky.mirror,
    /** Get the shaders of the water ready. */
    warm: water.warm,
  };
}
export type Bay = Awaited<ReturnType<typeof bay>>;
