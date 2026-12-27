import type { Notebook } from './notebooks';
import type { Book } from './library';
import type { Mark, Place } from './places';

/*
 * Sets one open spread. The same layout is drawn on the pages of the 3D book and laid
 * over them as real text, so what can be seen is what can be selected and read aloud.
 * Whatever does not fit is cut at a whole line, the way any spread stops mid-chapter, and
 * the spread tells where, so that the next one can go on from there.
 */

/** Size of the open spread in its own units; `.print` in style.css has the same number of pixels. */
export const SPREAD = { width: 1680, height: 1200 };
const LEFT = [92, 942];
const WIDE = 646;
const TOP = 132;
const FOOT = 1104;
/** Size of the type, before it is enlarged for small screens. */
export const SIZE = 30;

/** What lies open: a place in a book, or in the reader's notebook, where book after book was copied from. */
export type Passage = Pick<Book, 'id' | 'lang' | 'book' | 'author'> & Place & {
  leaves?: Notebook[];
  /** The size of type for which the book was divided into these pages, 0 if only their number is settled; and the ones before and after them if they are known. */
  scale?: number;
  prev?: Passage;
  next?: Passage;
};

const INK = '#0f0a06';
const LATIN = 'Georgia, "Times New Roman", "Liberation Serif", serif';
const HAN = '"Songti SC", "Noto Serif SC", "Source Han Serif SC", "Noto Serif CJK SC", STSong, SimSun, serif';
/** The reader's own hand. */
const HAND = '"Kaiti SC", STKaiti, KaiTi, "LXGW WenKai", "AR PL UKai CN", "Segoe Print", "Bradley Hand", cursive';
const LATIN_HAND = '"Bradley Hand", "Segoe Print", "Comic Neue", cursive';
const BLUE = '#17387f';
const CLOSE = '，。、；：？！”’）》〉」』…';
const OPEN = '“‘（《〈「『';
/** Marks that are a whole square wide in some fonts and narrow in others. */
const LOOSE = '“”‘’·';
const isRare = (c: string) => c.codePointAt(0)! > 0xffff;
const isHan = (text: string) => /[一-鿿]/.test(text);

/** Width of a text in a CSS font. */
export type Measure = (font: string, text: string) => number;

/** A character in its square, or a part of a word, at `x`. */
interface Run { text: string; x: number; width: number; italic?: boolean; spaced?: boolean }
export interface Line {
  page: 0 | 1;
  /** Foot of the letters. */
  y: number;
  runs: Run[];
  size: number;
  face: string;
  weight: number;
  colour: string;
  /** Latin text, with `gap` between words; otherwise every character has a square of its own. */
  gap?: number;
  /** A pencil line below, from here to there. */
  under?: [number, number];
}
export interface Block { tag: 'h1' | 'h2' | 'p'; hand?: boolean; lines: Line[] }
export interface Spread {
  lang: Passage['lang'];
  blocks: Block[];
  /** Running heads and page numbers. */
  heads: { text: string; x: number; end: boolean; spaced: boolean; size: number }[];
  /** Distance of the lines on ruled paper. */
  ruled?: number;
  /** The first character there was no room for. */
  end?: Mark;
  /** Where a line begins that might as well be the first of a spread. */
  starts: Mark[];
}

const fontOf = (l: Pick<Line, 'size' | 'face' | 'weight'>, italic = false) =>
  `${italic ? 'italic ' : ''}${l.weight === 400 ? '' : `${l.weight} `}${l.size}px ${l.face}`;

interface Ink { face: string; size: number; step: number; colour?: string; under?: boolean; inset?: number; weight?: number }

const PALE = '#57482f';

