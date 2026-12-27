import * as THREE from 'three';
import { library, notebookSize, sizeOf, sizesOf } from '../room/books';
import { pickable } from '../room/picks';
import { fills } from '../room/fills';
import { Exposure, picture } from '../room/picture';
import type { Kit, Place, Stage } from '../room/place';
import { V } from '../room/shapes';
import { clouds } from './clouds';
import { summit } from './ground';
import { hourAt } from './hours';
import { CASE, footing, fromPavilion, PAVILION, toPavilion } from './land';
import { birds } from './life';
import { matters } from './matter';
import { FRAME, MOUTH, pavilion } from './pavilion';
import { pine } from './pine';
import { yonder } from './range';
import { heavens } from './sky';
import { paths } from './stroll';
import { BOARD, LAMP, table, TOP } from './table';
import { fleece, wool } from './wool';
import { file } from '../files';
import { tr } from '../i18n';

/* A summit above a sea of clouds, with snow on the mountains beyond: read at a table of rock near the brink, or walk over to the pavilion and strike the bell. */

/** The book lies open on the table. */
const rest = new THREE.Matrix4().makeTranslation(0, TOP, 0);
const inwards = rest.clone().invert();
/** Where to stand before the bookcase, and before the bell. */
const BEFORE = new THREE.Vector2(...fromPavilion(CASE.x, CASE.z + 0.86)), TO_RING = new THREE.Vector2(...fromPavilion(MOUTH.x + 0.12, MOUTH.z + 1.22));

