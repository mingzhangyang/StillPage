import * as THREE from 'three';

type Vec3 = [number, number, number];

/** One page of an open book of ordinary size; other sizes are stretched from it. */
export const PAGE = { width: 0.21, height: 0.3 };
/** Height of the flat part of the page above the foot of the book. */
export const PAPER_Y = 0.0245;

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

/** The pages of an open book, left and right, and its ribbon. */
export function openBook(): { left: THREE.Group; right: THREE.Group; ribbon: THREE.Mesh } {
  const halves = [new THREE.Group(), new THREE.Group()];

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
  const paper = std({ name: 'paper', map: fibre, roughness: 0.95, side: THREE.DoubleSide, vertexColors: true });
  // The cut edges of the pages, seen against the light, are still paper.
  const edge = std({ map: edges, roughness: 1, side: THREE.DoubleSide, emissive: '#8a7248', emissiveIntensity: 0.22 });

  const steps = 40;
  const front = PAGE.height / 2;
  for (const side of [-1, 1]) {
    const half = halves[side < 0 ? 0 : 1];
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
    half.add(mesh(top, paper));

    for (const z of [-front, front]) {
      const face = strip(
        [ts.map((t) => at(t, COVER, z)), ts.map((t) => at(t, pageHeight(t), z))],
        [0, 0.22].map((v) => ts.map((t): [number, number] => [t, v])),
      );
      half.add(mesh(face, edge));
    }
    const fore = strip(
      [COVER, pageHeight(1)].map((y) => [at(1, y, -front), at(1, y, front)]),
      [0, 0.22].map((v) => [[0, v], [1, v]]),
    );
    half.add(mesh(fore, edge));
  }

  const ribbon = mesh(new THREE.BoxGeometry(0.006, 0.0006, 0.06), std({ color: '#5c0f0e', roughness: 0.7 }));
  ribbon.position.set(0.004, 0.008, front + 0.026);
  ribbon.rotation.set(0.12, 0.12, 0);
  return { left: halves[0], right: halves[1], ribbon };
}

/* ---------- Banker's lamp ---------- */

/** The lamp, what of it a hand can reach, and how brightly it glows. */
export function lamp(): { group: THREE.Group; reach: THREE.Box3[]; glow: (on: number) => void } {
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
  });
  const lining = std({ color: '#fff3d6', emissive: '#ffdf9e', side: THREE.BackSide });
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
  const box = (w: number, y0: number, y1: number, d: number) => new THREE.Box3(new THREE.Vector3(-w, y0, -d), new THREE.Vector3(w, y1, d));
  return {
    group,
    reach: [box(0.09, 0, 0.03, 0.09), box(0.025, 0, 0.32, 0.025), box(0.135, 0.31, 0.41, 0.08)],
    glow(on) {
      glass.emissiveIntensity = 0.5 * on;
      lining.emissiveIntensity = 1.6 * on;
    },
  };
}

/* ---------- Bookcases ---------- */

/** Eight rows of shelves. The light in light.ts and scripts/light/bake.cpp knows these numbers too. */
export const CASE = { row: 0.345, rows: 8, bay: 0.9, depth: 0.29, foot: 0.094, height: 2.88 };

/** The boards of a bookcase standing on y = 0 along x, facing +z. */
export function bookcase(bays: number): THREE.BufferGeometry[] {
  const { row, rows, bay, depth, height } = CASE;
  const parts: THREE.BufferGeometry[] = [];
  const width = bays * bay;
  const t = 0.028;
  for (let i = 0; i <= bays; i++) {
    const x = -width / 2 + i * bay;
    parts.push(board([t, height, depth], [x, height / 2, 0], 1.1));
    parts.push(board([0.06, height, 0.014], [x, height / 2, depth / 2 + 0.007], 1.1));
  }
  for (let r = 0; r <= rows; r++) parts.push(board([width, t, depth - 0.004], [0, 0.08 + r * row, 0], 1.1));
  parts.push(board([width, 0.08, 0.02], [0, 0.04, depth / 2], 1.1));
  parts.push(board([width + 0.08, 0.09, depth + 0.1], [0, height + 0.045, 0.02], 1.1));
  parts.push(board([width + 0.14, 0.03, depth + 0.16], [0, height + 0.1, 0.02], 1.1));
  parts.push(board([width, height, 0.01], [0, height / 2, -depth / 2], 1.1));
  return parts;
}