/** `scale` enlarges the type for screens on which the book looks small. */
export function compose(p: Passage, measure: Measure, scale = 1): Spread {
  const zh = p.lang === 'zh-CN';
  const at = (n: number) => Math.round(n * scale);
  const face = zh ? HAN : LATIN;
  const body: Ink = { face, size: at(SIZE), step: at(zh ? 50 : 47) };
  const blocks: Block[] = [];
  const starts: Mark[] = [];
  let page: 0 | 1 = 0;
  let y = TOP;
  let full = false;
  let cut = 0; // the first character of a text that did not find room

  /** Room for one more line; answers with where it goes. */
  const place = (step: number): { page: 0 | 1; y: number } | null => {
    if (y + 4 > FOOT) {
      if (page) { full = true; return null; }
      page = 1;
      y = TOP;
    }
    const spot = { page, y };
    y += step;
    return spot;
  };

  /** `need`: what has to stand below a heading; it is never left alone at the foot of a page. */
  const centred = (text: string, size: number, height: number, tag: Block['tag'] = 'h2', need = body.step, colour = INK) => {
    if (y + height + need > FOOT) y = FOOT;
    const look = { face, weight: zh && tag !== 'p' ? 600 : 400, colour };
    const wide = (words: string, px: number) => measure(fontOf({ ...look, size: px }), words);
    // The titles of old novels come in three parts: the first has a line of its own.
    const [number, title] = /^(\S+)\u3000(.+)$/.exec(text)?.slice(1) ?? [];
    const rows = title && wide(text, size) > WIDE ? [number, title] : [text];
    const block: Block = { tag, lines: [] };
    rows.forEach((row, i) => {
      const most = rows.length > i + 1 ? size * 0.8 : size;
      const px = Math.floor(Math.min(most, (most * WIDE) / wide(row, most)));
      const spot = place(rows.length > i + 1 ? size * 1.5 : height);
      if (spot) block.lines.push({ ...spot, ...look, size: px, gap: 0, runs: [{ text: row, x: LEFT[spot.page] + (WIDE - wide(row, px)) / 2, width: wide(row, px) }] });
    });
    if (block.lines.length) blocks.push(block);
  };

  /** One character per square; marks may hang in the margin, and two in a row share a square. `most`: what comes after so many characters belongs elsewhere. */
  const han = (text: string, indent: number, ink: Ink = body, block: Block = { tag: 'p', lines: [] }, most = Infinity, begun = (_at: number) => {}) => {
    const em = ink.size;
    const look = { size: em, face: ink.face, weight: ink.weight ?? 400, colour: ink.colour ?? INK };
    // Latin words and numbers inside Chinese text keep together and keep their own width; so do double dashes.
    const found = [...text.matchAll(/[!-~À-ɏ]{1,18}|\s+|——|……|./gu)];
    const parts = found.map(([c]) => (/^\s/.test(c) ? ' ' : c));
    const beyond = found.findIndex((m) => m.index >= most);
    const last = beyond < 0 ? parts.length : beyond;
    const wide = parts.map((c, i) => {
      if (/^[ -~À-ɏ]/.test(c)) return measure(fontOf(look), c) / em;
      const next = parts[i + 1];
      const squares = [...c].length; // rare characters take two units of a string
      if (squares > 1) return squares;
      return next && c !== '…' && CLOSE.includes(c) && (CLOSE.includes(next) || OPEN.includes(next)) ? 0.5 : 1;
    });
    const inset = ink.inset ?? 0;
    const room = Math.floor((WIDE - inset) / em);
    for (let i = 0, first = true; i < last && !full; first = false) {
      let x = first ? indent : 0;
      const row: [string, number, number][] = [];
      if (parts[i] === ' ') i++;
      const from = i;
      while (i < last && (x + wide[i] <= room + 0.01 || !row.length)) { row.push([parts[i], x, wide[i]]); x += wide[i]; i++; }
      while (i < last && CLOSE.includes(parts[i]) && x < room + 1.6) { row.push([parts[i], x, wide[i]]); x += wide[i]; i++; }
      if (i < last) while (row.length > 1 && OPEN.includes(row[row.length - 1][0])) { row.pop(); i--; }
      if (!row.length) break;
      const spot = place(ink.step);
      if (!spot) { cut = found[from].index; break; }
      begun(found[from].index);
      const start = LEFT[spot.page] + inset + (WIDE - inset - room * em) / 2;
      const [end] = row.slice(-1);
      block.lines.push({
        ...spot, ...look,
        runs: row.map(([c, k, w]) => ({ text: c, x: start + k * em, width: w * em })),
        ...(ink.under ? { under: [start + row[0][1] * em, start + (end[1] + end[2] - 0.2) * em] as [number, number] } : {}),
      });
    }
    if (block.lines.length && !blocks.includes(block)) blocks.push(block);
    return block;
  };

  /** `verse`: a line of a poem, which is not spread out and hangs in if it has to go on below. */
  const latin = (text: string, indent: number, ink: Ink = body, verse = false, most = Infinity, begun = (_at: number) => {}) => {
    const block: Block = { tag: 'p', lines: [] };
    const look = { size: ink.size, face: ink.face, weight: 400, colour: ink.colour ?? INK };
    const inset = ink.inset ?? 0;
    const wide = WIDE - inset;
    let italic = false;
    const found = [...text.matchAll(/[^ ]+/g)];
    const words = found.map(([raw]) => {
      // A word may carry the start or the end of an italic run, or both.
      const parts: { text: string; italic: boolean; width: number }[] = [];
      raw.split('_').forEach((bit, i) => {
        if (i) italic = !italic;
        if (bit) parts.push({ text: bit, italic, width: measure(fontOf(look, italic), bit) });
      });
      return { parts, width: parts.reduce((s, q) => s + q.width, 0) };
    });
    const gap = measure(fontOf(look), ' ');
    for (let i = 0, first = true; i < words.length && found[i].index < most && !full; first = false) {
      const start = first ? indent : verse ? indent * 2 : 0;
      let x = start;
      let n = i;
      const fits = () => n === i || x + words[n].width <= wide;
      while (n < words.length && found[n].index < most && fits()) { x += words[n].width + gap; n++; }
      const row = words.slice(i, n);
      const slack = !verse && n < words.length && !fits() && row.length > 1 ? (wide - (x - gap)) / (row.length - 1) : 0;
      const spot = place(ink.step);
      if (!spot) { cut = found[i].index; break; }
      begun(found[i].index);
      const runs: Run[] = [];
      const from = LEFT[spot.page] + inset + start;
      let k = from;
      row.forEach((word, w) => {
        word.parts.forEach((q, j) => {
          runs.push({ text: q.text, x: k, width: q.width, ...(q.italic ? { italic: true } : {}), ...(w && !j ? { spaced: true } : {}) });
          k += q.width;
        });
        k += gap + slack;
      });
      block.lines.push({ ...spot, ...look, gap: slack, runs, ...(ink.under ? { under: [from, k - gap - slack] as [number, number] } : {}) });
      i = n;
    }
    if (block.lines.length) blocks.push(block);
    return block;
  };

  const versesOf = (line = '') => (line.startsWith('> ') ? line.slice(2).split('|') : null);
  /** Verses in a column, in the middle of the page; every stanza of a poem in the same one. `most`: as above. */
  const stanza = (i: number, most: number, begun: (at: number) => void) => {
    const verses = versesOf(p.lines[i])!;
    let into = 2; // where in the line the verse begins
    /** A verse is not cut in two: if only its beginning finds room, it waits for the next spread. */
    const verse = (v: string, set: () => Block) => {
      if (full || into >= most) return;
      const placed = blocks.length;
      const above = blocks.at(-1)?.lines.length ?? 0;
      const own = set();
      if (!full) begun(into);
      else {
        if (blocks.length > placed) {
          if (placed) { blocks.pop(); cut = 0; }
        } else if (own === blocks.at(-1)) { own.lines.length = above; cut = 0; }
        cut += into;
      }
      into += v.length;
    };
    if (zh) {
      let from = i;
      let to = i;
      while (versesOf(p.lines[from - 1])) from--;
      while (versesOf(p.lines[to + 1])) to++;
      const longest = Math.max(...p.lines.slice(from, to + 1).flatMap((l) => halves(versesOf(l)!)).map((v) => [...v.replace(/[，。？！；]$/, '')].length));
      const block: Block = { tag: 'p', lines: [] };
      const short = halves(verses) === verses;
      for (const v of verses) {
        for (const half of short ? [v] : halvesOf(v)) verse(half, () => han(half, Math.max(0, Math.floor((Math.floor(WIDE / body.size) - longest) / 2)), body, block));
        into++;
      }
    } else {
      let italic = false;
      for (const v of verses) {
        const words: string = (italic ? '_' : '') + v;
        italic = words.split('_').length % 2 === 0;
        verse(v, () => latin(italic ? `${words}_` : words, at(62), body, true));
        into++;
      }
    }
    y += at(24);
  };
  /** Where a couplet is wider than the page, each half has a line. */
  const halvesOf = (v: string) => v.match(/[^，；]+[，；]?/g) ?? [];
  const halves = (verses: string[]) =>
    zh && verses.some((v) => v.length > WIDE / body.size + 1) ? verses.flatMap(halvesOf) : verses;

  /** Height of a poem from its title on; 0 if other text follows. */
  const poem = (i: number) => {
    let height = 0;
    for (i++; i < p.lines.length && !p.lines[i].startsWith('#'); i++) {
      if (p.lines[i].startsWith('@ ')) height += at(54);
      else if (versesOf(p.lines[i])) height += halves(versesOf(p.lines[i])!).length * body.step + at(24);
      else return 0;
    }
    return height;
  };
  /** Room below the title of a section, itself at `top`: a poem is not cut in two if it fits on the next page, unless much of this one would stay empty. */
  const needs = (i: number, top: number) => {
    const height = poem(i);
    return top + at(62) + height > FOOT && height < FOOT - TOP && FOOT - top < (FOOT - TOP) * 0.45 ? FOOT : body.step * 2;
  };

  if (p.leaves) {
    // On ruled paper everything stands on the lines, and a highlight is rather left out than cut short.
    const step = at(52);
    const pen = (text: string, ink: Partial<Ink>, look: Partial<Block> = {}) => {
      const before = blocks.length;
      const own = { size: at(30), step, ...ink };
      if (isHan(text) || !text.includes(' ')) han(text, 0, { ...own, face: HAND });
      else latin(text, 0, { ...own, face: LATIN_HAND }, true);
      if (blocks.length > before) Object.assign(blocks[before], look);
    };
    const rowsOf = (text: string, wide = WIDE) => Math.ceil((squares(text) * at(30) * 1.04) / wide);
    const left = () => Math.floor((FOOT + 4 - y) / step) + 1;
    for (const { book, author, marks } of p.leaves) {
      let chapter = '';
      marks.forEach((m, i) => {
        if (full) return;
        const title = !i && [/[一-鿿]/.test(book) ? `《${book}》` : book, author].filter(Boolean).join('　');
        const named = m.chapter && m.chapter !== chapter;
        const rows = rowsOf(m.text) + rowsOf(m.note, WIDE - at(62));
        if (y > TOP) y += step;
        const head = (title ? 1 : 0) + (named ? 1 : 0);
        if (page && blocks.length && head + rows > left()) { full = true; return; }
        if (head && head + 2 > left()) y = FOOT;
        if (title) pen(shorten(title, 19 / scale), { size: at(33), under: true }, { tag: 'h1' });
        if (named) pen(shorten(m.chapter, 26 / scale), { size: at(24), colour: PALE }, { tag: 'h2' });
        chapter = m.chapter || chapter;
        if (m.text) pen(m.text, {});
        if (m.note) pen(m.date ? `${m.note}　${m.date}` : m.note, { colour: BLUE, inset: at(62) }, { hand: true });
      });
    }
    return { lang: p.lang, blocks, heads: [], ruled: step, starts };
  }

  let end: Mark | undefined;
  p.lines.forEach((line, i) => {
    if (full || (p.stop && (i > p.stop.line || (i === p.stop.line && !p.stop.at)))) return;
    const [, mark, words] = /^(##?|@|>) (.*)$/.exec(line) ?? [];
    const after = p.lines[i - 1]?.startsWith('#') || p.lines[i - 1]?.startsWith('@ ');
    const most = i === p.stop?.line ? p.stop.at : Infinity;
    // What follows a heading stays with it.
    const begun = (at: number) => { if (at > (mark === '>' ? 2 : 0)) starts.push({ line: i, at }); else if (!after) starts.push({ line: i, at: 0 }); };
    cut = 0;
    if (mark === '#') {
      y += i ? (y > TOP ? at(34) : 0) : 46;
      const height = at(i ? 76 : 92);
      centred(words, at(i ? 34 : zh ? 38 : 36), height, 'h1', p.lines[i + 1]?.startsWith('## ') ? at(62) + needs(i + 1, y + height) : body.step * 2);
    } else if (mark === '##') {
      if (y > TOP && !after) y += at(14);
      centred(words, at(zh ? 34 : 31), at(62), 'h2', needs(i, y));
    } else if (mark === '@') centred(words, at(23), at(54), 'p', body.step, PALE);
    else if (mark) {
      if (y > TOP && !after && !p.lines[i - 1]?.startsWith('> ')) y += at(10);
      stanza(i, most, begun);
    } else if (zh) han(line, i || !p.continued ? 2 : 0, body, undefined, most, begun);
    else latin(line, after || (!i && p.continued) ? 0 : at(38), body, false, most, begun);
    if (full) end = { line: i, at: mark === '>' && cut <= 2 ? 0 : cut };
    else if (mark?.startsWith('#') && !after) begun(0);
  });

  const heads: Spread['heads'] = [];
  const head = (text: string, x: number, end: boolean) => {
    if (!zh) text = text.toUpperCase();
    // The number of the chapter will do where there is no room for its title.
    if (zh && text.length > 18) [text] = text.split('\u3000');
    const base = zh ? 21 : 19;
    const wide = () => measure(`${base}px ${zh ? HAN : LATIN}`, text) + text.length * (zh ? 4 : 3);
    const most = WIDE - 150;
    while (wide() > most / 0.72) text = text.replace(/[\s,;:—-]*[^\s—-]+…?$/, '…');
    if (text) heads.push({ text, x, end, spaced: true, size: Math.min(base, (base * most) / wide()) });
  };
  head(p.book, LEFT[0] + 70, false);
  head(p.chapter, LEFT[1] + WIDE - 70, true);
  const size = zh ? 21 : 19;
  if (p.page > 0) heads.push({ text: String(p.page), x: LEFT[0], end: false, spaced: false, size }, { text: String(p.page + 1), x: LEFT[1] + WIDE, end: true, spaced: false, size });
  return { lang: p.lang, blocks, heads, starts, ...(end && { end }) };
}

/** All that can be read on a spread, without spaces. */
export const legible = ({ blocks }: Spread) => blocks.flatMap((b) => b.lines).flatMap((l) => l.runs).map((r) => r.text).join('').replace(/\s/g, '');

/** Width of a text in Chinese characters, more or less. */
const squares = (text: string) => [...text].reduce((sum, c) => sum + (/[ -~À-ɏ]/.test(c) ? 0.55 : 1), 0);
const shorten = (text: string, most: number) => {
  if (squares(text) <= most) return text;
  while (squares(text) > most - 1) text = text.slice(0, -1);
  return `${text.trimEnd()}…`;
};

/**
 * Open the notebook at any highlight, as long as enough follow to fill the spread; or at one in the
 * book number `book`. `luck`: 0 … 1. Book after book follows, the way they were copied.
 */
export function leaf(books: Notebook[], luck: number, book = -1): Notebook[] {
  const all = books.flatMap((b, n) => b.marks.map((m, i) => ({ n, i, size: m.text.length + m.note.length + 40 })));
  const own = book < 0 ? all : all.filter((m) => m.n === book);
  let last = own.length - 1;
  let room = 0;
  while (last > 0 && (room += own[last].size) < 620) last--;
  const { n, i } = own[Math.max(0, last > 0 ? Math.floor(luck * (last + 1)) : 0)] ?? { n: 0, i: 0 };
  return books.slice(n).map((b, k) => (k ? b : { ...b, marks: b.marks.slice(i) })).filter((b) => b.marks.length);
}

/* ---------- On paper ---------- */

/** A pencil line drawn by hand: never quite straight. */
function pencil(g: CanvasRenderingContext2D, x0: number, x1: number, y: number): void {
  g.save();
  g.strokeStyle = 'rgba(186,52,34,.72)';
  g.lineWidth = 2.6;
  g.lineCap = 'round';
  g.beginPath();
  const lean = (Math.floor(x1 * 7 + y * 3) % 5) - 2;
  for (let x = x0; x <= x1; x += 14) g.lineTo(x, y + 11 + Math.sin(x * 0.021 + y) * 1.3 + (lean * (x - x0)) / WIDE);
  g.stroke();
  g.restore();
}

/** The spread as a picture with `sharp` pixels to the unit. */
export function draw(spread: Spread, sharp: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(SPREAD.width * sharp);
  canvas.height = Math.round(SPREAD.height * sharp);
  const g = canvas.getContext('2d')!;
  g.scale(sharp, sharp);
  g.textBaseline = 'alphabetic';
  if (spread.ruled) {
    g.lineWidth = 1.6;
    for (const left of LEFT) {
      g.strokeStyle = 'rgba(72,92,120,.34)';
      for (let y = TOP + spread.ruled * 0.24; y < FOOT + spread.ruled; y += spread.ruled) {
        g.beginPath();
        g.moveTo(left - 62, y);
        g.lineTo(left + WIDE + 62, y);
        g.stroke();
      }
      g.strokeStyle = 'rgba(176,60,48,.38)';
      g.beginPath();
      g.moveTo(left - 22, 40);
      g.lineTo(left - 22, SPREAD.height - 40);
      g.stroke();
    }
  }
  for (const { lines } of spread.blocks) {
    for (const l of lines) {
      g.fillStyle = l.colour;
      for (const r of l.runs) {
        g.font = fontOf(l, r.italic);
        let x = r.x;
        if (l.gap === undefined && LOOSE.includes(r.text)) {
          // Place its ink ourselves.
          const m = g.measureText(r.text);
          if (r.text === '·') x += (r.width - m.width) / 2;
          else if ('“‘'.includes(r.text)) x += l.size * 0.93 - m.actualBoundingBoxRight;
          else x += l.size * 0.07 + m.actualBoundingBoxLeft;
        }
        g.fillText(r.text, x, l.y);
      }
      if (l.under) pencil(g, l.under[0], l.under[1], l.y);
    }
  }
  const zh = spread.lang === 'zh-CN';
  g.fillStyle = '#302519';
  const spaced = g as CanvasRenderingContext2D & { letterSpacing?: string };
  for (const h of spread.heads) {
    g.font = `500 ${h.size}px ${zh ? HAN : LATIN}`;
    spaced.letterSpacing = h.spaced ? `${(zh ? 4 : 3) * (h.size / (zh ? 21 : 19))}px` : '0px';
    g.textAlign = h.end ? 'right' : 'left';
    g.fillText(h.text, h.x, 74);
  }
  return canvas;
}

/* ---------- As text ---------- */

const make = <K extends keyof HTMLElementTagNameMap>(tag: K, text = '') => {
  const el = document.createElement(tag);
  el.textContent = text;
  return el;
};

/** Lay the words exactly over their picture. */
export function lay(into: HTMLElement, spread: Spread): void {
  into.lang = spread.lang;
  into.replaceChildren(...spread.blocks.map(({ tag, hand, lines }) => {
    const block = make(tag);
    if (hand) block.className = 'hand';
    lines.forEach((l, n) => {
      const line = document.createElement('span');
      line.className = 'line';
      line.style.cssText = `left:0;top:${l.y - l.size}px;color:${l.colour};font:${fontOf(l)};line-height:${Math.round(l.size * 1.3)}px`;
      if (l.gap === undefined) {
        // Stretches of whole squares. A new one begins where fonts disagree on the width:
        // at loose marks, after rare characters, and after punctuation that shares its square.
        let part: HTMLElement | null = null;
        l.runs.forEach((r, i) => {
          const before = l.runs[i - 1];
          if (!part || LOOSE.includes(r.text) || LOOSE.includes(before.text) || isRare(before.text) || (before.width < l.size && !/^[ -~À-ɏ]/.test(before.text))) {
            part = make('span');
            part.className = 'part';
            part.style.left = `${r.x}px`;
            line.append(part);
          }
          part.append(r.text);
        });
      } else {
        const part = make('span');
        part.className = 'part';
        part.style.left = `${l.runs[0].x}px`;
        part.style.wordSpacing = `${l.gap}px`;
        for (const r of l.runs) {
          if (r.spaced) part.append(' ');
          part.append(r.italic ? make('em', r.text) : r.text);
        }
        line.append(part);
      }
      block.append(line);
      // Words of one paragraph stay apart when it is copied or read aloud.
      if (l.gap !== undefined && n < lines.length - 1) block.append(' ');
    });
    return block;
  }));
}

/** The passage as an ordinary page, when there is no book to print it on. */
export function flow(into: HTMLElement, p: Passage): void {
  into.lang = p.lang;
  const withItalics = (text: string) => {
    const el = make('p');
    text.split('_').forEach((part, i) => { if (part) el.append(i % 2 ? make('em', part) : part); });
    return el;
  };
  const parts: HTMLElement[] = [];
  if (p.leaves) {
    for (const { book, marks } of p.leaves) {
      let chapter = '';
      parts.push(make('h1', book));
      for (const m of marks) {
        if (m.chapter && m.chapter !== chapter) parts.push(make('h2', (chapter = m.chapter)));
        if (m.text) parts.push(make('p', m.text));
        if (m.note) { const note = make('p', m.note); note.className = 'hand'; parts.push(note); }
      }
    }
  } else {
    for (const line of p.lines) {
      const [, mark, words] = /^(##?|@|>) (.*)$/.exec(line) ?? [];
      if (mark === '#') parts.push(make('h1', words));
      else if (mark === '##') parts.push(make('h2', words));
      else {
        const el = withItalics((words ?? line).replaceAll('|', '\n'));
        if (mark) el.className = mark === '>' ? 'verse' : 'by';
        parts.push(el);
      }
    }
  }
  into.replaceChildren(...parts);
}

/** Copied text runs on across the lines of the page. */
export function copyWhole(text: HTMLElement): void {
  text.addEventListener('copy', (e) => {
    const chosen = getSelection();
    if (!chosen?.rangeCount || !e.clipboardData) return;
    const part = chosen.getRangeAt(0).cloneContents();
    const blocks = [...part.children].filter((el) => /^(H1|H2|P)$/.test(el.tagName));
    e.clipboardData.setData('text/plain', (blocks.length ? blocks.map((b) => b.textContent!.trim()).join('\n') : (part.textContent ?? '')).trim());
    e.preventDefault();
  });
}
