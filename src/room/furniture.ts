import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PAGE } from './head';
import { PAPER_Y } from './print';

type Vec3 = [number, number, number];

/** A board whose texture keeps its real scale, with the grain along its length. */
export function board(size: Vec3, at: Vec3, tile: number, grainAlongV = false): THREE.BufferGeometry {
  const geometry = new THREE.BoxGeometry(...size);
  const { position, normal, uv } = geometry.attributes;
  const shift = Math.abs(Math.sin(at[0] * 12.9 + at[1] * 78.2 + at[2] * 37.7));
  for (let i = 0; i < position.count; i++) {
    const p = [position.getX(i), position.getY(i), position.getZ(i)];
    const n = [normal.getX(i), normal.getY(i), normal.getZ(i)].map(Math.abs);
    const axes = [0, 1, 2].filter((a) => n[a] < 0.5).sort((a, b) => size[b] - size[a]);
    const along = p[axes[0]] / tile + shift;
    const across = p[axes[1]] / tile + shift * 3;
    if (grainAlongV) uv.setXY(i, across, along);
    else uv.setXY(i, along, across);
  }
  return geometry.translate(...at);
}

function mesh(geometry: THREE.BufferGeometry, material: THREE.Material, shadows = true): THREE.Mesh {
  const m = new THREE.Mesh(geometry, material);
  m.castShadow = m.receiveShadow = shadows;
  return m;
}

const std = (options: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(options);

export const brass = std({ color: '#c39a52', metalness: 1, roughness: 0.28 });

/* ---------- The open book ---------- */

const COVER = 0.004;

/** Height of the page surface at `t`, from the spine (0) to the fore edge (1). */
const pageHeight = (t: number) =>
  0.009 + (PAPER_Y - 0.009) * (1 - Math.exp(-t * 17)) - 0.0035 * Math.pow(t, 6);

function canvasTexture(width: number, height: number, draw: (c: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d')!);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function strip(points: Vec3[][], uvs: [number, number][][]): THREE.BufferGeometry {
  const rows = points.length;
  const cols = points[0].length;
  const index: number[] = [];
  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const a = r * cols + c;
      index.push(a, a + cols, a + 1, a + 1, a + cols, a + cols + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(2), 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs.flat(2), 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

export function openBook(leatherNormal: THREE.Texture): THREE.Group {
  const book = new THREE.Group();

  const fibre = canvasTexture(256, 256, (c) => {
    c.fillStyle = '#f7ecd4';
    c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 5000; i++) {
      c.fillStyle = `rgba(${i % 2 ? '120,90,50' : '255,252,240'},${Math.random() * 0.09})`;
      c.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 3, 1);
    }
  });
  const edges = canvasTexture(64, 256, (c) => {
    for (let y = 0; y < 256; y++) {
      const l = 58 + Math.random() * 24;
      c.fillStyle = `hsl(38 34% ${l}%)`;
      c.fillRect(0, y, 64, 1);
    }
  });
  const paper = std({ map: fibre, roughness: 0.95, side: THREE.DoubleSide, vertexColors: true });
  const edge = std({ map: edges, roughness: 1, side: THREE.DoubleSide });

  const steps = 40;
  const front = PAGE.height / 2;
  for (const side of [-1, 1]) {
    // Points bunch up near the spine, where the page curves most.
    const ts = Array.from({ length: steps + 1 }, (_, i) => Math.pow(i / steps, 1.7));
    const at = (t: number, y: number, z: number): Vec3 => [side * t * PAGE.width, y, z];

    // Mirroring the page would turn its normals into the desk; swap the rows to keep them up.
    const rows = side > 0 ? [-front, front] : [front, -front];
    const top = strip(
      rows.map((z) => ts.map((t) => at(t, pageHeight(t), z))),
      [0, 3].map((v) => ts.map((t): [number, number] => [t * 2, v])),
    );
    // Little light reaches down into the gutter.
    const shade = [0, 1].flatMap(() =>
      ts.flatMap((t) => {
        const l = 1 - 0.72 * Math.exp(-t * 15);
        return [l, l * (0.9 + 0.1 * l), l * (0.8 + 0.2 * l)];
      }),
    );
    top.setAttribute('color', new THREE.Float32BufferAttribute(shade, 3));
    book.add(mesh(top, paper));

    for (const z of [-front, front]) {
      const face = strip(
        [ts.map((t) => at(t, COVER, z)), ts.map((t) => at(t, pageHeight(t), z))],
        [0, 0.22].map((v) => ts.map((t): [number, number] => [t, v])),
      );
      book.add(mesh(face, edge));
    }
    const fore = strip(
      [COVER, pageHeight(1)].map((y) => [at(1, y, -front), at(1, y, front)]),
      [0, 0.22].map((v) => [[0, v], [1, v]]),
    );
    book.add(mesh(fore, edge));
  }

  const leather = std({ color: '#3f150d', normalMap: leatherNormal, roughness: 0.55 });
  const cover = board([PAGE.width * 2 + 0.014, COVER, PAGE.height + 0.012], [0, COVER / 2 + 0.0025, 0], 0.18);
  book.add(mesh(cover, leather));

  const ribbon = mesh(new THREE.BoxGeometry(0.006, 0.0006, 0.06), std({ color: '#5c0f0e', roughness: 0.7 }));
  ribbon.position.set(0.004, 0.008, front + 0.026);
  ribbon.rotation.set(0.12, 0.12, 0);
  book.add(ribbon);
  return book;
}

/* ---------- Banker's lamp ---------- */

export function lamp(): THREE.Group {
  const group = new THREE.Group();
  const turned = (profile: [number, number][]) =>
    mesh(new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), 48), brass);

  group.add(
    turned([
      [0, 0], [0.085, 0], [0.088, 0.006], [0.082, 0.014], [0.05, 0.02], [0.022, 0.032],
      [0.011, 0.05], [0.008, 0.075], [0.013, 0.088], [0.008, 0.1], [0.007, 0.34], [0.012, 0.35], [0, 0.36],
    ]),
  );

  // Light glows through the glass, most strongly low down, near the bulb.
  const glow = canvasTexture(4, 128, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, '#020503');
    g.addColorStop(0.55, '#0c3a20');
    g.addColorStop(1, '#5fae6c');
    c.fillStyle = g;
    c.fillRect(0, 0, 4, 128);
  });
  const glass = new THREE.MeshPhysicalMaterial({
    color: '#0b3a24',
    roughness: 0.15,
    clearcoat: 1,
    emissive: '#ffffff',
    emissiveMap: glow,
    emissiveIntensity: 0.5,
  });
  const lining = std({ color: '#fff3d6', emissive: '#ffdf9e', emissiveIntensity: 1.6, side: THREE.BackSide });
  const dome = new THREE.SphereGeometry(1, 48, 20, 0, Math.PI * 2, 0, Math.PI / 2);
  for (const [material, scale] of [[glass, 1], [lining, 0.97]] as const) {
    const shade = mesh(dome, material, false);
    shade.scale.set(0.13 * scale, 0.075 * scale, 0.075 * scale);
    shade.position.y = 0.315;
    group.add(shade);
  }
  const rim = mesh(new THREE.TorusGeometry(1, 0.02, 8, 64), brass, false);
  rim.rotation.x = Math.PI / 2;
  rim.scale.set(0.13, 0.075, 0.12);
  rim.position.y = 0.315;
  group.add(rim);
  const knob = mesh(new THREE.SphereGeometry(0.009, 16, 12), brass, false);
  knob.position.y = 0.395;
  group.add(knob);
  return group;
}

