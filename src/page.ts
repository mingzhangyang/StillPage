import type { Mark } from './notebooks';
import type { Book } from './library';
import type { Place } from './places';

/*
 * Sets one open spread. The same layout is drawn on the pages of the 3D book and laid
 * over them as real text, so what can be seen is what can be selected and read aloud.
 * Whatever does not fit is cut at a whole line, the way any spread stops mid-chapter.
 */

/** Size of the open spread in its own units; `.print` in style.css has the same number of pixels. */
export const SPREAD = { width: 1680, height: 1200 };
const LEFT = [92, 942];
const WIDE = 646;
const TOP = 132;
const FOOT = 1104;
/** Size of the type, before it is enlarged for small screens. */
export const SIZE = 30;

/** What lies open: a place in a book, or the reader's own highlights and thoughts. */
export type Passage = Pick<Book, 'lang' | 'book' | 'author'> & Place & { marks?: Mark[] };

const INK = '#0f0a06';
const LATIN = 'Georgia, "Times New Roman", "Liberation Serif", serif';
const HAN = '"Songti SC", "Noto Serif SC", "Source Han Serif SC", "Noto Serif CJK SC", STSong, SimSun, serif';
/** The reader's own hand. */
const HAND = '"Kaiti SC", STKaiti, KaiTi, "LXGW WenKai", "AR PL UKai CN", "Segoe Print", "Bradley Hand", cursive';
const CLOSE = '，。、；：？！”’）》〉」』…';
const OPEN = '“‘（《〈「『';
const QUOTES = '“”‘’';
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
}

const fontOf = (l: Pick<Line, 'size' | 'face' | 'weight'>, italic = false) =>
  `${italic ? 'italic ' : ''}${l.weight === 400 ? '' : `${l.weight} `}${l.size}px ${l.face}`;

interface Ink { face: string; size: number; step: number; colour?: string; under?: boolean; inset?: number; weight?: number }

const PALE = '#57482f';

