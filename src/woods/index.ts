import * as THREE from 'three';
import { library, notebookSize, sizeOf, sizesOf } from '../room/books';
import { pickable } from '../room/picks';
import { fills } from '../room/fills';
import { Exposure, picture } from '../room/picture';
import type { Kit, Place, Stage } from '../room/place';
import { air, lit } from './air';
import { cabin, CASE, CHIMNEY, EAVE, FRAME, HOOK, PANES, toWorld } from './cabin';
import { earth, survey } from './ground';
import { CABIN, footing, fromCabin, openAt, toCabin, trees, young } from './land';
import { life } from './life';
import { pictures } from './pictures';
import { V } from './shapes';
import { dome } from './sky';
import { mason, stones } from './stones';
import { paths } from './stroll';
import { BOARD, CUP, FLAME, LANTERN, lantern, POT, table, TOP, vapour } from './table';
import { woodwork } from './timber';
import { forest } from './trees';
import { veil } from './veil';
import { verdure } from './verdure';
import { water } from './water';
import { file } from '../files';
import { tr } from '../i18n';

/* A cabin in the woods: read on its porch, at a table under the eaves, over a cup of tea, or get up and walk among the trees. */

/** The book lies open on the table. */
const rest = new THREE.Matrix4().makeTranslation(0, TOP, 0);
const inwards = rest.clone().invert();
/** Where to stand before the bookcase, further along the porch. */
const BEFORE = new THREE.Vector2(...fromCabin(CASE.x + 0.12, CABIN.deep + 1.28));
/** How steeply the way from the open book leads up to the edge of the eaves. */
const STEEP = (EAVE.y - TOP) / (EAVE.z - toCabin(0, 0)[1]);

