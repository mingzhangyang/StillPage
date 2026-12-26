import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { type Book, bookShape, dressBooks, fillShelf, HAN, LATIN, library, notebookSize, OWN, sizeOf, sizesOf, type Volume } from './books';
import { floorOfHall, keepClear } from './floor';
import { board, bookcase, brass, CASE, lamp } from './furniture';
import { ALCOVE_LAMP_Y, HALL, hallLight, NAVE_LAMP_Y, PANES } from './light';
import { type Pick, pickable } from './picks';
import type { Kit, Place, Stage } from './place';
import { skyAt, sunAt } from './sky';
import { tr } from '../i18n';

/*
 * The library: a nave between five bookcases on either side, with an alcove and a dusky
 * window between each two, and the reader's desk at the near end.
 */
const { FLOOR, WALL, FRONT, NAVE, REACH, CELL, FIRST, STACKS, BACK } = HALL;
const TOP = FLOOR + HALL.HEIGHT;
const CLOCK: { at: [number, number, number]; turn: number } = { at: [0.72, 0.001, -0.4], turn: -0.42 };

/** What the bookcases hide, for finding out what a pointer means. */
const solid = Array.from({ length: STACKS }, (_, i) => [-1, 1].map((s) => new THREE.Box3(
  new THREE.Vector3(s > 0 ? NAVE : -NAVE - REACH, FLOOR, FIRST - i * CELL - 0.2),
  new THREE.Vector3(s > 0 ? NAVE + REACH : -NAVE, FLOOR + CASE.height, FIRST - i * CELL + 0.2),
))).flat();

interface Slot { bay: number; row: number; x: number; volume: Volume; n: number }
interface Chunk { centre: THREE.Vector3; far: THREE.Mesh; near: THREE.Mesh; away?: boolean }

/** The way round the hall: one alcove after the other, and clockwise in each. */
function order(k: Pick): number {
  const { x, z } = k.home.p;
  const alcove = Math.ceil((FIRST - z) / CELL);
  return alcove * 10 + Math.atan2(x, FIRST - (alcove - 0.5) * CELL - z);
}

