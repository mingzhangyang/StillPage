import * as THREE from 'three';
import { chinese, sets, western } from './titles';

/*
 * A spine is put together in the shader from three things that vary on their own:
 * the cloth or leather colour, one of the bindings, and one of the titles. A few
 * megabytes of masks then give every book in the hall its own look.
 */
const CELL_W = 96;
const CELL_H = 768;
const COLS = 40;

/** A book that can be taken down and opened. */
export interface Volume {
  id: string;
  lang: 'zh-CN' | 'en';
  book: string;
  author: string;
  /** Colour of the binding. */
  cloth: string;
  /** Set for the reader's own books: as thick as there are marks in them. */
  marks?: { length: number };
}

/** Thickness, height and depth of a book of the library, given its number. */
export function sizeOf(n: number, lang: Volume['lang']): THREE.Vector3 {
  const vary = (k: number) => ((n * k) % 11) / 10;
  const tall = 0.268 + vary(3) * 0.03;
  return new THREE.Vector3((lang === 'en' ? 0.034 : 0.029) + vary(7) * 0.011, tall, tall * 0.7);
}
/** The reader's notebook: thin, and a little smaller than a book. */
export const notebookSize = () => new THREE.Vector3(0.017, 0.262, 0.262 * 0.7);
/** Room on one row of the reader's own books, and the space left between two of them. */
export const OWN = { rows: 2, wide: 0.826, gap: 0.0012 };
/** The same for the reader's own books, never so thick that one is left without a place. */
export function sizesOf(books: Volume[]): THREE.Vector3[] {
  const thick = books.map((b) => 0.022 + Math.min(0.02, (b.marks?.length ?? 0) * 0.0004));
  const fitted = Math.min(1, (OWN.rows * (OWN.wide - 0.051)) / thick.reduce((sum, t) => sum + t + OWN.gap, 0));
  return books.map((b, i) => {
    const tall = 0.252 + ([...b.id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % 10) * 0.0036;
    return new THREE.Vector3(thick[i] * fitted, tall, tall * 0.7);
  });
}

export type Layout = 'label' | 'along' | 'upright';

interface Title { layout: Layout; draw: (c: CanvasRenderingContext2D) => void; cjk: boolean }
export interface Series { titles: number[]; layout: Layout; cjk: boolean }

export const LATIN = 'Georgia, "Times New Roman", "Liberation Serif", serif';
export const HAN = '"Songti SC", "Noto Serif SC", "Source Han Serif SC", "Noto Serif CJK SC", STSong, SimSun, serif';
const roman = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
const han = [...'一二三四五六七八九十', '十一', '十二'];

/** Cell space: 96 wide, 768 tall, y down. Each layout leaves a fixed place for the words. */
const LABEL = { top: 128, bottom: 268 };
const SLIP = { top: 64, bottom: 452 };

export function fit(c: CanvasRenderingContext2D, text: string, font: (px: number) => string, px: number, width: number): number {
  c.font = font(px);
  const w = c.measureText(text).width;
  const size = w > width ? (px * width) / w : px;
  c.font = font(size);
  return size;
}

/** Break a title into lines for a label, short words riding with their neighbour. */
function lines(title: string): string[] {
  const out: string[] = [];
  for (const word of title.toUpperCase().split(' ')) {
    const last = out[out.length - 1];
    if (last && (last.length + word.length < 9 || last.length <= 2)) out[out.length - 1] = `${last} ${word}`;
    else out.push(word);
  }
  return out;
}

function label(author: string, title: string, volume?: number): Title {
  return {
    layout: 'label',
    cjk: false,
    draw: (c) => {
      const rows = lines(title);
      const step = Math.min(30, (LABEL.bottom - LABEL.top - 22) / rows.length);
      const middle = (LABEL.top + LABEL.bottom) / 2;
      rows.forEach((row, i) => {
        fit(c, row, (px) => `700 ${px}px ${LATIN}`, Math.min(27, step * 0.92), 78);
        c.fillText(row, 48, middle + (i - (rows.length - 1) / 2) * step);
      });
      const name = author.split(' ').pop()!.toUpperCase();
      fit(c, name, (px) => `${px}px ${LATIN}`, 20, 74);
      c.fillText(name, 48, 470);
      if (volume) {
        c.font = `700 24px ${LATIN}`;
        c.fillText(roman[volume - 1], 48, 342);
      }
    },
  };
}

function along(author: string, title: string): Title {
  return {
    layout: 'along',
    cjk: false,
    draw: (c) => {
      c.save();
      c.translate(50, 384);
      c.rotate(Math.PI / 2);
      const big = fit(c, title, (px) => `700 ${px}px ${LATIN}`, 44, 340);
      const wide = c.measureText(title).width;
      c.fillText(title, -250 + wide / 2, 0);
      fit(c, author, (px) => `italic ${px}px ${LATIN}`, Math.min(28, big), 470 - wide);
      const small = c.measureText(author).width;
      c.fillText(author, 250 - small / 2, 0);
      c.restore();
    },
  };
}

function upright(author: string, title: string, volume?: number): Title {
  return {
    layout: 'upright',
    cjk: true,
    draw: (c) => {
      const text = volume ? `${title}${title.length < 4 ? '　' : ''}${han[volume - 1]}` : title;
      const room = SLIP.bottom - SLIP.top - 48;
      const step = Math.min(66, room / text.length);
      const size = Math.min(56, step * 0.92);
      c.font = `700 ${size}px ${HAN}`;
      const middle = (SLIP.top + SLIP.bottom) / 2;
      [...text].forEach((ch, i, all) => c.fillText(ch, 48, middle + (i - (all.length - 1) / 2) * step));
      c.font = `30px ${HAN}`;
      [...author].forEach((ch, i, all) => c.fillText(ch, 48, 580 + (i - (all.length - 1) / 2) * 34));
    },
  };
}

/* ---------- Bindings: r relief, g gilt, b label, a dirt ---------- */

export interface Binding { layout: Layout; label: 'leather' | 'paper' | 'none'; bands: boolean; gilt: number }
const BIND_W = 64;
const BIND_H = 512;
export const bindings: Binding[] = [
  { layout: 'label', label: 'leather', bands: true, gilt: 2 },
  { layout: 'label', label: 'leather', bands: true, gilt: 1 },
  { layout: 'label', label: 'none', bands: true, gilt: 1 },
  { layout: 'label', label: 'leather', bands: false, gilt: 2 },
  { layout: 'label', label: 'paper', bands: false, gilt: 0 },
  { layout: 'along', label: 'none', bands: false, gilt: 2 },
  { layout: 'along', label: 'none', bands: false, gilt: 1 },
  { layout: 'along', label: 'none', bands: true, gilt: 0 },
  { layout: 'along', label: 'none', bands: false, gilt: 0 },
  { layout: 'upright', label: 'paper', bands: false, gilt: 0 },
  { layout: 'upright', label: 'none', bands: false, gilt: 1 },
  { layout: 'upright', label: 'paper', bands: false, gilt: 1 },
];

let seed = 977;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const pick = <T>(from: T[]): T => from[Math.floor(random() * from.length)];

function sheet(width: number, height: number): CanvasRenderingContext2D {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas.getContext('2d', { willReadFrequently: true })!;
}

function bindingAtlas(anisotropy: number): THREE.DataTexture {
  const width = BIND_W * bindings.length;
  // One plain drawing per channel, since a canvas blends its channels together.
  const layers = [0, 1, 2, 3].map(() => {
    const c = sheet(width, BIND_H);
    c.fillStyle = '#000';
    c.fillRect(0, 0, width, BIND_H);
    return c;
  });
  const [relief, gilt, panel, dirt] = layers;
  const k = BIND_H / CELL_H;
  bindings.forEach((b, i) => {
    for (const c of layers) {
      c.save();
      c.beginPath();
      c.rect(i * BIND_W, 0, BIND_W, BIND_H);
      c.clip();
      c.translate(i * BIND_W, 0);
    }
    relief.fillStyle = '#808080';
    relief.fillRect(0, 0, BIND_W, BIND_H);
    const rule = (y: number, h = 2) => {
      gilt.fillStyle = '#fff';
      gilt.fillRect(0, y, BIND_W, h);
    };
    if (b.bands) {
      // Cords the pages are sewn to, standing out under the leather.
      for (const y of [74, 190, 252, 338, 430]) {
        const g = relief.createLinearGradient(0, y - 7, 0, y + 7);
        g.addColorStop(0, '#808080');
        g.addColorStop(0.3, '#e8e8e8');
        g.addColorStop(0.7, '#e8e8e8');
        g.addColorStop(1, '#808080');
        relief.fillStyle = g;
        relief.fillRect(0, y - 7, BIND_W, 14);
        if (b.gilt) { rule(y - 11, 1.5); rule(y + 9.5, 1.5); }
      }
    }
    if (b.gilt) {
      rule(12); rule(18, 1); rule(BIND_H - 14); rule(BIND_H - 19, 1);
      if (!b.bands && b.layout !== 'upright') { rule(56, 1.5); rule(BIND_H - 58, 1.5); }
    } else if (!b.bands) {
      relief.fillStyle = '#4a4a4a';
      for (const y of [22, 28, BIND_H - 30, BIND_H - 24]) relief.fillRect(0, y, BIND_W, 2);
    }
    if (b.gilt > 1) {
      gilt.fillStyle = gilt.strokeStyle = '#e0e0e0';
      const flower = (y: number, r: number) => {
        for (let p = 0; p < 8; p++) {
          const a = (p * Math.PI) / 4;
          gilt.beginPath();
          gilt.ellipse(32 + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * (p % 2 ? 0.26 : 0.4), r * 0.15, a, 0, 7);
          gilt.fill();
        }
        gilt.beginPath();
        gilt.arc(32, y, r * 0.17, 0, 7);
        gilt.fill();
      };
      if (b.bands) for (const y of [43, 384, 466]) flower(y, 15);
      else if (b.layout === 'label') for (const y of [36, 398, 474]) flower(y, 13);
      else for (const y of [36, 476]) flower(y, 12);
    }
    if (b.label !== 'none') {
      const zone = b.layout === 'upright' ? SLIP : LABEL;
      const top = zone.top * k, tall = (zone.bottom - zone.top) * k;
      const inset = b.layout === 'upright' ? 7 : 0;
      panel.fillStyle = '#fff';
      panel.fillRect(inset, top, BIND_W - inset * 2, tall);
      relief.fillStyle = '#969696';
      relief.fillRect(inset, top, BIND_W - inset * 2, tall);
      if (b.label === 'leather') { rule(top + 3, 1.5); rule(top + tall - 4.5, 1.5); }
      else if (b.layout === 'upright') {
        // The ruled frame printed on a title slip; dark ink, so it lives with the dirt.
        dirt.strokeStyle = '#fff';
        dirt.lineWidth = 1.2;
        dirt.strokeRect(inset + 3.5, top + 3.5, BIND_W - inset * 2 - 7, tall - 7);
      }
    }
    // Handling darkens the head and tail.
    for (const [y, dy] of [[0, 26], [BIND_H, -20]]) {
      const g = dirt.createLinearGradient(0, y, 0, y + dy);
      g.addColorStop(0, 'rgba(255,255,255,.55)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      dirt.fillStyle = g;
      dirt.fillRect(0, Math.min(y, y + dy), BIND_W, Math.abs(dy));
    }
    for (const c of layers) c.restore();
  });
  const data = new Uint8Array(width * BIND_H * 4);
  layers.forEach((c, channel) => {
    const from = c.getImageData(0, 0, width, BIND_H).data;
    for (let i = 0; i < width * BIND_H; i++) data[i * 4 + channel] = from[i * 4];
  });
  return finish(new THREE.DataTexture(data, width, BIND_H, THREE.RGBAFormat), anisotropy);
}

function finish(t: THREE.DataTexture, anisotropy: number): THREE.DataTexture {
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.anisotropy = anisotropy;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
}

/** All the spines in the library. `wanted`: books that must have one, whether or not they are among the titles. */
export function library(anisotropy: number, half: boolean, wanted: Volume[]) {
  const titles: Title[] = [];
  const known = new Map<string, Series>();
  const series: Series[] = [];
  const one = (t: Title) => {
    titles.push(t);
    series.push({ titles: [titles.length - 1], layout: t.layout, cjk: t.cjk });
  };
  western.forEach(([author, title], i) => {
    // Long titles read better along the spine.
    one(title.length > 19 || i % 3 === 0 ? along(author, title) : label(author, title));
    known.set(title, series[series.length - 1]);
  });
  chinese.forEach(([author, title]) => {
    one(upright(author, title));
    known.set(title, series[series.length - 1]);
  });
  for (const { book, author } of wanted) {
    if (known.has(book)) continue;
    one(/[一-鿿]/.test(book) ? upright(author, book) : along(author, book));
    known.set(book, series[series.length - 1]);
  }
  for (const [author, title, volumes] of sets) {
    const cjk = /[一-鿿]/.test(title);
    const first = titles.length;
    for (let v = 1; v <= volumes; v++) titles.push(cjk ? upright(author, title, v) : label(author, title, v));
    series.push({ titles: Array.from({ length: volumes }, (_, i) => first + i), layout: cjk ? 'upright' : 'label', cjk });
  }

  // The last row stays empty for books the reader brings along.
  const rows = Math.ceil(titles.length / COLS) + 1;
  const s = half ? 0.5 : 1;
  const w = COLS * CELL_W * s, h = CELL_H * s;
  const data = new Uint8Array(w * h * rows);
  const c = sheet(w, h);
  const letter = (r: number, of: (Title | undefined)[]) => {
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = '#000';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#fff';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    for (let i = 0; i < COLS; i++) {
      const title = of[i];
      if (!title) break;
      c.setTransform(s, 0, 0, s, i * CELL_W * s, 0);
      title.draw(c);
    }
    const from = c.getImageData(0, 0, w, h).data;
    for (let i = 0; i < w * h; i++) data[r * w * h + i] = from[i * 4];
  };
  for (let r = 0; r < rows - 1; r++) letter(r, titles.slice(r * COLS, (r + 1) * COLS));
  const text = finish(new THREE.DataTexture(data, w, h * rows, THREE.RedFormat), anisotropy);
  /** Letter the spines of the reader's own books; answers with the title id and layout of each. */
  const mine = (books: Volume[]) => {
    const drawn = books.slice(0, COLS).map(({ book, author }) => {
      // A subtitle does not fit on a spine.
      const short = book.split(/[：:（(—]/)[0].trim() || book;
      return /[一-鿿]/.test(short) ? upright(author.replace(/^[[（(【].*?[\]）)】]\s*/, '').slice(0, 9), short) : along(author, short);
    });
    letter(rows - 1, drawn);
    text.needsUpdate = true;
    return drawn.map((t, i) => ({ title: (rows - 1) * COLS + i, layout: t.layout }));
  };
  // Books that can be taken down stand once, in their own place.
  const special = new Set(wanted.map((w) => known.get(w.book)!));
  return { series: series.filter((x) => !special.has(x)), mine, spine: (book: string) => known.get(book)!, text, grid: new THREE.Vector2(COLS, rows), bindings: bindingAtlas(anisotropy) };
}

/* ---------- Which book stands where ---------- */

export interface Book {
  matrix: THREE.Matrix4; // foot of the spine, spine towards +z
  size: THREE.Vector3;
  cloth: THREE.Color;
  title: number;
  binding: number;
  edge: number; // colour of the page edges: 0 plain … 1 gilt
}

const LEATHER = ['#4a1c13', '#38130f', '#57301a', '#6a4424', '#2a1d16', '#1d2620', '#243020', '#43271a', '#7a5832', '#5a251a', '#30241b', '#4f2e1c'];
const CLOTH = ['#26352f', '#222c3a', '#4a2026', '#57492f', '#343c42', '#5c3423', '#383f2d', '#73633f', '#3d302f', '#282624', '#3c4a45', '#83745a', '#5b2620', '#6b5a44'];
const SILK = ['#1f2c40', '#25313f', '#2b3a33', '#55301f', '#6f6144', '#3b1e1d', '#1b2532'];

export function fillShelf(series: Series[], from: number, to: number, y: number, ceiling: number, foot: number, put: (b: Book) => void, recent: number[]): void {
  let x = from;
  const upright = new THREE.Quaternion();
  const tilt = new THREE.Vector3(0, 0, 1);
  const place = (size: THREE.Vector3, angle: number, look: Omit<Book, 'matrix' | 'size'>, at: number) => {
    upright.setFromAxisAngle(tilt, angle);
    put({ matrix: new THREE.Matrix4().compose(new THREE.Vector3(at, y, foot - 0.004 - random() * 0.013), upright, new THREE.Vector3(1, 1, 1)), size, ...look });
  };
  while (x < to - 0.02) {
    if (random() < 0.018 && to - x > 0.3) { x += 0.05 + random() * 0.1; continue; }
    if (random() < 0.028 && to - x > 0.24) {
      // A few lying flat.
      const n = 2 + Math.floor(random() * 3);
      const long = 0.2 + random() * 0.04;
      let up = y;
      for (let i = 0; i < n; i++) {
        const s = pickSeries(series, recent, 1);
        const size = new THREE.Vector3(0.024 + random() * 0.02, long - i * 0.008, 0.15);
        const m = new THREE.Matrix4().makeRotationZ(Math.PI / 2).setPosition(x + long + random() * 0.008, up + size.x / 2, foot - 0.006 - random() * 0.012);
        put({ matrix: m, size, ...dress(s, 0) });
        up += size.x;
      }
      x += long + 0.016;
      continue;
    }
    // Now and then a work in many volumes, where there is room for all of it.
    const s = pickSeries(series, recent, to - x > 0.5 && random() < 0.07 ? 99 : 1);
    // Volumes of one work are bound alike.
    const look = dress(s, 0);
    const tall = Math.min(ceiling - y - 0.012, 0.19 + random() * random() * 0.105);
    const thick = s.cjk ? 0.017 + random() * 0.012 : 0.02 + random() * random() * 0.034;
    const deep = 0.13 + tall * 0.12;
    const count = s.titles.length;
    for (let v = 0; v < count; v++) {
      const size = new THREE.Vector3(thick * (count > 1 ? 0.92 + random() * 0.16 : 1), tall, deep);
      if (x + size.x > to) size.x = to - x;
      if (size.x < 0.013) { x = to; break; }
      const leaning = v === count - 1 && random() < 0.07;
      const angle = leaning && to - x > 0.12 ? 0.1 + random() * 0.09 : 0;
      const reach = Math.sin(angle) * tall;
      if (x + size.x + reach > to) { x = to; break; }
      place(size, angle, { ...look, cloth: look.cloth.clone().multiplyScalar(0.93 + random() * 0.14), title: s.titles[v] }, x + size.x / 2 + reach);
      x += size.x + reach * 1.04 + 0.0007;
    }
  }
}

function pickSeries(series: Series[], recent: number[], volumes = 99): Series {
  // Not the same book twice within reach.
  for (let tries = 0; ; tries++) {
    const i = Math.floor(random() * series.length);
    if (volumes > 1 ? series[i].titles.length < 2 : series[i].titles.length > 1) continue;
    if (recent.includes(i) && tries < 80) continue;
    recent.push(i);
    if (recent.length > 75) recent.shift();
    return series[i];
  }
}

function dress(s: Series, v: number): Omit<Book, 'matrix' | 'size'> {
  // Paper labels are the exception, not the rule.
  const options = bindings.map((b, i) => [b, i] as const).filter(([b]) => b.layout === s.layout && (b.label !== 'paper' || random() < 0.45));
  if (!options.length) return dress(s, v);
  const [b, binding] = pick(options);
  const palette = s.cjk ? SILK : b.bands || b.gilt > 1 ? LEATHER : CLOTH;
  const cloth = new THREE.Color(pick(palette));
  const hsl = cloth.getHSL({ h: 0, s: 0, l: 0 });
  cloth.setHSL(hsl.h + (random() - 0.5) * 0.02, hsl.s * (0.75 + random() * 0.3), hsl.l * (0.75 + random() * 0.45));
  return { cloth, title: s.titles[v], binding, edge: b.gilt > 1 && random() < 0.4 ? 1 : random() * 0.4 };
}

/* ---------- Shape ---------- */

/**
 * One book of unit size. `position` is multiplied by the size of each book and `rim`
 * is then added in metres, so boards stay equally thick on thin and thick volumes.
 * `part`: 0 spine, 1 boards, 2 pages.
 */
export type Piece = 'spine' | 'front' | 'back' | 'pages';
export const BOARD = 0.0028;
export function bookShape(detailed: boolean, whole = false, only?: Piece): THREE.BufferGeometry {
  const p: number[] = [], rim: number[] = [], n: number[] = [], part: number[] = [], index: number[] = [];
  const quad = (corners: [number[], number[], number[]][], kind: number, piece: Piece = kind === 2 ? 'pages' : 'spine') => {
    if (only && only !== piece) return;
    const base = p.length / 3;
    for (const [unit, extra, normal] of corners) {
      p.push(...unit);
      rim.push(...extra);
      n.push(...normal);
      part.push(kind);
    }
    // Face the way the normal points, judged on a book of ordinary size.
    const [a, b, d] = corners.map(([unit, extra]) => new THREE.Vector3(unit[0] * 0.04 + extra[0], unit[1] * 0.28 + extra[1], unit[2] * 0.19 + extra[2]));
    const way = b.sub(a).cross(d.sub(a));
    if (way.dot(new THREE.Vector3(...corners[0][2]).add(new THREE.Vector3(...corners[2][2]))) >= 0) index.push(base, base + 1, base + 2, base, base + 2, base + 3);
    else index.push(base, base + 2, base + 1, base, base + 3, base + 2);
  };
  const steps = detailed ? 10 : 2;
  const profile = Array.from({ length: steps + 1 }, (_, i) => {
    const a = (i / steps - 0.5) * 2; // -1 … 1 across the spine
    const angle = a * 1.05;
    return { x: a / 2, back: -0.0045 * (1 - Math.cos(angle * 1.25)) * 1.5, nx: Math.sin(angle), nz: Math.cos(angle) };
  });
  for (let i = 0; i < steps; i++) {
    const a = profile[i], b = profile[i + 1];
    quad([
      [[a.x, 0, 0], [0, 0, a.back], [a.nx, 0, a.nz]],
      [[b.x, 0, 0], [0, 0, b.back], [b.nx, 0, b.nz]],
      [[b.x, 1, 0], [0, 0, b.back], [b.nx, 0, b.nz]],
      [[a.x, 1, 0], [0, 0, a.back], [a.nx, 0, a.nz]],
    ], 0);
  }
  const lip = -0.0045 * (1 - Math.cos(1.05 * 1.25)) * 1.5;
  const board = BOARD;
  for (const s of [-1, 1]) {
    const piece = s > 0 ? 'front' : 'back';
    if (whole) {
      // Cloth wraps around both edges. Keep these extra bevels off the thousands of shelf copies.
      const bevel = 0.00065;
      const corner = (i: number, depth: number, normal: number[]): [number[], number[], number[]] => {
        const y = i >= 2 ? 1 : 0, fore = i === 1 || i === 2;
        const inset = depth === 0 || depth === board ? bevel : 0;
        return [[s / 2, y, fore ? -1 : 0], [-s * depth, y ? -inset : inset, fore ? inset : lip], normal];
      };
      for (const depth of [0, board]) quad([0, 1, 2, 3].map(i => corner(i, depth, [depth ? -s : s, 0, 0])), 1, piece);
      const depths = [0, bevel, board - bevel, board];
      // The fourth edge is sewn into the spine.
      const rims = [[-1, 0], [0, -1], [1, 0]];
      rims.forEach(([y, z], i) => {
        const j = i + 1;
        for (let k = 0; k < 3; k++) {
          const normal = new THREE.Vector3(s * (1 - k), y, z).normalize().toArray();
          const a = depths[k], b = depths[k + 1];
          quad([corner(i, a, normal), corner(j, a, normal), corner(j, b, normal), corner(i, b, normal)], 1, piece);
        }
      });
      continue;
    }
    const side = (y: number, z: number, dz: number): [number[], number[], number[]] => [[s / 2, y, z], [0, 0, dz], [s, 0, 0]];
    const flip = <T>(q: T[]) => (s > 0 ? q : [...q].reverse());
    quad(flip([side(0, 0, lip), side(0, -1, 0), side(1, -1, 0), side(1, 0, lip)]), 1, s > 0 ? 'front' : 'back');
    if (!detailed) continue;
    // Top edge and inner face of the board.
    quad(flip([
      [[s / 2, 1, 0], [0, 0, lip], [0, 1, 0]], [[s / 2, 1, -1], [0, 0, 0], [0, 1, 0]],
      [[s / 2, 1, -1], [-s * board, 0, 0], [0, 1, 0]], [[s / 2, 1, 0], [-s * board, 0, lip], [0, 1, 0]],
    ]), 1, piece);
    quad(flip([
      [[s / 2, 1, 0], [-s * board, 0, lip], [-s, 0, 0]], [[s / 2, 1, -1], [-s * board, 0, 0], [-s, 0, 0]],
      [[s / 2, 1, -1], [-s * board, -0.006, 0], [-s, 0, 0]], [[s / 2, 1, 0], [-s * board, -0.006, lip], [-s, 0, 0]],
    ]), 1, piece);
  }
  const sink = detailed ? -0.0035 : -0.001;
  const up = [0, 1, 0];
  quad([
    [[-0.5, 1, 0], [board, sink, lip - 0.001], up], [[0.5, 1, 0], [-board, sink, lip - 0.001], up],
    [[0.5, 1, -1], [-board, sink, 0.003], up], [[-0.5, 1, -1], [board, sink, 0.003], up],
  ], 2);
  if (whole) {
    const down = [0, -1, 0], out = [0, 0, -1];
    // The cloth lining shows between the boards at the head and foot of an open book.
    const lining = lip - 0.0016;
    quad([
      [[-0.5, 0, 0], [0, 0, lining], out], [[0.5, 0, 0], [0, 0, lining], out],
      [[0.5, 1, 0], [0, 0, lining], out], [[-0.5, 1, 0], [0, 0, lining], out],
    ], 1, 'spine');
    quad([
      [[-0.5, 0, 0], [board, 0.0035, lip - 0.001], down], [[0.5, 0, 0], [-board, 0.0035, lip - 0.001], down],
      [[0.5, 0, -1], [-board, 0.0035, 0.003], down], [[-0.5, 0, -1], [board, 0.0035, 0.003], down],
    ], 2);
    quad([
      [[-0.5, 0, -1], [board, 0.0035, 0.003], out], [[0.5, 0, -1], [-board, 0.0035, 0.003], out],
      [[0.5, 1, -1], [-board, sink, 0.003], out], [[-0.5, 1, -1], [board, sink, 0.003], out],
    ], 2);
    for (let i = 0; i < steps; i++) {
      const a = profile[i], b = profile[i + 1];
      quad([
        [[a.x, 0, 0], [0, 0, a.back], down], [[b.x, 0, 0], [0, 0, b.back], down],
        [[b.x, 0, 0], [0, 0, lip - 0.0016], down], [[a.x, 0, 0], [0, 0, lip - 0.0016], down],
      ], 1, 'spine');
    }
  }
  if (detailed) {
    // The head of the spine, hollow behind the leather.
    const cap = profile.map((q) => ({ x: q.x, z: q.back }));
    for (let i = 0; i < steps; i++) {
      quad([
        [[cap[i].x, 1, 0], [0, 0, cap[i].z], up], [[cap[i + 1].x, 1, 0], [0, 0, cap[i + 1].z], up],
        [[cap[i + 1].x, 1, 0], [0, 0, lip - 0.0016], up], [[cap[i].x, 1, 0], [0, 0, lip - 0.0016], up],
      ], 1, 'spine');
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('rim', new THREE.Float32BufferAttribute(rim, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  g.setAttribute('part', new THREE.Float32BufferAttribute(part, 1));
  g.setIndex(index);
  return g;
}

/** Shader pieces that dress a MeshStandardMaterial as a book. */
export function dressBooks(material: THREE.MeshStandardMaterial, books: Pick<ReturnType<typeof library>, 'text' | 'grid' | 'bindings'>, leather: THREE.Texture, covers?: { sheet: { value: THREE.Texture }; cols: number; rows: number; held: { value: THREE.Vector2 } }): (shader: THREE.WebGLProgramParametersWithUniforms) => void {
  material.name = covers ? 'covers' : 'books';
  return (shader) => {
    Object.assign(shader.uniforms, { titles: { value: books.text }, binds: { value: books.bindings }, grain: { value: leather }, ...(covers ? { covers: covers.sheet, held: covers.held } : {}) });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec3 rim; attribute float part; attribute vec3 size; attribute vec3 cloth; attribute vec3 look;${covers ? ' attribute float cover; varying float vCover; varying float vFace; varying float vDeep;' : ''}
        varying vec2 vOn; varying vec3 vCloth; varying vec3 vLook; varying float vPart; varying vec3 vWhere; varying float vTall; varying vec3 vRight; varying vec3 vUpward;`)
      .replace('#include <begin_vertex>', `vec3 transformed = position * size + rim;
        vOn = vec2(position.x * size.x, position.y); vTall = size.y; vCloth = cloth; vLook = look; vPart = part; vWhere = transformed;${covers ? ' vCover = cover; vFace = normal.x; vDeep = size.z;' : ''}
        vRight = normalize(normalMatrix * mat3(instanceMatrix) * vec3(1.0, 0.0, 0.0)); vUpward = normalize(normalMatrix * mat3(instanceMatrix) * vec3(0.0, 1.0, 0.0));`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform sampler2D titles; uniform sampler2D binds; uniform sampler2D grain;
        varying vec2 vOn; varying vec3 vCloth; varying vec3 vLook; varying float vPart; varying vec3 vWhere; varying float vTall; varying vec3 vRight; varying vec3 vUpward;
        ${covers ? 'uniform sampler2D covers; uniform vec2 held; varying float vCover; varying float vFace; varying float vDeep;' : ''}
        float gilded = 0.0; float shine = 0.0; vec3 weave = vec3(0.0); vec2 slope = vec2(0.0);
        const vec2 GRID = vec2(${books.grid.x.toFixed(1)}, ${books.grid.y.toFixed(1)}); const float BINDS = ${bindings.length.toFixed(1)};`)
      .replace('#include <map_fragment>', `
        vec2 across = vPart < 0.5 ? vWhere.xy : vWhere.zy;
        weave = texture2D(grain, across * 7.0 + vLook.xy * 0.37).xyz * 2.0 - 1.0;
        float worn = texture2D(grain, across * 1.3 + vLook.yx * 0.61).x;
        vec3 paint = vCloth * (0.82 + 0.5 * worn);
        if (vPart > 1.5) {
          float leaves = 0.5 + 0.5 * sin(vWhere.x * 9000.0);
          float seen = 1.0 - smoothstep(0.0003, 0.0012, fwidth(vWhere.x));
          paint = mix(vec3(0.62, 0.52, 0.36), vec3(0.5, 0.3, 0.09), step(0.9, vLook.z)) * (1.0 - 0.35 * leaves * seen) * (0.75 + vLook.z * 0.4);
        } else if (vPart < 0.5) {
          // Words and ornaments keep their proportions whatever the thickness of the book.
          vec2 on = vec2(clamp(0.5 + vOn.x / (vTall * 0.125), 0.02, 0.98), 1.0 - vOn.y);
          vec2 dx = dFdx(vec2(vOn.x / (vTall * 0.125), -vOn.y)), dy = dFdy(vec2(vOn.x / (vTall * 0.125), -vOn.y));
          // Whole numbers again, after their trip across the triangle.
          float id = floor(vLook.x + 0.5), bind = floor(vLook.y + 0.5);
          vec2 cell = vec2(id - floor((id + 0.5) / GRID.x) * GRID.x, floor((id + 0.5) / GRID.x));
          float word = textureGrad(titles, (cell + on) / GRID, dx / GRID, dy / GRID).r;
          vec2 pitch = vec2(1.0 / BINDS, 1.0);
          vec2 at = vec2(bind + on.x, on.y) * pitch;
          vec4 mask = textureGrad(binds, at, dx * pitch, dy * pitch);
          float lift = textureGrad(binds, at + vec2(0.0, 0.004), dx * pitch, dy * pitch).r - textureGrad(binds, at - vec2(0.0, 0.004), dx * pitch, dy * pitch).r;
          slope = vec2(0.0, lift * 1.1);
          bool paper = bind == 4.0 || bind == 9.0 || bind == 11.0;
          vec3 panel = paper ? vec3(0.4, 0.31, 0.19) * (0.6 + 0.6 * worn + 0.3 * vLook.z) : mix(vec3(0.045, 0.012, 0.01), vec3(0.012, 0.02, 0.014), step(0.5, fract(id * 0.37)));
          paint = mix(paint, panel, mask.b);
          float inked = paper ? 1.0 : 0.0;
          paint = mix(paint, vec3(0.035, 0.025, 0.02), inked * max(word * 0.92, mask.a * mask.b * 0.7));
          paint *= 1.0 - 0.6 * mask.a * (1.0 - mask.b);
          gilded = max(mask.g, word * (1.0 - inked)) * (0.72 + 0.5 * worn);
          gilded = clamp(gilded, 0.0, 1.0);
          paint = mix(paint, vec3(0.86, 0.58, 0.24), gilded);
        }${covers ? ` else if (vFace > 0.99 && vWhere.x > 0.0) {
          // Front cover: gilt on cloth, or a printed slip.
          vec2 on = clamp(vec2(-vWhere.z / vDeep, 1.0 - vOn.y), 0.004, 0.996);
          vec2 dx = dFdx(vec2(-vWhere.z / vDeep, -vOn.y)), dy = dFdy(vec2(-vWhere.z / vDeep, -vOn.y));
          float id = max(floor(vCover + 0.5), 0.0);
          const vec2 SHEETS = vec2(${covers.cols.toFixed(1)}, ${covers.rows.toFixed(1)});
          vec2 cell = vec2(id - floor((id + 0.5) / SHEETS.x) * SHEETS.x, floor((id + 0.5) / SHEETS.x));
          // On the shelf a book has no cover drawn yet: plain cloth.
          vec4 mask = textureGrad(covers, (cell + on) / SHEETS, dx / SHEETS, dy / SHEETS) * step(-0.5, vCover);
          paint = mix(paint, vec3(0.5, 0.4, 0.25) * (0.7 + 0.5 * worn), mask.g);
          paint = mix(paint, vec3(0.035, 0.025, 0.02), mask.g * mask.r);
          gilded = clamp(mask.r * (1.0 - mask.g) * (0.72 + 0.5 * worn), 0.0, 1.0);
          paint = mix(paint, vec3(0.86, 0.58, 0.24), gilded);
        }
        if (vPart < 1.5) {
          // A faint polished line at the hinge and worn threads at the exposed corners.
          float hinge = abs(vWhere.z + 0.0105);
          float crease = (1.0 - smoothstep(0.0002, 0.0017, hinge)) * abs(vFace) * step(0.5, vPart);
          float end = min(vWhere.y, vTall - vWhere.y);
          float rubbed = 1.0 - smoothstep(0.0003, 0.0035, min(end, vDeep + vWhere.z));
          paint *= 1.0 - 0.38 * crease;
          paint = mix(paint, vec3(0.41, 0.24, 0.11), rubbed * (0.04 + 0.19 * worn) * (1.0 - gilded));
        }` : ''}
        diffuseColor.rgb = paint;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vPart > 1.5 ? 0.95 : mix(vLook.y < 3.5 ? 0.5 : 0.8, 0.34, gilded);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gilded * 0.6;')
      .replace('#include <normal_fragment_maps>', `if (vPart < 1.5) {
          float fine = 1.0 - smoothstep(0.0006, 0.003, fwidth(vWhere.y) + fwidth(vWhere.x));
          // On the head and foot of the boards the usual direction vanishes.
          vec3 sideways = vPart < 0.5 ? vRight - normal * dot(vRight, normal) : cross(vUpward, normal);
          sideways = dot(sideways, sideways) < 0.001 ? vRight : normalize(sideways);
          normal = normalize(normal + (sideways * weave.x + vUpward * weave.y) * 0.22 * fine + vUpward * slope.y);
        }`);
    // A book held up to read its cover is turned to the light.
    if (covers) shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * held.x * step(abs(vCover - held.y), 0.5) * (0.12 + 0.3 * max(dot(normal, normalize(vViewPosition)), 0.0));');
  };
}
