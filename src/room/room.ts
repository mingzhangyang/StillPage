import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { type BookSlot, board, bookcase, brass, lamp, openBook } from './furniture';

/*
 * Units are metres. The origin is the middle of the open book, on the desk top;
 * +z points at the reader and the bookcases stand in the distance along -z.
 */
const FLOOR = -0.76;
const CEILING = 2.3;
const LEFT = -2.7;
const RIGHT = 2.7;
const BACK = -3.1;
const FRONT = 2.2;

const LAMP = new THREE.Vector3(-0.36, 0, -0.31);

export async function buildRoom(renderer: THREE.WebGLRenderer): Promise<THREE.Scene> {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#0c0805');

  const base = `${import.meta.env.BASE_URL}room/`;
  const textures = new THREE.TextureLoader().setPath(base);
  const load = async (file: string, color: boolean, repeat = 1) => {
    const texture = await textures.loadAsync(file);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.setScalar(repeat);
    texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    if (color) texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  };
  const models = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  // By default embedded images are fetched from blob: URLs, which a strict
  // content security policy blocks. Loading them as plain images is allowed.
  models.register((parser) => {
    parser.textureLoader = new THREE.TextureLoader(parser.options.manager);
    return { name: 'plain-images' };
  });
  const [desk, deskNormal, deskRough, wood, woodNormal, floor, leatherNormal, view, objects] = await Promise.all([
    load('desk.webp', true),
    load('desk-normal.webp', false),
    load('desk-rough.webp', false),
    load('wood.webp', true),
    load('wood-normal.webp', false),
    load('floor.webp', true),
    load('leather-normal.webp', false),
    load('view.webp', true),
    models.loadAsync(`${base}objects.glb`),
  ]);

  const std = (options: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(options);
  const deskWood = std({ map: desk, normalMap: deskNormal, roughnessMap: deskRough, color: '#e8dccf' });
  const darkWood = std({ map: wood, normalMap: woodNormal, roughness: 0.55, color: '#d6c8ba' });
  const wall = std({ color: '#5c7060', roughness: 0.95 });

  const add = (geometry: THREE.BufferGeometry, material: THREE.Material, cast = true) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  };

  /* ---------- Shell ---------- */

  const width = RIGHT - LEFT;
  const depth = FRONT - BACK;
  const midZ = (FRONT + BACK) / 2;
  add(board([width, 0.02, depth], [0, FLOOR - 0.01, midZ], 1.3), std({ map: floor, roughness: 0.42, color: '#b59a7c' }), false);
  add(board([width, 0.02, depth], [0, CEILING, midZ], 1), std({ color: '#8f8a80', roughness: 1 }), false);
  add(board([width, CEILING - FLOOR, 0.02], [0, (CEILING + FLOOR) / 2, FRONT], 1), wall, false);
  add(board([width, CEILING - FLOOR, 0.02], [0, (CEILING + FLOOR) / 2, BACK - 0.16], 1), wall, false);
  add(board([0.02, CEILING - FLOOR, depth], [RIGHT + 0.16, (CEILING + FLOOR) / 2, midZ], 1), wall, false);

  // Left wall, with a tall window in it.
  const win = { z: -1.25, half: 0.62, sill: -0.22, head: 1.85 };
  const wallPiece = (z0: number, z1: number, y0: number, y1: number, material: THREE.Material, x = LEFT, t = 0.12) =>
    add(board([t, y1 - y0, z1 - z0], [x, (y0 + y1) / 2, (z0 + z1) / 2], 1), material);
  const z0 = win.z - win.half;
  const z1 = win.z + win.half;
  wallPiece(BACK - 0.2, z0, FLOOR, CEILING, wall);
  wallPiece(z1, FRONT, FLOOR, CEILING, wall);
  wallPiece(z0, z1, FLOOR, win.sill, wall);
  wallPiece(z0, z1, win.head, CEILING, wall);
  for (const z of [z0, win.z, z1]) wallPiece(z - 0.03, z + 0.03, win.sill, win.head, darkWood, LEFT, 0.16);
  for (const y of [win.sill, 0.48, 1.17, win.head]) wallPiece(z0, z1, y - 0.02, y + 0.02, darkWood, LEFT, 0.15);
  wallPiece(z0 - 0.08, z1 + 0.08, win.sill - 0.06, win.sill - 0.02, darkWood, LEFT + 0.05, 0.28);
  wallPiece(z1 + 0.03, FRONT, FLOOR, -0.02, darkWood, LEFT + 0.02);
  wallPiece(z1 + 0.03, FRONT, -0.02, 0.02, darkWood, LEFT + 0.03, 0.15);

  const outside = new THREE.Mesh(
    new THREE.PlaneGeometry(4.6, 4.6),
    new THREE.MeshBasicMaterial({ map: view, color: '#7d86a6' }),
  );
  outside.position.set(LEFT - 1.4, 0.95, win.z - 0.5);
  outside.rotation.y = Math.PI / 2;
  scene.add(outside);

  const velvet = std({ color: '#4c1d1a', roughness: 0.9, side: THREE.DoubleSide });
  for (const side of [-1, 1]) {
    const cloth = new THREE.PlaneGeometry(0.42, 2.75, 80, 1);
    const p = cloth.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      p.setZ(i, Math.sin(x * 88) * 0.025 + Math.sin(x * 37 + side) * 0.014);
    }
    cloth.computeVertexNormals();
    const curtain = add(cloth, velvet);
    curtain.position.set(LEFT + 0.16, FLOOR + 1.39, win.z + side * (win.half + 0.12));
    curtain.rotation.y = Math.PI / 2;
  }
  const rail = add(new THREE.CylinderGeometry(0.014, 0.014, 1.95, 12), brass);
  rail.position.set(LEFT + 0.16, FLOOR + 2.77, win.z);
  rail.rotation.x = Math.PI / 2;

  /* ---------- Desk ---------- */

  const top = add(board([1.9, 0.038, 0.98], [0, -0.019, -0.13], 0.95, true), deskWood);
  top.name = 'desk';
  add(board([1.8, 0.12, 0.88], [0, -0.098, -0.13], 0.95, true), deskWood);
  for (const x of [-0.86, 0.86]) {
    for (const z of [-0.53, 0.27]) add(board([0.07, 0.62, 0.07], [x, -0.46, z], 0.95, true), deskWood);
  }
  const blotter = std({ color: '#173024', normalMap: leatherNormal, roughness: 0.62 });
  add(board([0.62, 0.003, 0.42], [0, 0.0015, 0], 0.22), blotter);
  for (const [w, d, x, z] of [[0.594, 0.0012, 0, -0.197], [0.594, 0.0012, 0, 0.197], [0.0012, 0.394, -0.297, 0], [0.0012, 0.394, 0.297, 0]]) {
    add(new THREE.BoxGeometry(w, 0.0034, d).translate(x, 0.0017, z), brass, false);
  }
  scene.add(openBook(leatherNormal));
  const lampModel = lamp();
  lampModel.position.copy(LAMP);
  scene.add(lampModel);

  /* ---------- Scanned objects ---------- */

  const object = (name: string) => {
    const found = objects.scene.getObjectByName(name)!;
    found.traverse((o) => {
      if (o instanceof THREE.Mesh) o.castShadow = o.receiveShadow = !o.material.transparent;
    });
    return found;
  };
  const place = (name: string, at: [number, number, number], turn = 0, scale = 1) => {
    const o = object(name);
    const holder = new THREE.Group();
    holder.add(o);
    holder.position.set(...at);
    holder.rotation.y = turn;
    holder.scale.setScalar(scale);
    scene.add(holder);
    return holder;
  };

  const cup = object('tea_set_01_cup_small_02');
  const saucer = object('tea_set_01_saucer_circular_03');
  // Centre the bowl on the saucer; the handle sticks out along -z.
  const centre = (o: THREE.Object3D, y: number, radius: number) => {
    const box = new THREE.Box3().setFromObject(o);
    o.position.x -= (box.min.x + box.max.x) / 2;
    o.position.y += y - box.min.y;
    o.position.z += radius - box.max.z;
  };
  centre(saucer, 0, 0.0745);
  centre(cup, 0.004, 0.0535);
  const tea = add(new THREE.CircleGeometry(0.0445, 40), std({ color: '#3a1804', roughness: 0.06 }), false);
  tea.rotation.x = -Math.PI / 2;
  tea.position.y = 0.056;
  const cupGroup = place('tea_set_01', [0.42, 0.001, -0.16], -0.9);
  cupGroup.add(tea);

  place('round_spectacles', [0.4, 0.024, 0.09], 2.5);
  place('mantel_clock_01', [1.02, 0.001, -0.43], -0.42);
  const chair = place('ArmChair_01', [1.25, FLOOR, -1.85], -0.7);
  chair.traverse((o) => {
    if (o instanceof THREE.Mesh) (o.material as THREE.MeshStandardMaterial).color.set('#b7a98c');
  });
  place('brass_vase_03', [-0.78, 0, -0.42], 0, 1.15);
  const frame = place('fancy_picture_frame_01', [LEFT + 0.07, 0.85, 0.35], Math.PI / 2, 1.5);
  frame.name = 'painting';

  /* ---------- Books ---------- */

  const set = object('book_encyclopedia_set_01');
  set.updateWorldMatrix(true, true);
  const designs = set.children.map((node) => {
    const parts: { geometry: THREE.BufferGeometry; material: THREE.Material }[] = [];
    const box = new THREE.Box3();
    node.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const geometry = o.geometry.clone() as THREE.BufferGeometry;
      // Undo the packing of positions into small integers before baking.
      const packed = geometry.attributes.position;
      const position = new THREE.Float32BufferAttribute(packed.count * 3, 3);
      for (let i = 0; i < packed.count; i++) position.setXYZ(i, packed.getX(i), packed.getY(i), packed.getZ(i));
      geometry.setAttribute('position', position);
      geometry.applyMatrix4(o.matrixWorld);
      geometry.computeBoundingBox();
      box.union(geometry.boundingBox!);
      parts.push({ geometry, material: o.material });
    });
    // Stand each volume on its own origin: centred, on its foot, spine at z = 0.
    for (const { geometry } of parts) geometry.translate(-(box.min.x + box.max.x) / 2, -box.min.y, -box.max.z);
    return { parts, width: box.max.x - box.min.x };
  });

  const slots: BookSlot[][] = designs.map(() => []);
  const widths = designs.map((d) => d.width);
  const stand = (matrix: THREE.Matrix4) => (slot: BookSlot) => {
    slot.matrix.premultiply(matrix);
    slots[slot.design].push(slot);
  };
  for (const [caseWidth, bays, x, z, turn] of [
    [width - 0.2, 6, 0, BACK, 0],
    [3.6, 4, RIGHT, -1.05, -Math.PI / 2],
  ]) {
    const at = new THREE.Matrix4().makeRotationY(turn).setPosition(x, FLOOR, z);
    const shelves = bookcase(caseWidth, bays, darkWood, widths, stand(at));
    shelves.applyMatrix4(at);
    scene.add(shelves);
  }

  // A few volumes left lying on the desk.
  [[4, 0.2, '#a5524a'], [0, -0.12, '#7f9a78'], [13, 0.34, '#d8b98a']].reduce((y, [design, turn, tint]) => {
    const thickness = widths[design as number];
    const lying = new THREE.Matrix4()
      .makeRotationY(1.35 + (turn as number))
      .multiply(new THREE.Matrix4().makeRotationZ(Math.PI / 2))
      .setPosition(-0.62, y + thickness / 2, 0.02);
    lying.multiply(new THREE.Matrix4().makeTranslation(0, -0.118, 0.08));
    slots[design as number].push({ matrix: lying, tint: new THREE.Color(tint as string), design: design as number });
    return y + thickness;
  }, 0.001);

  designs.forEach(({ parts }, d) => {
    parts.forEach(({ geometry, material }) => {
      const instances = new THREE.InstancedMesh(geometry, material, slots[d].length);
      const isCover = material.name.endsWith('cover');
      slots[d].forEach((slot, i) => {
        instances.setMatrixAt(i, slot.matrix);
        if (isCover) instances.setColorAt(i, slot.tint);
      });
      instances.castShadow = instances.receiveShadow = true;
      instances.frustumCulled = false;
      scene.add(instances);
    });
  });

  /* ---------- Light ---------- */

  const spot = (color: string, intensity: number, from: [number, number, number], to: [number, number, number], angle: number, shadow = 0) => {
    const light = new THREE.SpotLight(color, intensity, 0, angle, 0.9, 2);
    light.position.set(...from);
    light.target.position.set(...to);
    if (shadow) {
      light.castShadow = true;
      light.shadow.mapSize.setScalar(shadow);
      light.shadow.radius = 2.5;
      light.shadow.bias = -0.0004;
      light.shadow.normalBias = 0.006;
      light.shadow.camera.near = 0.05;
    }
    scene.add(light, light.target);
  };
  // The desk lamp, then its light bouncing around under the shade.
  spot('#ffd9a0', 2.1, [LAMP.x + 0.04, 0.33, LAMP.z + 0.02], [0.12, 0, 0.02], 1.25, 2048);
  // Lights above the reader and above the bookcases.
  spot('#ffe6c8', 6, [0.3, 2.2, 0.5], [0, 0, -0.4], 0.95, 1024);
  for (const x of [-1.35, 1.35]) spot('#ffcf96', 30, [x, 2.2, -1.35], [x, 0.35, BACK], 0.95, 1024);
  spot('#ffd9a8', 20, [1.1, 2.2, -0.9], [RIGHT, 0.4, -1.1], 1);
  spot('#ffd9a8', 7, [LEFT + 0.9, 2.1, 0.35], [LEFT, 0.75, 0.35], 0.7);
  // Dusk through the window.
  spot('#9db2e6', 26, [LEFT - 0.9, 1.9, win.z], [0.4, FLOOR, -1.1], 0.6, 1024);
  scene.add(new THREE.HemisphereLight('#ffe2bd', '#6b4a30', 0.24));

  // Let the finished room light itself: every surface then reflects what is really around it.
  const pmrem = new THREE.PMREMGenerator(renderer);
  // The second pass adds light that has bounced once already.
  for (let bounce = 0; bounce < 2; bounce++) {
    const previous = scene.environment;
    scene.environment = pmrem.fromScene(scene, 0, 0.05, 20, { position: new THREE.Vector3(0, 0.75, -0.9) }).texture;
    previous?.dispose();
  }
  scene.environmentIntensity = 0.55;
  pmrem.dispose();
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  return scene;
}
