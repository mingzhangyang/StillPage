import * as THREE from 'three';
import { bindings, BOARD, bookShape, dressBooks, fit, HAN, type Layout, LATIN, type library, type Volume } from './books';
import { bookContact } from './contact';
import { INK_GAP, openBook, PAPER_Y } from './furniture';
import { inked } from './ink';
import { looseLeaf } from './leaf';
import type { Sheet } from './text';

/* Books that can be taken down, carried to the desk, stacked there and opened. */

export interface Pose { p: THREE.Vector3; q: THREE.Quaternion }
export interface Pick extends Pose {
  volume: Volume;
  index: number;
  size: THREE.Vector3;
  home: Pose;
  where: 'shelf' | 'hand' | 'desk' | 'open' | 'moving';
  /** At home it lies under others, out of sight. */
  deep: boolean;
  /** It is at home in another place: here it can be had only while it lies on the table. */
  away: boolean;
  nudge: number;
  hover: boolean;
  cell: number;
}
interface Move { pick: Pick; from: Pose; to: () => Pose; slide?: THREE.Vector3; back?: boolean; lift: number; ms: number; t: number; done: () => void }

const DESK_Y = 0.003;
export interface Print { canvas: HTMLCanvasElement; fraction: number }
/** Where the two pages of an open book of this size lie. */
export const sheetOf = (size: THREE.Vector3, tilt = 0): Sheet => ({
  width: (size.z - 0.003) * 2,
  height: size.y - 0.007,
  y: DESK_Y + size.x / 2 + INK_GAP, tilt,
});

/** The sewing keeps some of the paper on either side even at the very first and last pages. */
export const tiltOf = (size: THREE.Vector3, fraction: number) =>
  Math.asin((1 - 2 * fraction) * 0.66 * (size.x / 2 - BOARD) / (size.z - 0.003));

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const basis = (x: THREE.Vector3, y: THREE.Vector3, z: THREE.Vector3) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
/** Lying closed in the reading place: cover up, spine to the left. */
const CLOSED = basis(V(0, 1, 0), V(0, 0, -1), V(-1, 0, 0));
/** Lying in a pile: cover up, spine towards the reader. */
const PILED = basis(V(0, 1, 0), V(-1, 0, 0), V(0, 0, 1));
/** Held up: cover towards the eye, spine to the left. */
const HELD = basis(V(0, 0, 1), V(0, 1, 0), V(-1, 0, 0));
const UP = V(0, 1, 0);
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const span = (t: number, a: number, b: number) => ease(THREE.MathUtils.clamp((t - a) / (b - a), 0, 1));

/* ---------- Covers, drawn when a book leaves its shelf ---------- */

const COVER = { w: 448, h: 640, cols: 4, rows: 2 };