async function buildHall({ renderer, camera, books, own, notebook, print }: Kit): Promise<Stage> {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#0c0805');
  const fog = scene.fog = new THREE.FogExp2('#1c110a', 0.028);

  const base = `${import.meta.env.BASE_URL}room/`;
  const loader = new THREE.TextureLoader().setPath(base);
  const sharpest = renderer.capabilities.getMaxAnisotropy();
  const load = async (file: string, color: boolean) => {
    const t = await loader.loadAsync(file);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = Math.min(8, sharpest);
    if (color) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const models = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  // By default embedded images are fetched from blob: URLs, which a strict
  // content security policy blocks. Loading them as plain images is allowed.
  models.register((parser) => {
    parser.textureLoader = new THREE.TextureLoader(parser.options.manager);
    return { name: 'plain-images' };
  });
  const [deskMap, deskNormal, deskRough, wood, woodNormal, floor, leather, view, light, objects] = await Promise.all([
    load('desk.webp', true), load('desk-normal.webp', false), load('desk-rough.webp', false),
    load('wood.webp', true), load('wood-normal.webp', false), load('floor.webp', true),
    load('leather-normal.webp', false), load('view.webp', true), hallLight(base),
    models.loadAsync(`${base}objects.glb`),
  ]);

  const { lit } = light;
  const plain = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(o);
  const std = (o: THREE.MeshStandardMaterialParameters) => lit(plain(o));
  // The relief of its grain is stored six times too steep, and only across: see scripts/grain.py.
  const deskWood = light.desk(plain({ name: 'oak', map: deskMap, normalMap: deskNormal, normalScale: new THREE.Vector2(0.8 / 6, 0), roughnessMap: deskRough, color: '#e8dccf' }));
  const darkWood = std({ map: wood, normalMap: woodNormal, roughness: 0.5, color: '#b3a08d' });
  lit(brass);

  const add = (g: THREE.BufferGeometry, m: THREE.Material, cast = false) => {
    const mesh = new THREE.Mesh(g, m);
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  };

  /* Shell */
  const depth = FRONT - BACK;
  const midZ = (FRONT + BACK) / 2;
  const parquet = add(board([WALL * 2, 0.02, depth], [0, FLOOR - 0.01, midZ], 1.3), light.sheet(plain({ map: floor, roughness: 0.3, color: '#a08870' }), 'floor', true));
  add(board([WALL * 2, 0.02, depth], [0, TOP, midZ], 1), light.sheet(plain({ color: '#463b2f', roughness: 1 }), 'ceiling'));
  const green = { color: '#4f6455', roughness: 0.95 };
  for (const [x, name] of [[-WALL, 'left'], [WALL, 'right']] as const) add(board([0.02, TOP - FLOOR, depth], [x, (TOP + FLOOR) / 2, midZ], 1), light.sheet(plain(green), name));
  for (const [z, name] of [[FRONT, 'front'], [BACK, 'back']] as const) add(board([WALL * 2, TOP - FLOOR, 0.02], [0, (TOP + FLOOR) / 2, z], 1), light.sheet(plain(green), name));
  const trim: THREE.BufferGeometry[] = [];
  for (let i = -1; i <= STACKS; i++) {
    const z = Math.max(FIRST - i * CELL, BACK + 0.1);
    trim.push(board([WALL * 2, 0.24, 0.2], [0, TOP - 0.12, z], 1.1));
  }
  for (const x of [-NAVE - 0.05, NAVE + 0.05]) trim.push(board([0.16, 0.18, depth], [x, TOP - 0.09, midZ], 1.1));
  for (const x of [-WALL + 0.02, WALL - 0.02]) trim.push(board([0.05, 0.5, depth], [x, FLOOR + 0.25, midZ], 1.1));
  trim.push(board([WALL * 2, 0.5, 0.05], [0, FLOOR + 0.25, BACK + 0.03], 1.1));

  /* A runner down the nave */
  const carpets: THREE.Mesh[] = [];
  const runner = (w: number, y: number, color: string, z0: number, z1: number) =>
    carpets.push(add(new THREE.BoxGeometry(w, 0.004, z0 - z1).translate(0, FLOOR + y, (z0 + z1) / 2), light.sheet(plain({ color, roughness: 1 }), 'floor')));
  runner(1.5, 0.002, '#5a4120', -1.5, BACK + 1.1);
  runner(1.42, 0.004, '#330e0c', -1.54, BACK + 1.14);
  runner(1.26, 0.0055, '#5a4120', -1.62, BACK + 1.22);
  runner(1.23, 0.007, '#3f110e', -1.635, BACK + 1.235);

  /* Windows: on each side one per alcove and two beside the desk, and a tall one at the end of the nave */
  const country = new THREE.MeshBasicMaterial({ map: view, fog: false });
  const windowAt = (at: THREE.Matrix4, w: number, h: number, cols: number, rows: number) => {
    const pane = new THREE.PlaneGeometry(w, h);
    pane.applyMatrix4(at);
    scene.add(new THREE.Mesh(pane, country));
    const bars: THREE.BufferGeometry[] = [];
    for (let i = 0; i <= cols; i++) {
      const edge = i === 0 || i === cols;
      bars.push(board([edge ? 0.09 : 0.03, h + 0.1, edge ? 0.12 : 0.05], [-w / 2 + (i * w) / cols, 0, 0.03], 1.1));
    }
    for (let i = 0; i <= rows; i++) {
      const edge = i === 0 || i === rows;
      bars.push(board([w + 0.09, edge ? 0.09 : 0.03, edge ? 0.12 : 0.05], [0, -h / 2 + (i * h) / rows, 0.03], 1.1));
    }
    bars.push(board([w + 0.25, 0.04, 0.26], [0, -h / 2 - 0.06, 0.1], 1.1));
    trim.push(...bars.map((b) => b.applyMatrix4(at)));
  };
  const facing = (x: number, y: number, z: number, turn: number) => new THREE.Matrix4().makeRotationY(turn).setPosition(x, y, z);
  for (let i = -PANES.before; i < STACKS; i++) {
    const z = FIRST - (i + 0.5) * CELL;
    for (const side of [-1, 1]) windowAt(facing(side * (WALL - 0.02), FLOOR + PANES.y, z, (-side * Math.PI) / 2), PANES.w * 2, PANES.h * 2, 2, 4);
  }
  windowAt(facing(0, FLOOR + 2.05, BACK + 0.02, 0), 1.7, 2.7, 4, 5);

  /* Lamps */
  const globes: THREE.Matrix4[] = [];
  const rods: THREE.BufferGeometry[] = [];
  for (let i = -1; i < STACKS; i++) {
    const z = FIRST - (i + 0.5) * CELL;
    for (const [x, y, r] of [[0, NAVE_LAMP_Y - FLOOR, 0.11], [-2.75, ALCOVE_LAMP_Y - FLOOR, 0.085], [2.75, ALCOVE_LAMP_Y - FLOOR, 0.085]]) {
      globes.push(new THREE.Matrix4().makeScale(r, r, r).setPosition(x, FLOOR + y, z));
      const top = FLOOR + y + r;
      rods.push(new THREE.CylinderGeometry(0.006, 0.006, TOP - top, 8).translate(x, (TOP + top) / 2, z));
      rods.push(new THREE.CylinderGeometry(r * 0.42, r * 0.62, 0.035, 24).translate(x, top, z));
    }
  }
  // Milk glass: brightest where the bulb is behind it, deeper in colour towards the rim. Unlit, it is just white.
  const opal = new THREE.MeshBasicMaterial({ fog: false });
  opal.onBeforeCompile = (shader) => {
    shader.uniforms.lampsOn = light.now.lampsOn;
    shader.uniforms.skyColour = light.now.skyColour;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vN; varying vec3 vP;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvN = normalize(mat3(viewMatrix) * normal); vP = mvPosition.xyz;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vN; varying vec3 vP; uniform float lampsOn; uniform vec3 skyColour;')
      .replace('#include <color_fragment>', 'float towards = clamp(dot(normalize(vN), normalize(-vP)), 0.0, 1.0);\ndiffuseColor.rgb = mix(vec3(0.95, 0.42, 0.12), vec3(3.0, 2.05, 1.05), pow(towards, 1.5)) * lampsOn + skyColour * mix(0.012, 0.024, towards);');
  };
  opal.customProgramCacheKey = () => 'opal';
  const glow = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 28, 18), opal, globes.length);
  globes.forEach((m, i) => glow.setMatrixAt(i, m));
  scene.add(glow);
  add(mergeGeometries(rods)!, brass);
  const halo = document.createElement('canvas');
  halo.width = halo.height = 128;
  const h = halo.getContext('2d')!;
  const ramp = h.createRadialGradient(64, 64, 0, 64, 64, 64);
  ramp.addColorStop(0, 'rgba(255,196,120,.55)');
  ramp.addColorStop(0.25, 'rgba(255,176,96,.2)');
  ramp.addColorStop(1, 'rgba(255,160,80,0)');
  h.fillStyle = ramp;
  h.fillRect(0, 0, 128, 128);
  const haze = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(halo), blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  // Keep the haze behind the glass it surrounds.
  haze.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('gl_Position = projectionMatrix * mvPosition;', 'gl_Position = projectionMatrix * mvPosition;\nvec4 behind = projectionMatrix * vec4(mvPosition.xy, mvPosition.z - 0.13, 1.0);\ngl_Position.z = behind.z / behind.w * gl_Position.w;');
  };
  for (const m of globes) {
    const sprite = new THREE.Sprite(haze);
    sprite.position.setFromMatrixPosition(m);
    sprite.scale.setScalar(m.elements[0] * 7);
    scene.add(sprite);
  }

  /* Desk */
  add(board([1.9, 0.038, 0.98], [0, -0.019, -0.13], 0.95, true), deskWood, true);
  add(board([1.8, 0.12, 0.88], [0, -0.098, -0.13], 0.95, true), deskWood, true);
  for (const x of [-0.86, 0.86]) for (const z of [-0.53, 0.27]) add(board([0.07, 0.62, 0.07], [x, -0.46, z], 0.95, true), deskWood, true);
  const mat = std({ color: '#173024', normalMap: leather, normalScale: new THREE.Vector2(0.8, 0.8), roughness: 0.72 });
  add(board([0.62, 0.003, 0.42], [0, 0.0015, 0], 0.22), mat);
  const once = new Set<THREE.Material>();
  const relight = (o: THREE.Object3D) => o.traverse((m) => {
    if (!(m instanceof THREE.Mesh) || once.has(m.material)) return;
    once.add(m.material);
    lit(m.material as THREE.Material);
  });
  once.add(brass);
  const deskLamp = lamp();
  const lampModel = deskLamp.group;
  lampModel.position.set(-0.36, 0, -0.31);
  scene.add(lampModel);
  lampModel.traverse((o) => { if (o instanceof THREE.Mesh && o.material.emissiveMap) relight(o); });

  /* Scanned objects */
  const object = (name: string, at: [number, number, number], turn = 0, scale = 1, tint?: string, chair = -1) => {
    const holder = new THREE.Group();
    const o = objects.scene.getObjectByName(name)!.clone();
    o.traverse((m) => {
      if (!(m instanceof THREE.Mesh)) return;
      if (chair < 0) relight(m);
      else {
        const n = m.geometry.attributes.position.count;
        m.geometry = m.geometry.clone();
        m.geometry.setAttribute('seen', new THREE.BufferAttribute(light.chairs.slice(chair * n * 3, (chair + 1) * n * 3), 3, true));
        light.chair(m.material as THREE.Material);
      }
      if (tint) (m.material as THREE.MeshStandardMaterial).color.set(tint);
      m.castShadow = m.receiveShadow = true;
    });
    holder.add(o);
    holder.position.set(...at);
    holder.rotation.y = turn;
    holder.scale.setScalar(scale);
    scene.add(holder);
  };
  object('mantel_clock_01', CLOCK.at, CLOCK.turn);
  object('brass_vase_03', [-0.78, 0, -0.42], 0, 1.15);
  object('ArmChair_01', [3.35, FLOOR, FIRST - 1.5 * CELL + 0.05], -1.25, 1, '#b7a98c', 0);
  object('ArmChair_01', [-0.55, FLOOR, BACK + 0.95], 0.35, 1, '#b7a98c', 1);

  /* Books */
  const small = Math.min(screen.width, screen.height) < 500;
  const stock = library(Math.min(8, sharpest), small, [...books, notebook]);
  const binding = new THREE.MeshStandardMaterial();
  lit(binding, dressBooks(binding, stock, leather));
  const shapes = [bookShape(false), bookShape(true)];
  const picks = pickable({ frame: scene, surface: mat, support: 'mat', camera, stock, leather, lit, anisotropy: sharpest, room: books.length + own + 1, notebook, print, marked: true });
  const chunks: Chunk[] = [];
  const shelves: THREE.BufferGeometry[] = [];
  /** Rows that make way for the reader's own books: where each starts, and what usually stands there. */
  const ownRows: { at: THREE.Matrix4; chunk: Chunk }[] = [];
  const caseAt = (at: THREE.Matrix4, bays: number, slots: Slot[] = [], keepRows: number[] = []) => {
    const width = bays * CASE.bay;
    shelves.push(...bookcase(bays).map((g) => g.applyMatrix4(at)));
    const recent: number[] = [];
    const chunkOf = (row: Book[], x: number): Chunk => {
      const [size, cloth, look] = [0, 1, 2].map(() => new Float32Array(row.length * 3));
      row.forEach((k, i) => {
        k.size.toArray(size, i * 3);
        k.cloth.toArray(cloth, i * 3);
        look.set([k.title, k.binding, k.edge], i * 3);
      });
      const looks = { size: new THREE.InstancedBufferAttribute(size, 3), cloth: new THREE.InstancedBufferAttribute(cloth, 3), look: new THREE.InstancedBufferAttribute(look, 3) };
      const centre = new THREE.Vector3(x + 0.45, 1.45, 0.1).applyMatrix4(at);
      const [far, near] = shapes.map((shape) => {
        const g = new THREE.BufferGeometry();
        for (const name of ['position', 'rim', 'normal', 'part']) g.setAttribute(name, shape.attributes[name]);
        for (const [name, a] of Object.entries(looks)) g.setAttribute(name, a);
        g.setIndex(shape.index);
        const mesh = new THREE.InstancedMesh(g, binding, row.length);
        row.forEach((k, i) => mesh.setMatrixAt(i, k.matrix.clone().premultiply(at)));
        mesh.boundingSphere = new THREE.Sphere(centre, 1.56);
        scene.add(mesh);
        return mesh;
      });
      near.visible = false;
      const chunk: Chunk = { centre, far, near };
      chunks.push(chunk);
      return chunk;
    };
    for (let b = 0; b < bays; b++) {
      const main: Book[] = [];
      const x = -width / 2 + b * CASE.bay;
      for (let r = 0; r < CASE.rows; r++) {
        const foot = CASE.foot + r * CASE.row;
        if (!b && keepRows.includes(r)) {
          const row: Book[] = [];
          fillShelf(stock.series, x + 0.034, x + 0.866, foot, foot + 0.317, 0.105, (k) => row.push(k), recent);
          ownRows[keepRows.indexOf(r)] = { at: at.clone().multiply(new THREE.Matrix4().makeTranslation(x + 0.036, foot, 0.116)), chunk: chunkOf(row, x) };
          continue;
        }
        const fill = (from: number, to: number) => fillShelf(stock.series, from, to, foot, foot + 0.317, 0.105, (k) => main.push(k), recent);
        const slot = slots.find((k) => k.bay === b && k.row === r);
        if (!slot) { fill(x + 0.034, x + 0.866); continue; }
        // A place kept for a book that can be taken down: it stands a little proud of the row.
        const size = sizeOf(slot.n, slot.volume.lang);
        const at0 = x + slot.x;
        fill(x + 0.034, at0 - 0.001);
        fill(at0 + size.x + 0.001, x + 0.866);
        picks.add(slot.volume, at.clone().multiply(new THREE.Matrix4().makeTranslation(at0 + size.x / 2, foot, 0.123)), size);
      }
      chunkOf(main, x);
    }
  };
  /** Books in one language over the bookcases on its side, two to a case while there are more books than cases. */
  const spread = (lang: Volume['lang'], cases: number): { volume: Volume; n: number }[][] => {
    const all = books.map((volume, n) => ({ volume, n })).filter((k) => k.volume.lang === lang);
    const pairs = Math.max(0, all.length - cases);
    if (pairs > cases) throw new Error(`No room for ${all.length} books (${lang})`);
    return Array.from({ length: cases }, (_, i) => (i < pairs ? all.slice(i * 2, i * 2 + 2) : all.slice(pairs + i, pairs + i + 1)));
  };
  const chinese = spread('zh-CN', STACKS * 2 + 1);
  const english = spread('en', STACKS * 2);
  // `first`: the bay next to the nave.
  const slotsOf = (group: { volume: Volume; n: number }[], first: number, n: number): Slot[] =>
    group.map((k, i) => ({ ...k, bay: i ? 1 : first, row: i ? 3 : 4, x: 0.24 + ((n * 5 + i * 3 + 8) % 8) * 0.055 }));
  for (let i = 0; i < STACKS; i++) {
    const z = FIRST - i * CELL;
    for (const side of [-1, 1]) {
      const x = side * (NAVE + REACH / 2);
      const theirs = side < 0 ? chinese : english;
      caseAt(facing(x, FLOOR, z + 0.148, 0), 3, slotsOf(theirs[i * 2], side < 0 ? 2 : 0, i * 2 + side), !i && side > 0 ? [3, 2] : []);
      caseAt(facing(x, FLOOR, z - 0.148, Math.PI), 3, slotsOf(theirs[i * 2 + 1], side < 0 ? 0 : 2, i * 2 + 1 + side));
      // Panelled end, facing the nave, well clear of the bookcase behind it.
      trim.push(board([0.04, 2.88, 0.62], [side * (NAVE - 0.022), FLOOR + 1.44, z], 1.1));
      for (const [y, tall] of [[0.85, 1.1], [2.08, 1]]) {
        for (const s of [-1, 1]) {
          trim.push(board([0.03, tall, 0.022], [side * (NAVE - 0.047), FLOOR + y, z + s * 0.2], 1.1));
          trim.push(board([0.03, 0.022, 0.42], [side * (NAVE - 0.047), FLOOR + y + (s * tall) / 2, z], 1.1));
        }
      }
    }
  }
  for (const side of [-1, 1]) caseAt(facing(side * 2.75, FLOOR, BACK + 0.16, 0), 3, side < 0 ? slotsOf(chinese[STACKS * 2], 2, 3) : []);
  add(mergeGeometries(shelves)!, darkWood);
  add(mergeGeometries(trim)!, darkWood);

  const detail = (eye: THREE.Vector3) => {
    for (const { centre, far, near, away } of chunks) {
      if (away) { near.visible = far.visible = false; continue; }
      const close = Math.hypot(centre.x - eye.x, centre.z - eye.z) < (near.visible ? 4.2 : 3.8);
      near.visible = close;
      far.visible = !close;
    }
  };

  /* The floor shines: draw the hall upside down first, with everything in its simple form. */
  const below = new THREE.PerspectiveCamera();
  const reflect = (from: THREE.PerspectiveCamera) => {
    below.copy(from);
    below.position.set(from.position.x, 2 * FLOOR - from.position.y, from.position.z);
    below.rotation.set(-from.rotation.x, from.rotation.y, 0, 'YXZ');
    below.updateMatrixWorld();
    const size = renderer.getDrawingBufferSize(light.screen);
    const w = Math.ceil(size.x / 2), h = Math.ceil(size.y / 2);
    if (light.mirror.width !== w || light.mirror.height !== h) light.mirror.setSize(w, h);
    const hidden = [parquet, ...carpets];
    for (const m of hidden) m.visible = false;
    for (const c of chunks) { c.near.visible = false; c.far.visible = !c.away; }
    renderer.setRenderTarget(light.mirror);
    renderer.render(scene, below);
    renderer.setRenderTarget(null);
    for (const m of hidden) m.visible = true;
  };

  /* Desk light, the only real lights in the hall */
  const spot = (color: string, power: number, from: number[], to: number[], angle: number) => {
    const l = new THREE.SpotLight(color, power, 5, angle, 0.9, 2);
    l.position.set(from[0], from[1], from[2]);
    l.target.position.set(to[0], to[1], to[2]);
    l.castShadow = true;
    l.shadow.mapSize.setScalar(1024);
    l.shadow.bias = -0.0004;
    l.shadow.normalBias = 0.006;
    l.shadow.camera.near = 0.05;
    scene.add(l, l.target);
    return l;
  };
  const byLamp = spot('#ffd9a0', 1.7, [-0.32, 0.33, -0.29], [0.12, 0, 0.02], 1.25);
  const above = spot('#ffffff', 1, [0.3, 2.4, 0.5], [0, 0, -0.4], 0.95);
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  /* A brass plate on the edge of the reader's own shelf */
  const plate = document.createElement('canvas');
  plate.width = 384;
  plate.height = 72;
  const pc = plate.getContext('2d')!;
  pc.fillStyle = '#b98f49';
  pc.fillRect(0, 0, 384, 72);
  pc.strokeStyle = pc.fillStyle = '#2a1708';
  pc.lineWidth = 3;
  pc.strokeRect(8, 8, 368, 56);
  pc.font = tr(`600 38px ${HAN}`, `600 32px ${LATIN}`);
  pc.textAlign = 'center';
  pc.textBaseline = 'middle';
  pc.fillText(tr('我 的 书', 'MY  BOOKS'), 192, 38);
  const engraved = new THREE.CanvasTexture(plate);
  engraved.colorSpace = THREE.SRGBColorSpace;
  engraved.anisotropy = 8;
  const plaque = add(new THREE.PlaneGeometry(0.112, 0.021), std({ map: engraved, roughness: 0.38, metalness: 0.45 }));
  plaque.applyMatrix4(ownRows[0].at.clone().multiply(new THREE.Matrix4().makeTranslation(0.414, -0.0135, 0.0305)));

  /** Stand the reader's books on their own shelf, in place of whatever was there. `noted`: the notebook is about, too. */
  const shelve = (mine: Volume[], noted: boolean) => {
    picks.forget(books.length);
    const spinesOf = stock.mine(mine);
    const sizes = sizesOf(mine);
    let row = 0;
    let x = 0;
    mine.forEach((volume, i) => {
      const size = sizes[i];
      if (x + size.x > OWN.wide) { row++; x = 0; }
      if (row >= OWN.rows) return;
      const at = ownRows[row].at.clone().multiply(new THREE.Matrix4().makeTranslation(x + size.x / 2, 0, -((i * 5) % 8) * 0.0009));
      picks.add(volume, at, size, spinesOf[i]);
      x += size.x + OWN.gap;
    });
    ownRows.forEach(({ chunk }, i) => { chunk.away = mine.length > 0 && i <= row; });
    plaque.visible = mine.length > 0;
    if (noted) picks.add(notebook, new THREE.Matrix4(), notebookSize());
  };

  /** The light at an hour, with the lamp on the desk out (0) or lit (1). */
  const setLight = (hour: number, lampOn: number) => {
    const sky = skyAt(hour);
    light.set(sky, hour);
    country.color.setRGB(...sky.view);
    fog.color.setRGB(...sky.haze);
    haze.opacity = sky.lamps;
    renderer.toneMappingExposure = sky.exposure;
    deskLamp.glow(lampOn);
    byLamp.intensity = 1.7 * lampOn;
    // By day it comes in on one side, rather than from the lamps overhead.
    const day = THREE.MathUtils.smoothstep(1 - sky.lamps, 0.5, 1);
    above.position.set(THREE.MathUtils.lerp(0.3, 1.5 * sunAt(hour)[0], day), 2.4, THREE.MathUtils.lerp(0.5, 0.1, day));
    above.color.setRGB(...sky.desk);
    above.intensity = above.position.distanceToSquared(above.target.position);
    renderer.shadowMap.needsUpdate = true;
  };
  /** Things on the desk that can be used, as boxes about their places. */
  const useful = {
    lamp: { at: new THREE.Matrix4().makeTranslation(lampModel.position), reach: deskLamp.reach },
    clock: { at: new THREE.Matrix4().makeRotationY(CLOCK.turn).setPosition(...CLOCK.at), reach: [new THREE.Box3(new THREE.Vector3(-0.17, 0, -0.06), new THREE.Vector3(0.17, 0.2, 0.06))] },
  };

  // Brass and gilding reflect this hall, seen from beside the desk. An empty stand-in of the
  // same size lets the shaders be prepared just once, and in the background: first for the
  // pictures taken of the hall, then for the screen.
  const pmrem = new THREE.PMREMGenerator(renderer);
  let around = pmrem.fromScene(new THREE.Scene());
  scene.environment = around.texture;
  const settled = () => {
    const old = around;
    around = pmrem.fromScene(scene, 0, 0.05, 40, { position: new THREE.Vector3(0, 0.6, -1.1) });
    scene.environment = around.texture;
    old.dispose();
  };

  return {
    scene, picks, solid, order, shelve, setLight, settled,
    useful: () => useful,
    async prepare() {
      renderer.setRenderTarget(light.mirror);
      const forPictures = renderer.compileAsync(scene, camera);
      renderer.setRenderTarget(null);
      await Promise.all([forPictures, renderer.compileAsync(scene, camera)]);
      settled();
    },
    before(over, neck) {
      if (!over) reflect(camera); // the floor is out of sight behind the desk
      detail(neck);
    },
    /** That way, up to the first thing in between. */
    spotAt(ray, neck) {
      const p = ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -FLOOR), new THREE.Vector3()) ?? ray.at(6, new THREE.Vector3());
      const way = new THREE.Vector2(p.x - neck.x, p.z - neck.z);
      if (way.length() > 12) way.setLength(12);
      const at = new THREE.Vector2(neck.x, neck.z);
      const stride = way.clone().setLength(0.08);
      for (let i = 0; i < way.length() / 0.08; i++) {
        const next = at.clone().add(stride);
        const stopped = keepClear(next.clone(), at, 0.02).distanceTo(next) > 0.001;
        const atDesk = at.y > -0.95 && Math.abs(at.x) < 1.25;
        if (stopped && !atDesk) break;
        at.copy(next);
      }
      return at;
    },
    atSeat(ray) {
      const at = ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3());
      return !!at && Math.abs(at.x) < 0.95 && at.z > -0.62;
    },
    standFor(k, neck, seated) {
      const out = new THREE.Vector3(0, 0, 1).applyQuaternion(k.home.q);
      const from = new THREE.Vector3(neck.x - k.home.p.x, 0, neck.z - k.home.p.z);
      if (!seated && from.dot(out) > 0.4 && from.length() < 1.6) return null;
      return new THREE.Vector2(k.home.p.x + out.x * 0.92, k.home.p.z + out.z * 0.92);
    },
  };
}

export const place: Place = {
  id: 'hall',
  rest: new THREE.Matrix4(),
  grounds: floorOfHall,
  far: 40,
  tone: THREE.AgXToneMapping,
  words: tr<Place['words']>(
    {
      back: '回到书桌', up: '抬头', down: '低头看书',
      around: '点击地面走过去 · 垂着红丝带的书可以取下来', keyed: '按 Tab 选一本书 · 用 WASD 走动',
      bring: '带回桌上', away: '放回书架', near: '在桌上',
      full: (title) => `桌上放不下了，${title}已放回书架`,
    },
    {
      back: 'Back to the desk', up: 'Look up', down: 'Look at the book',
      around: 'Click the floor to walk · Books with a red ribbon can be taken down', keyed: 'Tab to pick a book · WASD to walk',
      bring: 'Bring to the desk', away: 'Put it back', near: 'on the desk',
      full: (title) => `No room on the desk: ${title} is back on the shelf`,
    },
  ),
  build: buildHall,
};