async function build({ renderer, camera, books, own, notebook, print, calm }: Kit): Promise<Stage> {
  const sharpest = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const small = Math.min(screen.width, screen.height) < 500;
  const loader = new THREE.TextureLoader();
  const dress = (t: THREE.Texture, colour: boolean) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = sharpest;
    if (colour) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const load = async (name: string, colour = false, flat = false) => {
    const t = dress(await loader.loadAsync(file(`${name}.webp`)), colour);
    if (flat) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; }
    return t;
  };
  /** One of several pictures that lie below each other in a file. */
  const cut = async (name: string, colour: boolean, which: number, of: number) => {
    const { image } = await loader.loadAsync(file(`${name}.webp`)) as THREE.Texture<HTMLImageElement>;
    const canvas = document.createElement('canvas'), h = image.height / of;
    canvas.width = image.width;
    canvas.height = h;
    canvas.getContext('2d')!.drawImage(image, 0, h * which, image.width, h, 0, 0, image.width, h);
    return dress(new THREE.CanvasTexture(canvas), colour);
  };
  const [slopes, hours, far, sea, leather, granite, graniteRelief, turf, turfRelief, growth, bark, barkRelief, planks] = await Promise.all([
    load('summit/range'), load('summit/range-hours'), load('summit/range-far'), load('summit/range-sea', false, true), load('room/leather-normal'),
    load('summit/granite', true), load('summit/granite-relief'), load('summit/turf', true), load('summit/turf-relief'), load('woods/growth', true),
    cut('woods/bark', true, 1, 3), cut('woods/bark-relief', false, 1, 3), load('shore/teak', true),
  ]);

  renderer.shadowMap.autoUpdate = false;
  const sky = heavens(renderer), { now } = sky, stuff = matters(sky, { granite, graniteRelief, turf, turfRelief, growth, bark, barkRelief, planks });
  const flock = wool(renderer);
  const below = clouds(renderer, sky, { wool: flock, fleece: fleece(renderer), sea }, small);
  const mountain = summit(sky, stuff, small), roofed = pavilion(stuff), laid = table(stuff, now.clock), flying = birds(7);
  /** All that lies beyond the table, and out of sight while the reader is bent over the book; but for the pavilion, whose lamp would be missed. */
  const beyond = new THREE.Group();
  beyond.add(yonder(sky, { slopes, hours, far }, flock), mountain.group, pine(stuff, mountain.needled), flying.mesh);
  const world = new THREE.Scene();
  world.add(beyond, roofed.group, laid.group);

  /* The one light in the sky, sun or moon. */
  const sun = new THREE.DirectionalLight('#fff', 1), REACH = 17;
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(small ? 2048 : 4096);
  Object.assign(sun.shadow.camera, { left: -REACH, right: REACH, top: REACH, bottom: -REACH, near: 1, far: 120 });
  // Keep the offset close to one shadow texel at either resolution.
  const texel = 2 * REACH / sun.shadow.mapSize.x;
  sun.shadow.bias = -texel / (sun.shadow.camera.far - sun.shadow.camera.near);
  sun.shadow.normalBias = 1.4 * texel;
  sun.target.position.set(1.5, 0.5, 0);
  world.add(sun, sun.target);

  /* Books: on the table, and in the bookcase in the pavilion */
  const stock = library(sharpest, small, [...books, notebook]);
  const frame = new THREE.Group();
  frame.matrixAutoUpdate = false;
  frame.matrix.copy(rest);
  world.add(frame);
  /** Books shine a little by themselves, as much as is right in the hall; that must not grow with what the eye makes of the night. */
  const dimmed = { value: 1 };
  const picks = pickable({
    frame, surface: laid.surface, camera, stock, leather, notebook, print, anisotropy: sharpest, room: books.length + own + 1,
    table: { at: new THREE.Matrix4(), piles: [[-0.545, 0.14], [0.545, 0.14], [0.27, -0.27]] },
    lit: (m, also) => {
      m.onBeforeCompile = (shader) => {
        also?.(shader);
        shader.uniforms.dimmed = dimmed;
        // On paper, the play of light and shade is only hinted at: the eye is to rest there.
        shader.fragmentShader = shader.fragmentShader.replace('#include <shadowmap_pars_fragment>', '#include <shadowmap_pars_fragment>\n#define getShadow(a, b, c, d, e, f) mix(1.0, getShadow(a, b, c, d, e, f), 0.55)')
          .replace('void main() {', 'uniform float dimmed;\nvoid main() {').replace('#include <lights_physical_fragment>', 'totalEmissiveRadiance *= dimmed;\n#include <lights_physical_fragment>');
      };
      m.customProgramCacheKey = () => `${m.name || m.uuid} on the summit`;
      return m;
    },
  });
  /** A place in the bookcase: how far along, and on which board, counted from below. */
  const onBoard = (along: number, row: number) => new THREE.Matrix4().makeTranslation(CASE.x - CASE.wide / 2 + along, PAVILION.floor + CASE.foot + row * CASE.row, CASE.z + CASE.deep / 2 - 0.045).premultiply(FRAME).premultiply(inwards);
  const sizes = books.map((v, n) => sizeOf(n, v.lang)), half = Math.ceil(books.length / 2);
  [books.slice(0, half), books.slice(half)].forEach((row, r) => {
    const from = r * half;
    let along = r ? CASE.wide - row.reduce((sum, _, i) => sum + sizes[from + i].x + 0.0015, 0.02) : 0.02;
    row.forEach((volume, i) => { const { x } = sizes[from + i]; picks.add(volume, onBoard(along + x / 2, CASE.rows - 1 - r), sizes[from + i]); along += x + 0.0015; });
  });

  const see = picture(renderer, world, camera, below.veil);
  let light = hourAt(12), hour = NaN, lamp = 0, clock = 40 + Math.random() * 900, updates = 0, charted = false;
  const flicker = () => 1 + 0.045 * Math.sin(clock * 9.1) * Math.sin(clock * 3.7) + 0.03 * Math.sin(clock * 17.3);
  const burn = () => {
    // A flame is as bright by day as by night, but the eye makes less of it.
    laid.lamp.intensity = 0.2 * lamp * flicker();
    laid.burn(lamp, 1.6 / light.exposure);
    roofed.burn(light.lamps * (0.97 + 0.03 * flicker()));
  };

  /* The eye gets used to what it looks at: the page by the lantern, or the clouds. */
  const eye = new Exposure();
  const page = () => {
    const { sunLight, lightWay, skyLight } = now;
    const to = V(laid.lamp.position.x, laid.lamp.position.y - TOP, laid.lamp.position.z), d2 = to.lengthSq();
    const light0 = sunLight.value.y * Math.max(0, lightWay.value.y) * 0.8 + skyLight.value.y * 0.95 + (0.2 * lamp * 0.33 * to.y) / Math.sqrt(d2) / d2;
    return THREE.MathUtils.clamp(0.68 / ((light0 * 0.78) / Math.PI) / light.exposure, 0.3, 5);
  };
  /** Under the roof by day it takes in more light. */
  const shaded = () => {
    const [x, z] = toPavilion(camera.position.x, camera.position.z);
    return 1 + 0.6 * (1 - THREE.MathUtils.smoothstep(Math.max(Math.abs(x), Math.abs(z)), PAVILION.half - 0.2, PAVILION.base + 0.5)) * (1 - light.lamps);
  };

  return {
    scene: see.scene, picks,
    solid: [],
    order: (k) => k.index,
    setLight(to, on) {
      lamp = on;
      if (to !== hour) {
        const first = Number.isNaN(hour);
        hour = to;
        light = hourAt(hour);
        sky.set(hour);
        below.set(light.level, light.swell);
        // What comes from all round takes longer to work out, and changes slowly.
        if (first || !(updates++ % 4)) world.environment = sky.around();
        const { x, y, z } = now.sunLight.value;
        sun.color.setRGB(x, y, z);
        sun.position.copy(now.lightWay.value);
        sun.position.y = Math.max(sun.position.y, 0.03);
        sun.position.multiplyScalar(60).add(sun.target.position);
        renderer.shadowMap.needsUpdate = true;
      }
      burn();
    },
    settled() { world.environment = sky.around(); },
    prepare: () => Promise.all([see.prepare(), below.prepare()]),
    before() {
      const wide = !fills(camera, BOARD, TOP);
      // The first time in any case, so that nothing is left to be done when the reader looks up.
      if (wide || !charted) below.chart(camera);
      charted = true;
      // Shade is drawn anew with all that throws it, seen or not.
      beyond.visible = wide || renderer.shadowMap.needsUpdate;
      dimmed.value = 1 / (light.exposure * eye.gain);
      see.take(light.exposure * eye.gain, eye.close);
    },
    shelve(mine, noted) {
      picks.forget(books.length);
      const spines = stock.mine(mine), thick = sizesOf(mine);
      let along = 0.02, row = CASE.rows - 3;
      mine.forEach((volume, i) => {
        if (along + thick[i].x > CASE.wide - 0.02) { along = 0.02; row--; }
        picks.add(volume, onBoard(along + thick[i].x / 2, Math.max(0, row)), thick[i], spines[i]);
        along += thick[i].x + 0.0012;
      });
      if (noted) picks.add(notebook, onBoard(CASE.wide - 0.05, CASE.rows - 1), notebookSize());
    },
    useful: () => ({
      lamp: { at: new THREE.Matrix4().makeTranslation(LAMP), reach: [new THREE.Box3(V(-0.08, 0, -0.08), V(0.08, 0.34, 0.08))] },
      bell: { at: FRAME.clone().multiply(new THREE.Matrix4().makeTranslation(MOUTH)), reach: [new THREE.Box3(V(-0.23, -0.02, -0.23), V(0.23, 0.6, 0.23)), new THREE.Box3(V(-0.08, 0, 0.2), V(0.08, 0.9, 0.95))], stand: TO_RING.clone(), use: () => (roofed.ring(calm()) ? 'bell' : null) },
    }),
    /** Where the glance meets the ground, or the floor of the pavilion; or some way off if it goes out over the clouds. */
    spotAt(ray) {
      const p = V(0, 0, 0);
      for (let far0 = 0.4; far0 < 30; far0 += 0.08) {
        ray.at(far0, p);
        const [x, z] = toPavilion(p.x, p.z);
        if (Math.abs(x - CASE.x) < CASE.wide / 2 && Math.abs(z - CASE.z) < CASE.deep / 2 && p.y > PAVILION.floor && p.y < PAVILION.floor + CASE.tall) return BEFORE.clone();
        if (p.y < footing(p.x, p.z)) break;
      }
      return new THREE.Vector2(p.x, p.z);
    },
    atSeat(ray) {
      const at = ray.intersectPlane(new THREE.Plane(V(0, 1, 0), -TOP), V(0, 0, 0));
      return !!at && Math.abs(at.x) < 1.05 && at.z > -0.62 && at.z < 1.3;
    },
    standFor(k, neck) {
      const at = k.home.p.clone().applyMatrix4(rest), [x, z] = toPavilion(neck.x, neck.z), [bx] = toPavilion(at.x, at.z);
      if (Math.hypot(at.x - neck.x, at.z - neck.z) < 1.45 && z > CASE.z && Math.abs(x) < PAVILION.half) return null;
      return new THREE.Vector2(...fromPavilion(THREE.MathUtils.clamp(bx, -0.6, 0.6), CASE.z + 0.84));
    },
    live(dt, _neck, _afoot, over) {
      const still = calm();
      if (!still) {
        clock += dt;
        now.clock.value = clock;
        burn();
        roofed.live(dt, clock);
      }
      flying.mesh.visible = now.night.value < 0.5;
      flying.fly(clock);
      eye.adapt(over, over ? page() : shaded(), still ? 0 : dt);
      return !still;
    },
  };
}

export const place: Place = {
  id: 'summit', rest, grounds: paths, far: 1500, tone: THREE.NoToneMapping,
  words: tr<Place['words']>(
    {
      back: '回到石桌边', up: '抬头看云海', down: '低头看书',
      around: '点击地面走过去 · 去亭子边敲一声钟', keyed: '按 B 敲钟 · 按 Tab 选一本书 · 用 WASD 在山顶走走',
      bring: '带回石桌读', away: '放回书架', near: '在石桌上',
      full: (title) => `石桌上放不下了，${title}已放回亭中的书架`,
    },
    {
      back: 'Back to the stone table', up: 'Look at the clouds', down: 'Look at the book',
      around: 'Click the ground to walk · Ring the bell by the pavilion', keyed: 'B to ring the bell · Tab to pick a book · WASD to walk',
      bring: 'Read at the table', away: 'Put it back', near: 'on the stone table',
      full: (title) => `No room on the stone table: ${title} is back in the pavilion`,
    },
  ),
  build,
};