function drawCover(c: CanvasRenderingContext2D, p: Volume, isNotebook: boolean): void {
  const { w, h } = COVER;
  // Red is ink or gold, green is paper.
  c.fillStyle = '#000';
  c.fillRect(0, 0, w, h);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  if (isNotebook) {
    // A paper label to write on, and a band that keeps it shut.
    c.fillStyle = '#0f0';
    c.fillRect(104, 118, 240, 150);
    c.strokeStyle = c.fillStyle = '#ff0';
    c.lineWidth = 3;
    c.strokeRect(112, 126, 224, 134);
    // "Reading Notes" is longer than its Chinese name, and may have to shrink to the label.
    fit(c, p.book, (px) => `700 ${px}px ${/[一-鿿]/.test(p.book) ? HAN : LATIN}`, 40, 200);
    c.fillText(p.book, w / 2, 178);
    c.fillRect(144, 218, 160, 2);
    c.fillStyle = '#500';
    c.fillRect(392, 0, 14, h);
    return;
  }
  if (/[一-鿿]/.test(p.book)) {
    const chars = [...p.book.replace(/[·：:（(].*$/, '')].slice(0, 12);
    const step = Math.min(58, 330 / chars.length);
    const tall = Math.max(190, chars.length * step + 56);
    c.fillStyle = '#0f0';
    c.fillRect(300, 44, 92, tall);
    c.strokeStyle = c.fillStyle = '#ff0';
    c.lineWidth = 3;
    c.strokeRect(307, 51, 78, tall - 14);
    c.lineWidth = 1;
    c.strokeRect(312, 56, 68, tall - 24);
    c.font = `700 ${step * 0.86}px ${HAN}`;
    chars.forEach((ch, i) => c.fillText(ch, 346, 44 + tall / 2 + (i - (chars.length - 1) / 2) * step));
    c.fillStyle = '#a00';
    c.font = `24px ${HAN}`;
    [...p.author].slice(0, 10).forEach((ch, i) => c.fillText(ch, 346, 44 + tall + 40 + i * 29));
    // Stitching along the spine.
    c.fillStyle = '#700';
    c.fillRect(34, 0, 3, h);
    for (const y of [40, 226, 412, 598]) c.fillRect(0, y, 36, 3);
    return;
  }
  c.strokeStyle = '#e00';
  c.lineWidth = 5;
  c.strokeRect(30, 30, w - 60, h - 60);
  c.lineWidth = 1.5;
  c.strokeRect(41, 41, w - 82, h - 82);
  c.fillStyle = '#e00';
  for (const x of [60, w - 60]) for (const y of [60, h - 60]) {
    c.beginPath();
    c.arc(x, y, 5, 0, 7);
    c.fill();
  }
  const rows: string[] = [];
  for (const word of p.book.split(/\s+/)) {
    const last = rows[rows.length - 1];
    if (last && (last + word).length < 11) rows[rows.length - 1] = `${last} ${word}`;
    else rows.push(word);
  }
  const step = Math.min(58, 230 / rows.length);
  rows.forEach((row, i) => {
    fit(c, row.toUpperCase(), (px) => `700 ${px}px ${LATIN}`, step * 0.76, w - 130);
    c.fillText(row.toUpperCase(), w / 2, 218 + (i - (rows.length - 1) / 2) * step);
  });
  c.fillRect(w / 2 - 60, 372, 120, 2);
  c.save();
  c.translate(w / 2, 373);
  c.rotate(Math.PI / 4);
  c.fillRect(-7, -7, 14, 14);
  c.restore();
  fit(c, p.author, (px) => `italic ${px}px ${LATIN}`, 30, w - 130);
  c.fillText(p.author, w / 2, 468);
}

/* ---------- */

interface Tools {
  /** Holds the books; what it calls its origin is where the open one lies. */
  frame: THREE.Object3D;
  /** The surface directly under the covers. */
  surface: THREE.MeshStandardMaterial;
  /** What the marker falls onto at the foot of the book. */
  support?: 'desk' | 'mat' | 'ledge';
  /** Where closed books are piled, seen from there: two piles, and the notebook. The desk itself if left out. */
  table?: { at: THREE.Matrix4; piles: [number, number][] };
  /** A silk marker hangs out of every book that is at home. */
  marked?: boolean;
  camera: THREE.PerspectiveCamera;
  stock: ReturnType<typeof library>;
  leather: THREE.Texture;
  lit: <T extends THREE.Material>(m: T, also?: (s: THREE.WebGLProgramParametersWithUniforms) => void) => T;
  anisotropy: number;
  /** Most books there can ever be. */
  room: number;
  /** Has a place of its own on the desk, on none of the piles. */
  notebook: Volume;
  /** What a book shows when it is opened. */
  print: (volume: Volume) => Print;
}

export function pickable({ frame, surface, support = 'desk', table, marked = false, camera, stock, leather, lit, anisotropy, room, notebook, print }: Tools) {
  const list: Pick[] = [];
  frame.updateMatrixWorld(true);
  const inwards = frame.matrixWorld.clone().invert();
  const contact = bookContact(surface, inwards);
  const level = new THREE.Quaternion().setFromRotationMatrix(table?.at ?? new THREE.Matrix4());
  const within = ({ p, q }: Pose, from: THREE.Matrix4): Pose => {
    const to = { p: V(0, 0, 0), q: new THREE.Quaternion() };
    new THREE.Matrix4().compose(p, q, V(1, 1, 1)).premultiply(from).decompose(to.p, to.q, V(1, 1, 1));
    return to;
  };
  const canvas = document.createElement('canvas');
  canvas.width = COVER.w * COVER.cols;
  canvas.height = COVER.h * COVER.rows;
  const ink = canvas.getContext('2d')!;
  const sheet = new THREE.CanvasTexture(canvas);
  sheet.flipY = false;
  sheet.anisotropy = anisotropy;
  const held = { value: new THREE.Vector2(0, -9) }; // how strongly, and which cover
  const material = new THREE.MeshStandardMaterial();
  lit(material, dressBooks(material, stock, leather, { sheet: { value: sheet }, cols: COVER.cols, rows: COVER.rows, held }));
  const shade = new THREE.MeshDepthMaterial();
  shade.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 rim; attribute vec3 size;')
      .replace('#include <begin_vertex>', 'vec3 transformed = position * size + rim;');
  };
  const instanced = (shape: THREE.BufferGeometry, count: number) => {
    const g = new THREE.BufferGeometry();
    for (const name of ['position', 'rim', 'normal', 'part']) g.setAttribute(name, shape.attributes[name]);
    g.setIndex(shape.index);
    for (const [name, n] of [['size', 3], ['cloth', 3], ['look', 3], ['cover', 1]] as const) g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(count * n), n));
    const mesh = new THREE.InstancedMesh(g, material, count);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.customDepthMaterial = shade;
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    return mesh;
  };
  const NOWHERE = new THREE.Matrix4().makeScale(0, 0, 0);
  const books = instanced(bookShape(true, true), room);
  for (let i = 0; i < room; i++) books.setMatrixAt(i, NOWHERE);
  frame.add(books);

  /* A silk marker hanging over the edge of the shelf tells which books can be opened. */
  const silk = new THREE.BufferGeometry();
  {
    const path = [[-0.03, 0.0012], [0.016, 0.0014], [0.0215, -0.001], [0.0235, -0.007], [0.0235, -0.03], [0.026, -0.055], [0.0245, -0.082]];
    const wide = 0.0062;
    const at: number[] = [], index: number[] = [];
    path.forEach(([z, y], i) => {
      const tail = i === path.length - 1;
      at.push(-wide, y, z, 0, y + (tail ? 0.007 : 0), z, wide, y, z);
      if (i) for (const k of [0, 1]) {
        const a = (i - 1) * 3 + k, b = a + 3;
        index.push(a, b, a + 1, a + 1, b, b + 1);
      }
    });
    silk.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    silk.setIndex(index);
    silk.computeVertexNormals();
  }
  const markers = new THREE.InstancedMesh(silk, lit(new THREE.MeshStandardMaterial({ color: '#c01f1a', roughness: 0.55, side: THREE.DoubleSide, emissive: '#5a0804', emissiveIntensity: 0.9 })), room);
  for (let i = 0; i < room; i++) markers.setMatrixAt(i, NOWHERE);
  markers.frustumCulled = false;
  frame.add(markers);

  /* The one open book: its left half turns about the spine. */
  const spread = new THREE.Group();
  const hinge = new THREE.Group();
  const { left, right, paper, shape } = openBook(support);
  const seen = new Set<THREE.Material>();
  for (const o of [...left.children, ...right.children]) {
    const m = (o as THREE.Mesh).material as THREE.Material;
    if (!seen.has(m)) lit(m);
    seen.add(m);
  }
  /** What is printed: on the left-hand and the right-hand page, and on the leaf between them, whose sides are a right-hand page and the left-hand one after it. */
  const print4 = [THREE.FrontSide, THREE.FrontSide, THREE.FrontSide, THREE.BackSide].map((side) => inked(lit(new THREE.MeshStandardMaterial({ name: 'type', transparent: true, roughness: 0.95, side, map: new THREE.Texture() }))));
  const inkFaces = [left, right].map((half, i) => {
    const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(i - 0.5, 0, 0);
    const uv = g.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setX(k, (uv.getX(k) + i) / 2);
    const words = new THREE.Mesh(g, print4[i]);
    words.receiveShadow = true;
    half.add(words);
    return words;
  });
  const front = instanced(bookShape(true, true, 'front'), 1);
  const back = instanced(bookShape(true, true, 'back'), 1);
  const spine = instanced(bookShape(true, true, 'spine'), 1);
  hinge.add(left, front);
  const loose = looseLeaf(lit(paper.clone()), print4[2], print4[3]);
  spread.add(hinge, right, back, spine, loose.group);
  spread.position.y = DESK_Y;
  spread.visible = false;
  frame.add(spread);

  const dress = (mesh: THREE.InstancedMesh, i: number, k: Pick) => {
    const { attributes: a } = mesh.geometry;
    const { cloth, title, binding, edge } = looks[k.index];
    a.size.setXYZ(i, k.size.x, k.size.y, k.size.z);
    a.cloth.setXYZ(i, cloth.r, cloth.g, cloth.b);
    a.look.setXYZ(i, title, binding, edge);
    a.cover.setX(i, k.cell);
    for (const name of ['size', 'cloth', 'look', 'cover']) a[name].needsUpdate = true;
  };
  const looks: { cloth: THREE.Color; title: number; binding: number; edge: number }[] = [];

  let fold = 1; // 1 closed … 0 open
  let opened: Pick | null = null;
  let fraction = 0.5, tilt = 0;
  const stack = (to: number) => {
    fraction = to;
    if (!opened) return;
    const { size } = opened;
    const { width, height } = sheetOf(size);
    const h = size.x / 2, pivot = h + INK_GAP;
    tilt = tiltOf(size, to) * (1 - fold);
    shape(width / 2, height, h, tilt);
    for (const face of inkFaces) {
      face.scale.set(width / 2, 1, height);
      face.position.y = pivot;
      face.rotation.z = tilt;
    }
    // The loose leaf is measured from the foot of the book. Rotate about the ink.
    loose.group.rotation.z = tilt;
    loose.group.position.set(pivot * Math.sin(tilt), pivot * (1 - Math.cos(tilt)), 0);
    shadows = true;
  };
  const bend = () => {
    if (!opened) return;
    const { size } = opened;
    const h = size.x / 2;
    contact(size, fold);
    hinge.position.y = h;
    hinge.rotation.z = -Math.PI * fold;
    stack(fraction);
    const closed = new THREE.Matrix4().compose(V(0, h, size.y / 2), CLOSED, V(1, 1, 1));
    back.setMatrixAt(0, closed);
    // Undo the turn of the hinge for the closed position.
    front.setMatrixAt(0, new THREE.Matrix4().makeRotationZ(Math.PI).multiply(new THREE.Matrix4().makeTranslation(0, -h, 0)).multiply(closed));
    const drop = 1 - fold;
    // Flatten the round back into the gap between the boards as the book opens.
    spine.setMatrixAt(0, new THREE.Matrix4().makeTranslation(0, h * fold + 0.0002 * drop, 0)
      .multiply(new THREE.Matrix4().makeRotationZ((Math.PI / 2) * drop)).multiply(new THREE.Matrix4().makeTranslation(0, -h, 0)).multiply(closed)
      .scale(V(fold + 0.011 / size.x * drop, 1, fold + 0.45 * drop)));
    for (const m of [front, back, spine]) m.instanceMatrix.needsUpdate = true;
  };
  const show = (k: Pick) => {
    opened = k;
    left.position.y = -k.size.x / 2;
    for (const m of [front, back, spine]) dress(m, 0, k);
  };
  let printed = new THREE.Texture();
  const onPaper = (words: HTMLCanvasElement) => {
    const map = new THREE.CanvasTexture(words);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = anisotropy;
    return map;
  };
  /** Print the open book anew, when it is opened or the size of the type changes. */
  const setType = ({ canvas, fraction }: Print) => {
    still();
    stack(fraction);
    printed.dispose();
    printed = onPaper(canvas);
    for (const m of print4) m.map = printed;
  };

  /* A leaf of it, turned from one side to the other; and one whose corner lifts when a hand is near. */
  let leaf: { by: 1 | -1; t: number; ms: number; lift: number; from: number; to: number; old: THREE.Texture; done: () => void } | null = null;
  let near: -1 | 0 | 1 = 0; // the corner the hand is at: the left-hand one, none, or the right-hand one
  let raised: -1 | 0 | 1 = 0;
  let lift = 0;
  const bendLeaf = (way: number, much: number) => {
    const { size } = opened!;
    loose.bend(way, much, { width: size.z - 0.003, height: size.y - 0.007, thick: size.x / 2 / PAPER_Y });
  };
  /** The leaf has come down. */
  const land = () => {
    if (!leaf) return;
    const { old, done, to } = leaf;
    leaf = null;
    stack(to);
    loose.group.visible = false;
    for (const m of print4) m.map = printed;
    old.dispose();
    done();
  };
  /** Every leaf lies in its place at once. */
  const still = () => {
    land();
    loose.group.visible = false;
    raised = lift = 0;
  };
  const turnLeaf = (by: 1 | -1, words: Print, ms: number) => new Promise<void>((done) => {
    if (quick) { setType(words); done(); return; }
    land();
    leaf = { by, t: 0, ms, lift: raised === by ? lift : 0, from: fraction, to: words.fraction, old: printed, done };
    raised = lift = 0;
    printed = onPaper(words.canvas);
    // Whichever way it goes, the earlier pages are on the left and on the front of the leaf.
    const [earlier, later] = by > 0 ? [leaf.old, printed] : [printed, leaf.old];
    [earlier, later, earlier, later].forEach((map, i) => { print4[i].map = map; });
    loose.words(true, true);
    loose.group.visible = true;
  });
  /** Go on turning, or lifting. */
  const stirLeaf = (dt: number): boolean => {
    if (!opened || fold) return false;
    if (leaf) {
      leaf.t = Math.min(1, leaf.t + (dt * 1000) / leaf.ms);
      const s = (1 - Math.cos(Math.PI * Math.pow(leaf.t, 0.92))) / 2;
      stack(THREE.MathUtils.lerp(leaf.from, leaf.to, s));
      bendLeaf(leaf.by > 0 ? s : 1 - s, leaf.lift * Math.max(0, 1 - s * 4));
      shadows = true;
      if (leaf.t === 1) land();
      return true;
    }
    const to = near && (near === raised || !lift) ? 1 : 0;
    if (!to && !lift) return false;
    if (to) raised = near;
    lift += (to - lift) * (1 - Math.exp(-dt * 12));
    if (Math.abs(to - lift) < 0.01 || quick) lift = to;
    loose.group.visible = lift > 0;
    loose.words(raised > 0, raised < 0);
    bendLeaf(raised > 0 ? 0 : 1, lift);
    shadows = true;
    return lift !== to || near !== (lift ? raised : 0);
  };

  /* ---------- Where things go ---------- */

  const piles: Pick[][] = [[], [], []]; // left, right, and the notebook by itself
  const shorter = () => (piles[1].length <= piles[0].length ? piles[1] : piles[0]);
  const pileFor = (k: Pick, else_: Pick[] = shorter()) => (k.volume.id === notebook.id ? piles[2] : else_);
  let narrow = false;
  const pilePose = (k: Pick): Pose => (table ? within(onTable(k), table.at) : onTable(k));
  const onTable = (k: Pick): Pose => {
    const n = piles.findIndex((pile) => pile.includes(k));
    const pile = piles[n];
    let y = DESK_Y - 0.003;
    for (const below of pile) { if (below === k) break; y += below.size.x + 0.0005; }
    // Beside the open book, or behind it where the view is narrow.
    if (n === 2 && !narrow && !table) {
      // The notebook lies behind the open book, its label the right way up for the reader.
      const turn = new THREE.Quaternion().setFromAxisAngle(UP, -0.09);
      return { p: V(-k.size.z / 2, y + k.size.x / 2, k.size.y / 2).applyQuaternion(turn).add(V(0.33, 0, -0.375)), q: turn.multiply(CLOSED) };
    }
    const [x, z] = (table ? table.piles : narrow ? [[-0.17, -0.2], [0.17, -0.2], [0.02, -0.41]] : [[-0.545, 0.1], [0.545, 0.1]])[n];
    const turn = (((k.index * 37) % 7) - 3) * 0.022;
    const q = new THREE.Quaternion().setFromAxisAngle(UP, turn).multiply(PILED);
    return { p: V(x, y + k.size.x / 2, z).add(V(k.size.y / 2, 0, 0).applyAxisAngle(UP, turn)), q };
  };
  const readingPose = (k: Pick): Pose => ({ p: V(0, DESK_Y + k.size.x / 2, k.size.y / 2), q: CLOSED.clone() });
  const handPose = (k: Pick): Pose => {
    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const away = Math.max(k.size.y / (2 * tan * 0.62), k.size.z / (2 * tan * camera.aspect * 0.62));
    const turn = new THREE.Quaternion().setFromAxisAngle(UP, 0.4).multiply(HELD);
    const middle = V(0, k.size.y / 2, -k.size.z / 2).applyQuaternion(turn);
    const p = V(0, away * tan * 0.17, -away).sub(middle).applyQuaternion(camera.quaternion).add(camera.position);
    return within({ p, q: camera.quaternion.clone().multiply(turn) }, inwards);
  };
  const outward = (k: Pick) => V(0, 0, 1).applyQuaternion(k.home.q);

  /* ---------- Movement ---------- */

  const moves: Move[] = [];
  let turning: { to: number; from: number; t: number; ms: number; done: () => void } | null = null;
  let quick = false;
  const move = (pick: Pick, to: () => Pose, ms: number, lift = 0, slide?: THREE.Vector3, back = false) => new Promise<void>((done) => {
    for (let i = moves.length - 1; i >= 0; i--) if (moves[i].pick === pick) moves.splice(i, 1)[0].done();
    moves.push({ pick, from: { p: pick.p.clone(), q: pick.q.clone() }, to, slide, back, lift, ms: quick ? 1 : ms, t: 0, done });
    pick.where = 'moving';
  });
  const turnTo = (to: number, ms: number) => new Promise<void>((done) => { turning = { to, from: fold, t: 0, ms: quick ? 1 : ms, done }; });

  const freeCell = () => { for (let c = 0; ; c++) if (!list.some((k) => k.cell === c)) return c % (COVER.cols * COVER.rows); };
  const giveCover = (k: Pick) => {
    if (k.cell >= 0) return;
    k.cell = freeCell();
    ink.save();
    ink.translate((k.cell % COVER.cols) * COVER.w, Math.floor(k.cell / COVER.cols) * COVER.h);
    ink.beginPath();
    ink.rect(0, 0, COVER.w, COVER.h);
    ink.clip();
    drawCover(ink, k.volume, k.volume.id === notebook.id);
    ink.restore();
    sheet.needsUpdate = true;
    dress(books, k.index, k);
  };

  let shadows = false; // something on the desk has moved
  const unseen = (k: Pick) => k.where === 'shelf' && (k.deep || k.away);
  const write = (k: Pick) => {
    const m = new THREE.Matrix4();
    if (k.where !== 'open' && !unseen(k)) {
      const p = k.p.clone();
      if (k.nudge > 0.001) p.add(k.where === 'shelf' ? outward(k).multiplyScalar(0.045 * k.nudge) : V(0, 0.004, 0.022).applyQuaternion(level).multiplyScalar(k.nudge));
      m.compose(p, k.q, V(1, 1, 1));
    } else m.copy(NOWHERE);
    books.setMatrixAt(k.index, m);
    books.instanceMatrix.needsUpdate = true;
    markers.setMatrixAt(k.index, k.where === 'shelf' && marked ? new THREE.Matrix4().compose(k.home.p, k.home.q, V(1, 1, 1)) : NOWHERE);
    markers.instanceMatrix.needsUpdate = true;
  };
  const rest = (k: Pick, where: 'shelf' | 'desk') => {
    const { p, q } = where === 'shelf' ? k.home : pilePose(k);
    k.p.copy(p);
    k.q.copy(q);
    k.where = where;
    if (where === 'shelf') {
      k.cell = -1;
      dress(books, k.index, k);
    }
    write(k);
    shadows = true;
  };

  const tick = (dt: number): boolean => {
    let busy = false;
    for (const m of [...moves]) {
      busy = true;
      m.t = Math.min(1, m.t + (dt * 1000) / m.ms);
      const to = m.to();
      const { pick } = m;
      if (m.slide) {
        // Straight out of the row first, then round to the hand; and the same way home.
        const t = m.back ? 1 - m.t : m.t;
        const [shelf, hand] = m.back ? [to, m.from] : [m.from, to];
        const clear = shelf.p.clone().addScaledVector(m.slide, 0.235 * span(t, 0, 0.45));
        const s = span(t, 0.3, 1);
        pick.p.lerpVectors(clear, hand.p, s);
        pick.q.slerpQuaternions(shelf.q, hand.q, s);
      } else {
        const s = ease(m.t);
        pick.p.lerpVectors(m.from.p, to.p, s);
        pick.p.y += Math.sin(Math.PI * s) * m.lift;
        pick.q.slerpQuaternions(m.from.q, to.q, s);
        shadows = true;
      }
      write(pick);
      if (m.t === 1) { moves.splice(moves.indexOf(m), 1); m.done(); }
    }
    for (const k of list) {
      const want = k.hover && (k.where === 'shelf' || k.where === 'desk') ? 1 : 0;
      if (Math.abs(want - k.nudge) > 0.002) {
        k.nudge += (want - k.nudge) * (quick ? 1 : 1 - Math.exp(-dt * 11));
        if (Math.abs(want - k.nudge) <= 0.002) k.nudge = want;
        if (k.where === 'desk') shadows = true;
        busy = true;
        write(k);
      }
      if (k.where === 'hand') {
        const { p, q } = handPose(k);
        k.p.copy(p);
        k.q.copy(q);
        write(k);
      }
    }
    const up = list.find((k) => k.where === 'hand') ?? moves.find((m) => m.slide && !m.back)?.pick;
    if (up) held.value.y = up.cell;
    const inHand = up ? 1 : 0;
    if (Math.abs(inHand - held.value.x) > 0.003) { held.value.x += (inHand - held.value.x) * (1 - Math.exp(-dt * 4)); busy = true; }
    if (turning) {
      busy = shadows = true;
      const w = turning;
      w.t = Math.min(1, w.t + (dt * 1000) / w.ms);
      fold = THREE.MathUtils.lerp(w.from, w.to, ease(w.t));
      bend();
      if (w.t === 1) { turning = null; w.done(); }
    }
    if (stirLeaf(dt)) busy = true;
    return busy;
  };

  /* ---------- What the reader does ---------- */

  /** `at`: its place on a shelf, or null if there is none for it here. */
  const add = (volume: Volume, at: THREE.Matrix4 | null, size: THREE.Vector3, spineOf?: { title: number; layout: Layout }, deep = false) => {
    const index = list.length;
    const known = spineOf ? null : stock.spine(volume.book);
    const { title, layout } = spineOf ?? { title: known!.titles[0], layout: known!.layout };
    const fine = bindings.map((b, i) => [b, i] as const).filter(([b]) => b.layout === layout && (b.gilt > 0 || b.layout === 'upright'));
    const [b, binding] = fine[(index * 5) % fine.length];
    looks.push({ cloth: new THREE.Color(volume.cloth), title, binding, edge: b.gilt > 1 ? 1 : 0.2 });
    const home = { p: new THREE.Vector3(), q: new THREE.Quaternion() };
    at?.decompose(home.p, home.q, new THREE.Vector3());
    const k: Pick = { volume, index, size, home, p: home.p.clone(), q: home.q.clone(), where: 'shelf', deep, away: !at, nudge: 0, hover: false, cell: -1 };
    list.push(k);
    dress(books, index, k);
    write(k);
    return k;
  };
  /** Set the desk at once: the first book open, the others closed beside it. */
  const lay = (desk: Pick[]) => {
    still();
    for (const k of list) if (k.where === 'desk' || k.where === 'open') rest(k, 'shelf');
    for (const pile of piles) pile.length = 0;
    [...desk.slice(1)].reverse().forEach((k) => {
      pileFor(k).push(k);
      giveCover(k);
      rest(k, 'desk');
    });
    const [k] = desk;
    giveCover(k);
    show(k);
    setType(print(k.volume));
    k.where = 'open';
    fold = 0;
    bend();
    spread.visible = true;
    write(k);
    shadows = true;
  };
  const take = (k: Pick) => {
    giveCover(k);
    k.nudge = 0;
    return move(k, () => handPose(k), 1150, 0, outward(k)).then(() => { k.where = 'hand'; });
  };
  const giveBack = (k: Pick) => move(k, () => k.home, 1000, 0, outward(k), true).then(() => rest(k, 'shelf'));
  const settle = async (k: Pick) => {
    // Swap the closed book for the one that opens, on the very same spot.
    show(k);
    setType(print(k.volume));
    fold = 1;
    bend();
    k.where = 'open';
    write(k);
    spread.visible = true;
    await turnTo(0, 1000);
  };
  const hide = () => {
    spread.visible = false;
    opened = null;
    contact(null);
  };
  const shut = async () => {
    const k = opened!;
    still();
    await turnTo(1, 700);
    const { p, q } = readingPose(k);
    k.p.copy(p);
    k.q.copy(q);
    k.where = 'desk';
    hide();
    write(k);
    return k;
  };
  /** Take away every book from number `from` on, wherever it is. */
  const forget = (from: number) => {
    still();
    for (const k of list.slice(from)) {
      books.setMatrixAt(k.index, NOWHERE);
      markers.setMatrixAt(k.index, NOWHERE);
      for (const pile of piles) if (pile.includes(k)) pile.splice(pile.indexOf(k), 1);
      if (opened === k) hide();
    }
    list.length = looks.length = Math.min(list.length, from);
    books.instanceMatrix.needsUpdate = markers.instanceMatrix.needsUpdate = shadows = true;
  };
  return {
    list, tick, add, forget, lay, take, giveBack, setType,
    get opened() { return opened; },
    get tilt() { return tilt; },
    /** Whether the open book lies flat and still. */
    get flat() { return opened !== null && !turning && !leaf && fold === 0; },
    /** Turn a leaf, on (1) or back (-1), to pages that show these words, in so many milliseconds. */
    turnLeaf,
    /** A hand is at the lower corner of the right-hand page (1), of the left-hand one (-1), or at none. */
    reachFor(by: -1 | 0 | 1) { near = by; },
    set quick(v: boolean) { quick = v; },
    /** Put down the book in the hand, in the free middle of the desk, and open it. */
    async setDown(k: Pick) {
      await move(k, () => readingPose(k), 1000, 0.03);
      await settle(k);
    },
    /** While the lights are down: put the book in the hand back on its shelf. */
    putAway: (k: Pick) => rest(k, 'shelf'),
    /** Turn to another page of the open book. */
    reprint: () => { if (opened) setType(print(opened.volume)); },
    /** While the lights are down: close the open book and put it on a pile; `gone` go back to their shelves. */
    makeRoom(gone: Pick[]) {
      const old = opened;
      still();
      hide();
      for (const k of gone) {
        for (const pile of piles) if (pile.includes(k)) pile.splice(pile.indexOf(k), 1);
        rest(k, 'shelf');
      }
      if (old && !gone.includes(old)) pileFor(old).push(old);
      for (const pile of piles) for (const k of pile) rest(k, 'desk');
    },
    /** Open a closed book from a pile; the open one takes a place on the piles. */
    async swap(k: Pick) {
      const pile = piles.find((x) => x.includes(k))!;
      const buried = pile[pile.length - 1] !== k;
      k.hover = false;
      const old = await shut();
      if (buried) {
        const { p, q } = pilePose(k);
        await move(k, () => ({ p: p.clone().add(V(0, 0, 0.235).applyQuaternion(level)), q }), 420);
      }
      const above = pile.slice(pile.indexOf(k) + 1);
      pile.splice(pile.indexOf(k), 1);
      // The two change places, unless one of them is the notebook.
      pileFor(old, pile === piles[2] ? undefined : pile).push(old);
      await Promise.all([
        ...above.map((a) => move(a, () => pilePose(a), 380).then(() => rest(a, 'desk'))),
        move(k, () => readingPose(k), 900, 0.2),
        move(old, () => pilePose(old), 900, 0.05).then(() => rest(old, 'desk')),
      ]);
      await settle(k);
    },
    arrange(isNarrow: boolean) {
      if (narrow === isNarrow) return;
      narrow = isNarrow;
      for (const pile of piles) for (const k of pile) if (k.where === 'desk') rest(k, 'desk');
    },
    /** True once after anything that throws a shadow on the desk has moved. */
    get stirred() { const s = shadows; shadows = false; return s; },
    /** The book a ray meets first, if it is nearer than `limit`. */
    hit(from: THREE.Ray, touch: boolean, limit = Infinity): { pick: Pick; far: number } | null {
      const ray = from.clone().applyMatrix4(inwards);
      let best: { pick: Pick; far: number } | null = null;
      const box = new THREE.Box3();
      const at = new THREE.Vector3();
      for (const k of list) {
        if (unseen(k)) continue;
        const away = k.p.distanceTo(ray.origin);
        const pad = away * (touch ? 0.02 : 0.006) + 0.002;
        let hit: THREE.Vector3 | null;
        if (k.where === 'open') {
          box.min.set(-k.size.z, 0, -k.size.y / 2);
          box.max.set(k.size.z, 0.03, k.size.y / 2);
          hit = ray.intersectBox(box, at);
        } else {
          const inverse = new THREE.Matrix4().compose(k.p, k.q, V(1, 1, 1)).invert();
          box.min.set(-k.size.x / 2 - pad, k.where === 'shelf' ? -0.07 - pad : 0, -k.size.z);
          box.max.set(k.size.x / 2 + pad, k.size.y + (k.where === 'shelf' ? pad : 0), 0.03);
          hit = ray.clone().applyMatrix4(inverse).intersectBox(box, at);
          if (hit) hit.applyMatrix4(new THREE.Matrix4().compose(k.p, k.q, V(1, 1, 1)));
        }
        const far = hit ? hit.distanceTo(ray.origin) : Infinity;
        if (far < limit && (!best || far < best.far)) best = { pick: k, far };
      }
      return best;
    },
  };
}