/* ---------- Bookcases ---------- */

const ROW = 0.345;
const ROWS = 8;
const DEPTH = 0.29;
const CASE_HEIGHT = ROW * ROWS + 0.12;

let seed = 11;
/** Deterministic, so the library looks the same on every visit. */
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

export interface BookSlot {
  matrix: THREE.Matrix4;
  tint: THREE.Color;
  design: number;
}

/** Bookcases standing on y = 0 along x, facing +z. */
export function bookcase(width: number, bays: number, wood: THREE.Material, widths: number[], placeBook: (slot: BookSlot) => void): THREE.Mesh {
  const parts: THREE.BufferGeometry[] = [];
  const bay = width / bays;
  const t = 0.028;

  for (let i = 0; i <= bays; i++) {
    const x = -width / 2 + i * bay;
    parts.push(board([t, CASE_HEIGHT, DEPTH], [x, CASE_HEIGHT / 2, 0], 1.1));
    parts.push(board([0.06, CASE_HEIGHT, 0.014], [x, CASE_HEIGHT / 2, DEPTH / 2 + 0.007], 1.1));
  }
  for (let r = 0; r <= ROWS; r++) {
    parts.push(board([width, t, DEPTH - 0.004], [0, 0.08 + r * ROW, 0], 1.1));
  }
  parts.push(board([width, 0.08, 0.02], [0, 0.04, DEPTH / 2], 1.1));
  parts.push(board([width + 0.08, 0.09, DEPTH + 0.1], [0, CASE_HEIGHT + 0.045, 0.02], 1.1));
  parts.push(board([width + 0.14, 0.03, DEPTH + 0.16], [0, CASE_HEIGHT + 0.1, 0.02], 1.1));
  parts.push(board([width, CASE_HEIGHT, 0.01], [0, CASE_HEIGHT / 2, -DEPTH / 2], 1.1));

  const tints = ['#ffffff', '#c9785a', '#7f9a78', '#7d8fae', '#d8b98a', '#a5524a', '#8c7a6a', '#5f7568', '#e6d3ac', '#9c6b4d'];
  const upright = new THREE.Quaternion();
  const tilt = new THREE.Vector3(0, 0, 1);

  for (let r = 0; r < ROWS; r++) {
    const y = 0.08 + r * ROW + t / 2;
    for (let b = 0; b < bays; b++) {
      let x = -width / 2 + b * bay + 0.034;
      const end = x + bay - 0.068;
      while (x < end) {
        // Books come in runs that share a binding and a height.
        const tint = new THREE.Color(tints[Math.floor(random() * tints.length)]);
        tint.multiplyScalar(0.55 + random() * 0.45);
        const tall = 0.8 + random() * 0.42;
        const thick = 0.85 + random() * 0.6;
        const run = 2 + Math.floor(random() * 9);
        for (let i = 0; i < run; i++) {
          const design = Math.floor(random() * widths.length);
          const w = widths[design] * thick;
          if (x + w > end) {
            x = end;
            break;
          }
          const leaning = i === run - 1 && random() < 0.25;
          const angle = leaning ? 0.1 + random() * 0.08 : 0;
          const reach = angle ? Math.sin(angle) * 0.237 * tall : 0;
          if (x + w + reach > end) {
            x = end;
            break;
          }
          upright.setFromAxisAngle(tilt, angle);
          placeBook({
            matrix: new THREE.Matrix4().compose(
              new THREE.Vector3(x + w / 2 + reach, y, 0.085 - random() * 0.012),
              upright,
              new THREE.Vector3(thick, tall, 1),
            ),
            tint: tint.clone().multiplyScalar(0.92 + random() * 0.16),
            design,
          });
          x += w + reach * 1.05 + 0.0006;
        }
        if (random() < 0.12) x += 0.05 + random() * 0.09;
      }
    }
  }
  return mesh(mergeGeometries(parts), wood);
}
