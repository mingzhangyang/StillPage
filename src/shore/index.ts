import * as THREE from 'three';
import { library, notebookSize, sizeOf, sizesOf } from '../room/books';
import { pickable } from '../room/picks';
import type { Breaker, Kit, Place, Stage } from '../room/place';
import { bay } from './bay';
import { BASKET, BOOK, LANTERN, TABLE, TILT } from './camp';
import { breaking, ground, waterline } from './coast';
import { V } from './shapes';
import { sands } from './stroll';
import { warm, warmShade } from '../room/warm';
import { file } from '../files';
import { tr } from '../i18n';

/* The beach: read on a lounger under a parasol, or get up and walk along the water. */

/** The book leans on its rest, facing the reader. */
const rest = new THREE.Matrix4().makeRotationX(TILT).setPosition(BOOK);
const inwards = rest.clone().invert();
/** Where to stand to reach into the basket. */
const BESIDE = new THREE.Vector2(1.6, -2.45);

async function build({ renderer, camera, books, own, notebook, print, calm }: Kit): Promise<Stage> {
  const [there, leather] = await Promise.all([bay(renderer, calm()), new THREE.TextureLoader().loadAsync(file('room/leather-normal.webp'))]);
  leather.wrapS = leather.wrapT = THREE.RepeatWrapping;
  const { scene } = there;
  renderer.shadowMap.autoUpdate = false;

  /* Books: the open one on its rest, a few on the table, all others in the basket */
  const sharpest = renderer.capabilities.getMaxAnisotropy();
  const small = Math.min(screen.width, screen.height) < 500;
  const stock = library(Math.min(8, sharpest), small, [...books, notebook]);
  const frame = new THREE.Group();
  frame.matrixAutoUpdate = false;
  frame.matrix.copy(rest);
  scene.add(frame);
  const picks = pickable({
    frame, surface: there.surface, support: 'ledge', camera, stock, leather, notebook, print, anisotropy: sharpest, room: books.length + own + 1,
    table: { at: inwards.clone().multiply(new THREE.Matrix4().makeTranslation(TABLE)), piles: [[-0.19, 0.09], [0.055, 0.09], [-0.07, -0.1]] },
    lit: (m, also) => { m.onBeforeCompile = (shader) => { also?.(shader); there.byPage(shader); }; m.customProgramCacheKey = () => `${m.name} at the beach`; return m; },
  });
  /** Books stand in the basket with their backs up, to be read from the lounger; most lie further down. */
  const onwards = V(BASKET.x, 0, BASKET.z - 0.75).normalize();
  const inBasket = (along: number, height: number, up: number, lean = 0) => {
    const left = V(0, 1, 0).cross(onwards);
    const at = new THREE.Matrix4().makeBasis(onwards, left, V(0, 1, 0)).multiply(new THREE.Matrix4().makeRotationY(lean));
    return at.setPosition(V(BASKET.x, BASKET.y + up, BASKET.z).addScaledVector(onwards, along).addScaledVector(left, -height / 2)).premultiply(inwards);
  };
  const deep = inBasket(0, 0.28, 0.3);
  const ontop = new Set<number>();
  while (ontop.size < Math.min(8, books.length)) ontop.add(Math.floor(Math.random() * books.length));
  let filled = -0.135;
  books.forEach((volume, n) => {
    const size = sizeOf(n, volume.lang);
    const fits = ontop.has(n) && filled + size.x < 0.15;
    picks.add(volume, fits ? inBasket(filled + size.x / 2, size.y, 0.405 + ((n * 7) % 5) * 0.006, (((n * 3) % 5) - 2) * 0.012) : deep, size, undefined, !fits);
    if (fits) filled += size.x + 0.003;
  });

  /* The bottle */
  const drift = (near: number, far: number) => {
    // Not among the rocks, nor under the boat.
    for (;;) {
      const x = (near + Math.random() * (far - near)) * (Math.random() < 0.5 ? -1 : 1);
      if (x > 6 && x < 15) continue;
      return there.wash(x);
    }
  };
  let flotsam: THREE.Vector3 | null = drift(6, 20);
  let away = 0;

  let clock = 40 + Math.random() * 600, asked = 0, quiet = 0, drawn = 0, mirrored = 0, hour = NaN, moment = 0;
  const cell = new THREE.Vector2(NaN, NaN);

  return {
    scene, picks, solid: [],
    order: (k) => k.index,
    setLight(to, lamp) {
      const anew = to !== hour;
      hour = to;
      // Everything is mirrored in everything; while the light changes, now and then will do.
      if (anew) there.set(hour, moment++ % 4 === 0);
      there.light(lamp);
      renderer.toneMappingExposure = there.exposure();
      renderer.shadowMap.needsUpdate = true;
    },
    settled() {
      moment = 0;
      there.set(hour, true);
    },
    prepare: () => Promise.all([warm(renderer, scene, camera, null), warmShade(renderer, scene, camera), there.warm()]),
    before(over) {
      // While reading, the pupils open a little.
      renderer.toneMappingExposure = there.exposure() * (over ? 1.06 : 1);
    },
    shelve(mine, noted) {
      picks.forget(books.length);
      const spines = stock.mine(mine), sizes = sizesOf(mine);
      mine.forEach((volume, i) => picks.add(volume, deep, sizes[i], spines[i], true));
      if (noted) picks.add(notebook, deep, notebookSize(), undefined, true);
    },
    useful: () => ({
      lamp: { at: new THREE.Matrix4().makeTranslation(LANTERN), reach: [new THREE.Box3(V(-0.12, -0.08, -0.12), V(0.12, 0.33, 0.12))] },
      basket: { at: new THREE.Matrix4().makeTranslation(BASKET), reach: [new THREE.Box3(V(-0.22, 0, -0.22), V(0.48, 0.4, 0.32))], stand: BESIDE },
      ...(flotsam && { bottle: {
        at: new THREE.Matrix4().makeTranslation(flotsam), reach: [new THREE.Box3(V(-0.24, -0.06, -0.24), V(0.24, 0.12, 0.24))],
        stand: new THREE.Vector2(flotsam.x + 0.2, flotsam.z + 1.7),
      } }),
    }),
    /** Where the glance meets the sand, or some way off if it goes out to sea. */
    spotAt(ray) {
      const p = new THREE.Vector3();
      for (let far = 0.5; far < 34; far += 0.1) {
        ray.at(far, p);
        if (p.y < Math.max(ground(p.x, p.z), 0)) break;
      }
      return new THREE.Vector2(p.x, p.z);
    },
    atSeat(ray) {
      const at = ray.intersectPlane(new THREE.Plane(V(0, 1, 0), -BOOK.y + 0.36), V(0, 0, 0));
      return !!at && Math.abs(at.x) < 0.52 && at.z > -1.75 && at.z < 1.2;
    },
    standFor: (_, neck) => (Math.hypot(neck.x - BASKET.x, neck.z - BASKET.z) < 2.6 ? null : BESIDE.clone()),
    live(dt, neck, afoot) {
      const still = calm();
      if (!still) clock += dt;
      there.live(clock, still ? 0 : dt, camera.position);
      there.steps.follow(neck, afoot);
      if (away && (away -= dt) <= 0) { away = 0; flotsam = drift(10, 44); }
      if (clock - mirrored > 12) { mirrored = clock; there.mirror(); }
      // Shade follows the leaves at half the pace, which nobody notices.
      const { x, z } = there.shaded;
      if ((!still && ++drawn % 2) || cell.x !== x || cell.y !== z) { cell.set(x, z); renderer.shadowMap.needsUpdate = true; }
      return !still;
    },
    waves(seconds, neck): Breaker[] {
      // Those who want the sea to lie still may hear it all the same.
      if (calm()) quiet += seconds;
      const now = clock + quiet, until = now + seconds * 1.6;
      const from = asked > now && asked <= until ? asked : now;
      asked = until;
      const near = 1.25 / (1 + Math.max(0, neck.z - waterline(neck.x)) / 16);
      return breaking(neck.x, from, until).map(({ size, after }) => ({ after: from - now + after, size: size * near, side: Math.sin(size * 97) * 0.35 }));
    },
    castOff() {
      flotsam = null;
      there.bottle.visible = false;
      away = 40;
    },
  };
}

export const place: Place = {
  id: 'shore',
  rest,
  grounds: sands,
  far: 9000,
  tone: THREE.CustomToneMapping,
  words: tr<Place['words']>(
    {
      back: '回到躺椅', up: '抬头看海', down: '低头看书',
      around: '点击沙滩走过去 · 书篮里还有别的书', keyed: '按 Tab 选一本书 · 用 WASD 沿着海边走',
      bring: '翻开读', away: '放回书篮', near: '在小桌上',
      full: (title) => `小桌上放不下了，${title}已放回书篮`,
    },
    {
      back: 'Back to the lounger', up: 'Look at the sea', down: 'Look at the book',
      around: 'Click the sand to walk · There are more books in the basket', keyed: 'Tab to pick a book · WASD to walk the shore',
      bring: 'Read it', away: 'Put it back', near: 'on the side table',
      full: (title) => `No room on the side table: ${title} is back in the basket`,
    },
  ),
  build,
};
