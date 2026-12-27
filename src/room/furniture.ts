import * as THREE from 'three';
import { dice } from './chance';
import { BOARD } from './books';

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

/** Same profile and sampling for the resting paper and the leaf that lifts off it. */
export const ALONG = Array.from({ length: 31 }, (_, i) => Math.pow(i / 30, 1.5));
export const INK_GAP = 0.00032;

/** Keep the type area flat. Bend into the sewing and soften the outer margin only. */
export function pageHeight(t: number, h: number): number {
  const gutter = Math.max(0, 1 - t / 0.12);
  const curl = Math.max(0, (t - 0.89) / 0.11);
  return h - (h - Math.max(BOARD + 0.0016, h * 0.42)) * gutter ** 3 - h * 0.06 * curl ** 2;
}

export function pageShade(t: number): number[] {
  const l = 1 - 0.74 * Math.exp(-t * 17);
  return [l, l * (0.9 + 0.1 * l), l * (0.8 + 0.2 * l)];
}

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

/** A woven marker tucked under the paper, folded over the board and settling on the desk. */
function marker(support: 'desk' | 'mat' | 'ledge') {
  const base = support === 'mat' ? 0 : -0.003;
  const tail = support === 'ledge' ? [
    [0.005, 0.008, 0.005], [0.006, 0.026, 0.008], [0.008, 0.027, 0.023],
    [0.01, 0.026, 0.044], [0.012, 0.016, 0.052],
  ] : [
    [0.0045, 0.0036, 0.004], [0.005, 0.002, 0.006], [0.007, base + 0.0011, 0.011],
    [0.012, base + 0.0006, 0.021], [0.013, base + 0.0013, 0.029], [0.012, base + 0.0005, 0.036],
  ];
  const path = new THREE.CatmullRomCurve3([
    [0.0038, 0.0035, -0.014], [0.004, 0.0038, 0], ...tail,
  ].map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const across = [-1, -0.83, 0, 0.83, 1];
  const along = Array.from({ length: 33 }, (_, i) => i / 32);
  const cloth = strip(along.map((v) => across.map((u): Vec3 => {
    const t = v * (1 - 0.07 * (1 - Math.abs(u)) * v ** 6);
    const p = path.getPointAt(t), d = path.getTangentAt(t);
    const w = u * 0.0033 / Math.hypot(d.x, d.z);
    const ripple = (1 - u * u) * 0.00038 + u * Math.sin(t * 11) * 0.00032;
    return [p.x + d.z * w, p.y + ripple, p.z - d.x * w];
  })), along.map((v) => across.map((u) => [(u + 1) / 2, v])));
  const silk = canvasTexture(64, 256, (c) => {
    c.fillStyle = '#651016';
    c.fillRect(0, 0, 64, 256);
    c.fillStyle = '#9c3929';
    for (const x of [3, 59]) c.fillRect(x, 0, 2, 256);
    c.fillStyle = 'rgba(45,4,6,.22)';
    for (let y = 0; y < 256; y += 3) c.fillRect(0, y, 64, 1);
  });
  return mesh(cloth, std({ map: silk, roughness: 0.76, side: THREE.DoubleSide }));
}

/** The two halves meet in the gutter. Only their top and the ink tilt, the boards stay on the desk. */
export function openBook(support: 'desk' | 'mat' | 'ledge') {
  const roll = dice(83);
  const fibre = canvasTexture(256, 256, (c) => {
    c.fillStyle = '#f7ecd4';
    c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 5000; i++) {
      c.fillStyle = `rgba(${i % 2 ? '120,90,50' : '255,252,240'},${roll() * 0.1})`;
      c.fillRect(roll() * 256, roll() * 256, 1 + roll() * 3, 1);
    }
  });
  const edges = canvasTexture(64, 256, (c) => {
    for (let y = 0; y < 256; y++) {
      const seam = y % 32;
      const l = 74 + roll() * 14 - (seam < 4 ? 34 : seam < 7 ? 12 : 0);
      c.fillStyle = `hsl(38 36% ${l}%)`;
      c.fillRect(0, y, 64, 1);
    }
  });
  const paper = std({ name: 'paper', map: fibre, roughness: 0.95, side: THREE.DoubleSide, vertexColors: true });
  const edge = std({ map: edges, roughness: 1, side: THREE.DoubleSide, emissive: '#8a7248', emissiveIntensity: 0.14 });
  const half = (side: number) => {
    const group = new THREE.Group();
    const ends = [-side, side];
    const top = strip(ends.map((z) => ALONG.map((t) => [side * t, 0, z])),
      ends.map((z) => ALONG.map((t) => [t * 2, (z + 1) * 1.5])));
    top.setAttribute('color', new THREE.Float32BufferAttribute(ends.flatMap(() => ALONG.flatMap(pageShade)), 3));
    const face = mesh(top, paper);
    // Run one continuous strip along the three cut edges. A few gatherings of paper
    // have slightly different trims. The first and last rows meet the board and top.
    const rows = ends.map((z, row) => ALONG.map((t, i) => ({ t, z, vertex: row * ALONG.length + i })));
    const rim = [...rows[0], ...rows[1].reverse()];
    const layers = Array.from({ length: 17 }, (_, i) => ({
      v: i / 16, trim: i === 0 || i === 16 ? 0 : roll.between(-0.00024, 0.00024) + (i % 2 ? 0.00036 : 0),
    }));
    const cut = strip(layers.map(({ v }) => rim.map(({ t, z }) => [side * t, v, z])),
      layers.map(({ v }) => rim.map(({ t, z }) => [(z < 0 ? t : 3 - t) * 4, v])));
    group.add(face, mesh(cut, edge));
    const shape = (width: number, height: number, h: number, angle: number) => {
      const y = h + INK_GAP, c = Math.cos(angle), s = Math.sin(angle);
      const a = top.attributes.position, b = cut.attributes.position;
      face.position.y = y;
      face.rotation.z = angle;
      rim.forEach(({ t, z, vertex }, i) => {
        const x = side * t * width, dy = pageHeight(t, h) - y;
        const end = z * height / 2;
        a.setXYZ(vertex, x, dy, end);
        const high = y + x * s + dy * c;
        layers.forEach(({ v, trim }, row) => {
          const fan = trim + (1 - v) * 0.0011;
          b.setXYZ(row * rim.length + i, x + v * (x * (c - 1) - dy * s) + side * t * fan,
            BOARD + v * (high - BOARD), end + z * fan);
        });
      });
      for (const surface of [top, cut]) {
        surface.attributes.position.needsUpdate = true;
        surface.computeVertexNormals();
        surface.computeBoundingSphere();
      }
    };
    return { group, shape };
  };
  const left = half(-1), right = half(1);
  const ribbon = marker(support);
  right.group.add(ribbon);
  return {
    left: left.group, right: right.group, paper,
    shape(width: number, height: number, h: number, angle: number) {
      left.shape(width, height, h, angle);
      right.shape(width, height, h, angle);
      ribbon.position.z = height / 2;
    },
  };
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