async function build({ renderer, camera, books, own, notebook, print, calm }: Kit): Promise<Stage> {
  const sharpest = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const small = Math.min(screen.width, screen.height) < 500;
  const loader = new THREE.TextureLoader();
  const load = async (name: string, colour: boolean) => {
    const t = await loader.loadAsync(file(`room/${name}.webp`));
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = sharpest;
    if (colour) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const [pics, slab, slabNormal, slabRough] = await Promise.all([pictures(sharpest), load('desk', true), load('desk-normal', false), load('desk-rough', false)]);

  renderer.shadowMap.autoUpdate = false;
  const light = air(renderer), { now } = light;
  const land = survey();
  const masons = mason(light, pics);
  const wood = woodwork(light, pics.planks, pics.streaks);
  const crowns = forest(light, pics.growth, pics.bark, pics.barkRelief, [...trees, ...young]);
  const plants = verdure(light, land, pics.growth, small ? 0.6 : 1);
  const house = cabin(light, wood, masons);
  house.group.add(new THREE.Mesh(house.flowers, plants.potted));
  const laid = table(light, wood, pics, { slab, slabNormal, slabRough });
  const hung = lantern(light);
  hung.group.position.copy(toWorld(HOOK.x, HOOK.y - 0.03, HOOK.z));
  const smoke = { value: 0.4 };
  const stirring = life(light, land, pics.growth);

  /** All that lies beyond the table, and out of sight while the reader is bent over the book. */
  const beyond = new THREE.Group();
  beyond.add(
    earth(light, land, pics.ground, pics.groundRelief), crowns.group, plants.group, stones(light, pics, masons),
    house.group, house.stonework, house.bridge, hung.group, water(light, land),
    vapour(light, toWorld(CHIMNEY.x, CHIMNEY.top + 0.02, CHIMNEY.z), 2.8, 5.5, smoke, 40), dome(now),
  );
  const world = new THREE.Scene();
  world.add(light.near, light.near.target, light.wide, light.wide.target, beyond, laid.group, stirring.group);

  /* Books: on the table, and in the bookcase on the porch */
  const stock = library(sharpest, small, [...books, notebook]);
  const frame = new THREE.Group();
  frame.matrixAutoUpdate = false;
  frame.matrix.copy(rest);
  world.add(frame);
  /** Whether the sun is low enough to reach the open book under the eaves: 0 or 1, and for a while between. */
  const sunny = { value: 1 };
  const picks = pickable({
    frame, surface: laid.surface, camera, stock, leather: pics.leather, notebook, print, anisotropy: sharpest, room: books.length + own + 1,
    table: { at: new THREE.Matrix4(), piles: [[-0.545, 0.14], [0.545, 0.14], [0.27, -0.27]] },
    lit: (m, also) => lit(now, m, (shader) => {
      shader.defines = { ...shader.defines, READING: '' };
      also?.(shader);
      shader.uniforms.sunny = sunny;
      // On paper, the play of light and shade is only hinted at: the eye is to rest there.
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform float sunny;')
        .replace('sunAt(vWorld, worldN) *', `mix(0.42 * sunny, sunAt(vWorld, worldN), smoothstep(0.5, 1.5, distance(vWorld, vec3(0.0, ${TOP.toFixed(2)}, 0.0))) * 0.7 + 0.3) *`);
    }),
  });
  frame.traverse((o) => { if (o instanceof THREE.Mesh && o.castShadow) o.layers.enable(1); });

  /** A place in the bookcase: how far along, and on which board, counted from below. */
  const onBoard = (along: number, row: number) => new THREE.Matrix4().makeTranslation(CASE.x - CASE.wide / 2 + along, CABIN.floor + CASE.foot + row * CASE.row, CASE.z + CASE.deep / 2 - 0.045).premultiply(FRAME).premultiply(inwards);
  const sizes = books.map((v, n) => sizeOf(n, v.lang));
  const rows = [[], []] as number[][];
  books.forEach((_, n) => rows[n < Math.ceil(books.length / 2) ? 0 : 1].push(n));
  const places: THREE.Matrix4[] = [];
  rows.forEach((row, r) => {
    let along = r ? CASE.wide - row.reduce((sum, n) => sum + sizes[n].x + 0.0015, 0.02) : 0.02;
    for (const n of row) { places[n] = onBoard(along + sizes[n].x / 2, CASE.rows - 1 - r); along += sizes[n].x + 0.0015; }
  });
  books.forEach((volume, n) => picks.add(volume, places[n], sizes[n]));

  /* Light */
  const see = picture(renderer, world, camera, veil(light));
  let hour = 12, lamp = 0, clock = 40 + Math.random() * 500, lampNow = 1;
  const flames = () => {
    const { lamps } = light.hour;
    const { lampAt, lampLight } = now;
    const gleam = (n: number, at: THREE.Vector3, soft: number, strength: number, warmth = 0.22) => {
      lampAt.value[n].set(at.x, at.y, at.z, soft);
      lampLight.value[n].set(1, 0.36 + warmth, warmth).multiplyScalar(strength);
    };
    const flicker = (n: number) => 1 + 0.045 * Math.sin(clock * 9.1 + n * 4) * Math.sin(clock * 3.7 + n) + 0.03 * Math.sin(clock * 17.3 + n * 2);
    // It lights the page from a little higher up than it stands.
    gleam(0, V(FLAME.x, FLAME.y + 0.14, FLAME.z), 0.03, 0.2 * lampNow * flicker(0));
    gleam(1, toWorld(HOOK.x, HOOK.y + 0.06, HOOK.z), 0.05, 0.3 * lamps * flicker(1));
    PANES.slice(0, 2).forEach(({ hole }, i) => gleam(2 + i, toWorld(hole.x, hole.y + 0.4, CABIN.deep + 0.55), 0.4, 0.13 * lamps, 0.18));
  };

  /* The eye gets used to what it looks at: the page by the lantern, or the woods. */
  const eye = new Exposure();
  const page = () => {
    const { sun, sky, exposure } = light.hour;
    const up = now.sunWay.value.y, open = openAt(0, 0);
    const day = 0.55 * sun[1] * up * 0.42 * sunny.value + sky[1] * (0.12 + 0.88 * open);
    // By the lantern on the table, and the one that hangs from the beam.
    const glow = [0, 1].reduce((sum, n) => {
      const { x, y, z, w } = now.lampAt.value[n], to = V(x, y - TOP, z), d2 = to.lengthSq();
      return sum + (now.lampLight.value[n].y * 1.4 * to.y) / Math.sqrt(d2) / (d2 + w);
    }, 0);
    return THREE.MathUtils.clamp(0.68 / (day + glow) / exposure, 0.55, 5);
  };
  /** Under the roof of the porch by day it takes in more light, the more so when it looks at the wall and not out into the woods. */
  const shaded = () => {
    const [x, z] = toCabin(camera.position.x, camera.position.z);
    const under = (1 - THREE.MathUtils.smoothstep(Math.abs(x), CABIN.wide - 0.2, CABIN.wide + 0.9)) * (1 - THREE.MathUtils.smoothstep(z, CABIN.deep + CABIN.porch - 0.7, CABIN.deep + CABIN.porch + 0.9));
    const inside = 0.5 - 0.5 * (ahead.x * Math.sin(CABIN.turn) + ahead.z * Math.cos(CABIN.turn));
    return 1 + (0.12 + 0.63 * inside) * under * (1 - light.hour.lamps);
  };
  let anew = true;
  const ahead = V(0, 0, -1);

  return {
    scene: see.scene, picks, solid: [
      // The front wall of the cabin, for those who look at the bookcase from behind.
      ...Array.from({ length: 19 }, (_, i) => { const p = toWorld(-3.6 + i * 0.4, 1.6, CABIN.deep); return new THREE.Box3(V(p.x - 0.12, 0, p.z - 0.12), V(p.x + 0.12, 3.4, p.z + 0.12)); }),
    ],
    order: (k) => k.index,
    setLight(to, on) {
      if (to !== hour || anew) {
        light.set(to);
        const { y, z } = now.sunWay.value;
        sunny.value = 1 - THREE.MathUtils.smoothstep(y / -z, STEEP - 0.08, STEEP + 0.08);
        anew = true;
        const { lamps } = light.hour;
        house.burn(lamps);
        hung.burn(lamps);
        smoke.value = 0.34 + 0.2 * lamps;
      }
      hour = to;
      lamp = on;
      lampNow = lamp;
      laid.burn(lamp);
      flames();
    },
    prepare() {
      crowns.portraits(renderer);
      return see.prepare();
    },
    before() {
      camera.getWorldDirection(ahead);
      ahead.y = 0;
      ahead.normalize();
      const moved = light.follow(camera.position, ahead);
      if (anew || moved) crowns.shade(light.near, 15);
      if (renderer.shadowMap.needsUpdate) light.near.shadow.needsUpdate = true;
      if (light.near.shadow.needsUpdate || light.wide.shadow.needsUpdate) renderer.shadowMap.needsUpdate = true;
      anew = false;
      // Shade is drawn anew with all that throws it, seen or not.
      beyond.visible = renderer.shadowMap.needsUpdate || !fills(camera, BOARD, TOP);
      if (beyond.visible) {
        crowns.arrange(camera, small ? 0.6 : 1);
        plants.arrange(camera);
      }
      const night = THREE.MathUtils.smoothstep(light.hour.lamps, 0.75, 1) * THREE.MathUtils.smoothstep(light.hour.exposure, 1.3, 2.6);
      stirring.at(night, renderer.domElement.height / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
      see.take(light.hour.exposure * 1.55 * eye.gain, eye.close);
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
      lamp: { at: new THREE.Matrix4().makeTranslation(LANTERN), reach: [new THREE.Box3(V(-0.065, 0, -0.065), V(0.065, 0.33, 0.065))] },
      cup: { at: new THREE.Matrix4().makeTranslation(CUP), reach: [new THREE.Box3(V(-0.058, 0, -0.058), V(0.058, 0.065, 0.058))], use: () => laid.sip() },
      pot: { at: new THREE.Matrix4().makeTranslation(POT), reach: [new THREE.Box3(V(-0.09, 0, -0.08), V(0.09, 0.115, 0.08))], use: () => laid.pour() },
    }),
    /** Where the glance meets the ground, or the floor of the porch; or some way off if it goes up among the trees. */
    spotAt(ray) {
      const p = V(0, 0, 0);
      for (let far = 0.4; far < 34; far += 0.08) {
        ray.at(far, p);
        const [x, z] = toCabin(p.x, p.z);
        if (Math.abs(x - CASE.x) < CASE.wide / 2 && Math.abs(z - CASE.z) < CASE.deep / 2 && p.y < 2.4 && p.y > CABIN.floor) return BEFORE.clone();
        if (p.y < footing(p.x, p.z) || (Math.abs(x) < CABIN.wide && Math.abs(z) < CABIN.deep && p.y < 3)) break;
      }
      return new THREE.Vector2(p.x, p.z);
    },
    atSeat(ray) {
      const at = ray.intersectPlane(new THREE.Plane(V(0, 1, 0), -TOP), V(0, 0, 0));
      return !!at && Math.abs(at.x) < 0.95 && at.z > -0.62 && at.z < 1.3;
    },
    standFor(k, neck) {
      const at = k.home.p.clone().applyMatrix4(rest);
      const [x, z] = toCabin(neck.x, neck.z);
      if (Math.hypot(at.x - neck.x, at.z - neck.z) < 1.5 && z > CABIN.deep + 0.6 && Math.abs(x) < CABIN.wide) return null;
      const [bx] = toCabin(at.x, at.z);
      return new THREE.Vector2(...fromCabin(THREE.MathUtils.clamp(bx, CASE.x - 0.3, CASE.x + 0.4), CABIN.deep + 1.26));
    },
    live(dt, _neck, _afoot, over) {
      const still = calm();
      if (!still) {
        clock += dt;
        now.clock.value = clock;
        flames();
      }
      laid.live(dt, camera, still);
      eye.adapt(over, over ? page() : shaded(), still ? 0 : dt);
      return !still;
    },
  };
}

export const place: Place = {
  id: 'woods',
  rest,
  grounds: paths,
  far: 400,
  tone: THREE.NoToneMapping,
  words: tr<Place['words']>(
    {
      back: '回到桌边', up: '抬头看林子', down: '低头看书',
      around: '点一下茶杯喝口茶 · 点击林间小路走过去', keyed: '按 T 喝口茶 · 按 Tab 选一本书 · 用 WASD 在林中走走',
      bring: '带回桌边读', away: '放回书架', near: '在桌上',
      full: (title) => `桌上放不下了，${title}已放回门廊的书架`,
    },
    {
      back: 'Back to the table', up: 'Look at the woods', down: 'Look at the book',
      around: 'Click the cup for a sip of tea · Click the path to walk', keyed: 'T for tea · Tab to pick a book · WASD to walk the woods',
      bring: 'Read at the table', away: 'Put it back', near: 'on the table',
      full: (title) => `No room on the table: ${title} is back on the porch shelf`,
    },
  ),
  build,
};