/** `scale` enlarges the type for screens on which the book looks small. */
export function compose(p: Passage, measure: Measure, scale = 1, sink = 0): Spread {
  const zh = p.lang === 'zh-CN';
  const at = (n: number) => Math.round(n * scale);
  const face = zh ? HAN : LATIN;
  const body: Ink = { face, size: at(SIZE), step: at(zh ? 50 : 47) };
  const blocks: Block[] = [];
  let page: 0 | 1 = 0;
  let y = TOP + sink;
  let full = false;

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

  /** One character per square; marks may hang in the margin, and two in a row share a square. */
  const han = (text: string, indent: number, ink: Ink = body, block: Block = { tag: 'p', lines: [] }) => {
    const em = ink.size;
    const look = { size: em, face: ink.face, weight: ink.weight ?? 400, colour: ink.colour ?? INK };
    // Latin words and numbers inside Chinese text keep together and keep their own width; so do double dashes.
    const parts = (text.match(/[!-~À-ɏ]{1,18}|\s+|——|……|./gu) ?? []).map((c) => (/^\s/.test(c) ? ' ' : c));
    const wide = parts.map((c, i) => {
      if (/^[ -~À-ɏ]/.test(c)) return measure(fontOf(look), c) / em;
      const next = parts[i + 1];
      if (c.length > 1) return c.length;
      return next && c !== '…' && CLOSE.includes(c) && (CLOSE.includes(next) || OPEN.includes(next)) ? 0.5 : 1;
    });
    const inset = ink.inset ?? 0;
    const room = Math.floor((WIDE - inset) / em);
    for (let i = 0, first = true; i < parts.length && !full; first = false) {
      let x = first ? indent : 0;
      const row: [string, number, number][] = [];
      if (parts[i] === ' ') i++;
      while (i < parts.length && (x + wide[i] <= room + 0.01 || !row.length)) { row.push([parts[i], x, wide[i]]); x += wide[i]; i++; }
      while (i < parts.length && CLOSE.includes(parts[i]) && x < room + 1.6) { row.push([parts[i], x, wide[i]]); x += wide[i]; i++; }
      if (i < parts.length) while (row.length > 1 && OPEN.includes(row[row.length - 1][0])) { row.pop(); i--; }
      if (!row.length) break;
      const spot = place(ink.step);
      if (!spot) break;
      const start = LEFT[spot.page] + inset + (WIDE - inset - room * em) / 2;
      const [last] = row.slice(-1);
      block.lines.push({
        ...spot, ...look,
        runs: row.map(([c, k, w]) => ({ text: c, x: start + k * em, width: w * em })),
        ...(ink.under ? { under: [start + row[0][1] * em, start + (last[1] + last[2] - 0.2) * em] as [number, number] } : {}),
      });
    }
    if (block.lines.length && !blocks.includes(block)) blocks.push(block);
    return block;
  };

  /** `verse`: a line of a poem, which is not spread out and hangs in if it has to go on below. */
  const latin = (text: string, indent: number, ink: Ink = body, verse = false) => {
    const block: Block = { tag: 'p', lines: [] };
    const look = { size: ink.size, face: LATIN, weight: 400, colour: ink.colour ?? INK };
    let italic = false;
    const words = text.split(/ +/).map((raw) => {
      // A word may carry the start or the end of an italic run, or both.
      const parts: { text: string; italic: boolean; width: number }[] = [];
      raw.split('_').forEach((bit, i) => {
        if (i) italic = !italic;
        if (bit) parts.push({ text: bit, italic, width: measure(fontOf(look, italic), bit) });
      });
      return { parts, width: parts.reduce((s, q) => s + q.width, 0) };
    });
    const gap = measure(fontOf(look), ' ');
    for (let i = 0, first = true; i < words.length && !full; first = false) {
      const start = first ? indent : verse ? indent * 2 : 0;
      let x = start;
      let n = i;
      while (n < words.length && (n === i || x + words[n].width <= WIDE)) { x += words[n].width + gap; n++; }
      const row = words.slice(i, n);
      const slack = !verse && n < words.length && row.length > 1 ? (WIDE - (x - gap)) / (row.length - 1) : 0;
      const spot = place(ink.step);
      if (!spot) break;
      const runs: Run[] = [];
      let k = LEFT[spot.page] + start;
      row.forEach((word, w) => {
        word.parts.forEach((q, j) => {
          runs.push({ text: q.text, x: k, width: q.width, ...(q.italic ? { italic: true } : {}), ...(w && !j ? { spaced: true } : {}) });
          k += q.width;
        });
        k += gap + slack;
      });
      block.lines.push({ ...spot, ...look, gap: slack, runs, ...(ink.under ? { under: [LEFT[spot.page] + start, k - gap - slack] as [number, number] } : {}) });
      i = n;
    }
    if (block.lines.length) blocks.push(block);
    return block;
  };

  const versesOf = (line = '') => (line.startsWith('> ') ? line.slice(2).split('|') : null);
  /** Verses in a column, in the middle of the page; every stanza of a poem in the same one. */
  const stanza = (i: number) => {
    const verses = versesOf(p.lines[i])!;
    if (zh) {
      let from = i;
      let to = i;
      while (versesOf(p.lines[from - 1])) from--;
      while (versesOf(p.lines[to + 1])) to++;
      const longest = Math.max(...p.lines.slice(from, to + 1).flatMap((l) => halves(versesOf(l)!)).map((v) => v.replace(/[，。？！；]$/, '').length));
      const block: Block = { tag: 'p', lines: [] };
      for (const v of halves(verses)) han(v, Math.max(0, Math.floor((Math.floor(WIDE / body.size) - longest) / 2)), body, block);
    } else {
      let italic = false;
      for (const v of verses) {
        const words: string = (italic ? '_' : '') + v;
        italic = words.split('_').length % 2 === 0;
        latin(italic ? `${words}_` : words, at(62), body, true);
      }
    }
    y += at(24);
  };
  /** Where a couplet is wider than the page, each half has a line. */
  const halves = (verses: string[]) =>
    zh && verses.some((v) => v.length > WIDE / body.size + 1) ? verses.flatMap((v) => v.match(/[^，；]+[，；]?/g) ?? []) : verses;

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

  const short = p.book.length > 24 ? p.book.split(/[：:（(]/)[0].slice(0, 24) : p.book;
  const empty = p.marks && !p.marks.length;
  if (empty) {
    // Nothing marked yet: the book lies open at its title page.
    page = 1;
    y = TOP + 300;
    centred(short, at(Math.min(58, (WIDE - 20) / Math.max(1, short.length * (zh ? 1 : 0.55)))), at(96), 'h1');
    if (p.author) centred(p.author.slice(0, 40), at(28), at(60));
  } else if (p.marks) {
    let chapter = '';
    for (const m of p.marks) {
      if (full) break;
      // Rather end the spread early than cut a highlight short.
      const rows = Math.ceil(m.text.length / ((isHan(m.text) ? 20 : 44) / scale)) + Math.ceil(m.note.length / (17 / scale));
      if (page && y > TOP + 420 && y + rows * at(51) > FOOT + 40) break;
      if (m.chapter && m.chapter !== chapter) {
        chapter = m.chapter;
        if (y > TOP) y += 14;
        if (y + at(40) + body.step * 2 > FOOT) y = FOOT + 1;
        han(chapter.length > 40 ? `${chapter.slice(0, 39)}…` : chapter, 0, { face, size: at(23), step: at(54), colour: PALE }, { tag: 'h2', lines: [] });
      }
      const ink = { ...body, step: at(52), under: true };
      if (m.text) {
        if (isHan(m.text)) han(m.text, 0, { ...ink, face: HAN });
        else latin(m.text, 0, ink);
      }
      if (m.note) {
        y += m.text ? 4 : 0;
        han(m.date ? `${m.note}　${m.date}` : m.note, 0, { face: HAND, size: at(31), step: at(47), colour: '#0f2f73', inset: at(62) }, { tag: 'p', hand: true, lines: [] });
      }
      y += 26;
    }
    // A handful of lines sits better a little way down the page.
    if (!sink && !page && FOOT - y > 200) return compose(p, measure, scale, (FOOT - y) * 0.32);
  } else {
    p.lines.forEach((line, i) => {
      if (full) return;
      const [, mark, words] = /^(##?|@|>) (.*)$/.exec(line) ?? [];
      const after = p.lines[i - 1]?.startsWith('#') || p.lines[i - 1]?.startsWith('@ ');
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
        stanza(i);
      } else if (zh) han(line, i || !p.continued ? 2 : 0);
      else latin(line, after || (!i && p.continued) ? 0 : at(38));
    });
  }

  const heads: Spread['heads'] = [];
  const head = (text: string, x: number, end: boolean) => {
    if (!zh && !p.marks) text = text.toUpperCase();
    // The number of the chapter will do where there is no room for its title.
    if (zh && text.length > 18) [text] = text.split('\u3000');
    const base = zh ? 21 : 19;
    const wide = () => measure(`${base}px ${zh ? HAN : LATIN}`, text) + text.length * (zh ? 4 : 3);
    const most = WIDE - 150;
    while (wide() > most / 0.72) text = text.replace(/[\s,;:—-]*[^\s—-]+…?$/, '…');
    if (text) heads.push({ text, x, end, spaced: true, size: Math.min(base, (base * most) / wide()) });
  };
  head(short, LEFT[0] + 70, false);
  if (!empty) head(p.chapter, LEFT[1] + WIDE - 70, true);
  const size = zh ? 21 : 19;
  if (p.page) heads.push({ text: String(p.page), x: LEFT[0], end: false, spaced: false, size }, { text: String(p.page + 1), x: LEFT[1] + WIDE, end: true, spaced: false, size });
  return { lang: p.lang, blocks, heads };
}

/** The mark at which the reader's own book falls open: any one, as long as enough follow to fill the spread. `luck`: 0 … 1. */
export function anywhere(marks: Mark[], luck: number): number {
  let last = marks.length - 1;
  let room = 0;
  while (last > 0 && (room += marks[last].text.length + marks[last].note.length + 40) < 620) last--;
  return last > 0 ? Math.floor(luck * (last + 1)) : 0;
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
  for (const { lines } of spread.blocks) {
    for (const l of lines) {
      g.fillStyle = l.colour;
      for (const r of l.runs) {
        g.font = fontOf(l, r.italic);
        let x = r.x;
        if (l.gap === undefined && QUOTES.includes(r.text)) {
          // Fonts disagree on how wide a quotation mark is: place its ink ourselves.
          const m = g.measureText(r.text);
          if ('“‘'.includes(r.text)) x += l.size * 0.93 - m.actualBoundingBoxRight;
          else x += l.size * 0.07 + m.actualBoundingBoxLeft;
        }
        g.fillText(r.text, x, l.y);
      }
      if (l.under) pencil(g, l.under[0], l.under[1], l.y);
    }
  }
  const zh = spread.lang === 'zh-CN';
  g.fillStyle = '#4a3d2c';
  const spaced = g as CanvasRenderingContext2D & { letterSpacing?: string };
  for (const h of spread.heads) {
    g.font = `${h.size}px ${zh ? HAN : LATIN}`;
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
        // at quotation marks, and after punctuation that shares its square.
        let part: HTMLElement | null = null;
        l.runs.forEach((r, i) => {
          const before = l.runs[i - 1];
          if (!part || QUOTES.includes(r.text) || QUOTES.includes(before.text) || (before.width < l.size && !/^[ -~À-ɏ]/.test(before.text))) {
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
  if (p.marks) {
    let chapter = '';
    parts.push(make('h1', p.book));
    for (const m of p.marks) {
      if (m.chapter && m.chapter !== chapter) parts.push(make('h2', (chapter = m.chapter)));
      if (m.text) parts.push(make('p', m.text));
      if (m.note) { const note = make('p', m.note); note.className = 'hand'; parts.push(note); }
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
