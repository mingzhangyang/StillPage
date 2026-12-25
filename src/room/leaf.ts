import * as THREE from 'three';
import { PAPER_Y } from './furniture';

/* One leaf of the open book, on its way from one side to the other. */

const ACROSS = 30;
const DOWN = 14;
/** Points bunch up near the spine, where the leaf bends most. */
const ALONG = Array.from({ length: ACROSS + 1 }, (_, i) => Math.pow(i / ACROSS, 1.5));
/** How far in from the corner the paper lifts when a hand comes near, in metres. */
const CORNER = 0.05;

/** Width and height of a page, and how thick the book is, compared with an ordinary one. */
export interface Format { width: number; height: number; thick: number }

/** Height of a leaf at rest, from the spine (0) to the fore edge (1): just above the words on the page below. */
const lying = (t: number) => PAPER_Y + 0.0012 - (PAPER_Y + 0.0012 - 0.009) * Math.exp(-t * 40);

/**
 * All points of a leaf, row by row from the head, each from the spine to the fore edge. `way`: 0 lying on
 * the right, 1 on the left; `lift`: how far the lower corner is raised by itself.
 */
export function leafAt(way: number, lift: number, { width, height, thick }: Format, into = new Float32Array((ACROSS + 1) * (DOWN + 1) * 3)): Float32Array {
  // The hand has the fore edge, which goes ahead; let go, it is the last to come down.
  const bow = 0.2 * Math.sin(way * Math.PI * 2);
  const pull = 0.09 * Math.sin(way * Math.PI);
  const side = way < 0.5 ? 1 : -1;
  let n = 0;
  for (let r = 0; r <= DOWN; r++) {
    const s = r / DOWN;
    let x = 0;
    let y = lying(0) * thick;
    for (let i = 0; i <= ACROSS; i++) {
      const t = ALONG[i];
      if (i) {
        // Paper bends, but does not stretch.
        const dx = (t - ALONG[i - 1]) * width;
        const dy = (lying(t) - lying(ALONG[i - 1])) * thick;
        const turned = Math.min(1, Math.max(0, way + bow * (t - 0.4) + pull * (s - 0.5) * t));
        const slope = Math.atan2(dy, dx);
        const angle = slope + (Math.PI - 2 * slope) * turned;
        const far = Math.hypot(dx, dy);
        x += Math.cos(angle) * far;
        y += Math.sin(angle) * far;
      }
      const near = Math.max(0, 1 - ((1 - t) * width + (1 - s) * height) / CORNER) * lift;
      into[n++] = x - side * near * near * CORNER * 0.3;
      into[n++] = y + near * near * CORNER * 0.42;
      into[n++] = (s - 0.5) * height - near * near * CORNER * 0.3;
    }
  }
  return into;
}

/** `paper`: like that of the pages, but for this leaf alone. The words are those of a right-hand page on one side, and of the left-hand page after it on the other. */
export function looseLeaf(paper: THREE.MeshStandardMaterial, right: THREE.Material, left: THREE.Material) {
  const count = (ACROSS + 1) * (DOWN + 1);
  const index: number[] = [];
  for (let r = 0; r < DOWN; r++) for (let i = 0; i < ACROSS; i++) {
    const a = r * (ACROSS + 1) + i, b = a + ACROSS + 1;
    index.push(a, b, a + 1, a + 1, b, b + 1);
  }
  const each = (make: (t: number, s: number) => number[], size: number) => new THREE.Float32BufferAttribute(
    Array.from({ length: DOWN + 1 }, (_, r) => ALONG.map((t) => make(t, r / DOWN))).flat(2), size);
  const surface = (uv: THREE.BufferAttribute, colour?: THREE.BufferAttribute) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('uv', uv);
    if (colour) g.setAttribute('color', colour);
    g.setIndex(index);
    return g;
  };
  // Fibre and shade of the page it is lifted from.
  const sheet = surface(each((t, s) => [t * 2, s * 3], 2), each((t) => {
    const l = 1 - 0.72 * Math.exp(-t * 15);
    return [l, l * (0.9 + 0.1 * l), l * (0.8 + 0.2 * l)];
  }, 3));
  const faces = [surface(each((t, s) => [0.5 + t / 2, 1 - s], 2)), surface(each((t, s) => [0.5 - t / 2, 1 - s], 2))];
  const group = new THREE.Group();
  const [body, front, back] = [[sheet, paper], [faces[0], right], [faces[1], left]].map(([g, m]) => {
    const mesh = new THREE.Mesh(g as THREE.BufferGeometry, m as THREE.Material);
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    group.add(mesh);
    return mesh;
  });
  body.castShadow = true;
  paper.emissive.set('#8a7248');
  group.visible = false;
  const leaf = {
    group,
    /** Bend it to where it is on its way. */
    bend(way: number, lift: number, format: Format): void {
      const at = sheet.attributes.position as THREE.BufferAttribute;
      leafAt(way, lift, format, at.array as Float32Array);
      // Held up, a single sheet lets some light through.
      paper.emissiveIntensity = 0.4 * Math.sin(Math.PI * way);
      at.needsUpdate = true;
      sheet.computeVertexNormals();
      const { normal } = sheet.attributes;
      faces.forEach((g, side) => {
        // Ink lies on the paper, on either side.
        const off = side ? -0.0003 : 0.0003;
        const on = g.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < count; i++) on.setXYZ(i, at.getX(i) + normal.getX(i) * off, at.getY(i) + normal.getY(i) * off, at.getZ(i) + normal.getZ(i) * off);
        on.needsUpdate = true;
        g.setAttribute('normal', normal);
      });
    },
    /** Without words on a side, that side is blank. */
    words(onRight: boolean, onLeft: boolean): void {
      front.visible = onRight;
      back.visible = onLeft;
    },
  };
  // Its shape has to be there when the shaders are prepared, or they are again for the first leaf that is turned.
  leaf.bend(0, 0, { width: 0.14, height: 0.21, thick: 1 });
  return leaf;
}
