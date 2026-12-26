import { lengths } from './lengths';
import type { Book } from './library';

/*
 * Opens a book anywhere. A text comes in parts of some twenty pages, of which only one is
 * loaded. In each part a line is a paragraph; a mark in front tells what else it is:
 * `# ` a chapter, `#~ ` a chapter that goes on from the part before, `## ` a section,
 * `@ ` an author or a source, and `> ` a stanza, its verses kept apart by bars.
 */

/** A character of a book: the part it is in, and how many come before it there. */
export interface Spot { part: number; at: number }
/** A character among the lines of a place. */
export interface Mark { line: number; at: number }

/** Where a book lies open. */
export interface Place {
  chapter: string;
  /** Number on the left-hand page: even, as in any book. Without one, none is printed. */
  page: number;
  /** What is to be read from there on; more than fits on two pages. */
  lines: string[];
  /** The first line begins in the middle of a paragraph. */
  continued: boolean;
  /** The first character that is to be read, and where in the book each of the lines begins. */
  from: Spot;
  spots: Spot[];
  /** The next two pages begin here, even if there is room for more on these. */
  stop?: Mark;
}

/** Characters on two pages, more or less. */
const SPAN = { 'zh-CN': 700, en: 1900 };

/** The last left-hand page of a book. */
export const lastPage = ({ id, lang }: Book) => 2 * Math.ceil(lengths[id].reduce((a, b) => a + b, 0) / SPAN[lang]);

/** How much paper lies on the left. Printed page numbers change with the type size. */
export function fractionRead(id: string, { part, at }: Spot): number {
  const parts = lengths[id];
  return (parts.slice(0, part).reduce((sum, n) => sum + n, at)) / parts.reduce((sum, n) => sum + n, 0);
}

/** The part that holds a page, and how far into it the page begins. */
export function find({ id, lang }: Book, page: number): { part: number; at: number } {
  let at = (page / 2 - 1) * SPAN[lang];
  let part = 0;
  while (at >= lengths[id][part] && part < lengths[id].length - 1) at -= lengths[id][part++];
  return { part, at };
}

/** From `at` on, or from close by, where a reader can begin: at a heading, a paragraph, a stanza or at least a sentence. */
export function begin(text: string, at: number, lang: Book['lang']): number {
  const span = SPAN[lang];
  const lines = text.trimEnd().split('\n');
  // Enough has to follow to fill both pages.
  let rest = Math.max(0, Math.min(at, text.length - span * 1.15));
  let i = 0;
  while (rest > lines[i].length && i < lines.length - 1) rest -= lines[i++].length + 1;

  let head = i;
  let above = rest;
  while (head > 0 && !lines[head].startsWith('#')) above += lines[--head].length + 1;
  while (head > 0 && lines[head - 1].startsWith('#')) head--;
  const verse = lines[i].startsWith('> ');
  let into = 0;
  if (above <= span * (verse ? 0.6 : 0.35)) i = head;
  else if (verse) {
    const verses = lines[i].slice(2).split('|');
    into = 2;
    while (verses.length > 4 && rest > verses[0].length) {
      const past = verses.shift()!.length + 1;
      rest -= past;
      into += past;
    }
  } else if (lines[i].length > span * 0.35 && rest > span * 0.18) {
    const stop = lang === 'en' ? /[.!?][”’)]*_? +(?=[_“‘(]*[A-Z])/g : /[。！？；][”’）]*/g;
    stop.lastIndex = rest;
    const end = stop.exec(lines[i]) ? stop.lastIndex : lines[i].length;
    if (lines[i].length - end > 40) into = end;
    else if (i < lines.length - 1) i++;
  }
  return lines.slice(0, i).reduce((sum, l) => sum + l.length + 1, into);
}

const fetched = new Map<string, Promise<string>>();
function fetchPart(id: string, part: number): Promise<string> {
  const name = `${id}.${part}`;
  const text = fetched.get(name) ?? fetch(`${import.meta.env.BASE_URL}books/${name}.txt`).then((answer) => {
    if (!answer.ok) throw new Error(`${name}: ${answer.status}`);
    return answer.text();
  });
  fetched.set(name, text);
  // Another time it may arrive.
  text.catch(() => fetched.delete(name));
  return text;
}

/** The parts of a book, by number; those that are not needed are left out. */
export type Parts = readonly (string | undefined)[];
/** Load what is needed to show what stands at a spot of a book; or `about` it, to turn a leaf from there either way. */
export async function gather({ id, lang }: Book, { part, at }: Spot, about = false): Promise<Parts> {
  const left = lengths[id][part] - at;
  const numbers = [part];
  if (left < SPAN[lang] * (about ? 7 : 4) && part + 1 < lengths[id].length) numbers.push(part + 1);
  if (about && part && at < SPAN[lang] * 6) numbers.push(part - 1);
  const parts: string[] = [];
  await Promise.all(numbers.map(async (n) => { parts[n] = await fetchPart(id, n); }));
  return parts;
}

const HERE = /^(?:#~? )/;
/** What is to be read from a spot on, to the letter: what stands before it is on other pages. `until`: where the pages after these begin. */
export function onward({ id, lang }: Pick<Book, 'id' | 'lang'>, parts: Parts, from: Spot, until?: Spot): Omit<Place, 'page'> {
  let chapter = '';
  let continued = false;
  let first: Spot | undefined;
  let stop: Mark | undefined;
  let size = 0;
  const lines: string[] = [];
  const spots: Spot[] = [];
  for (let { part } = from; part < (lengths[id]?.length ?? 1) && size <= SPAN[lang] * 3; part++) {
    const text = parts[part];
    if (text === undefined) throw new Error(`${id}.${part} is needed`);
    let at = 0;
    for (const line of text.trimEnd().split('\n')) {
      const into = part === from.part ? Math.max(0, from.at - at) : 0;
      // The chapter these pages begin in stands above them.
      if (HERE.test(line) && (!lines.length || !chapter)) chapter = line.replace(HERE, '');
      if (into < line.length && !line.startsWith('#~ ')) {
        const verse = line.startsWith('> ');
        const cut = into > (verse ? 2 : 0) ? into : 0;
        // Italics may have begun before.
        const before = cut ? (verse ? '> ' : '') + (line.slice(0, cut).split('_').length % 2 ? '' : '_') : '';
        if (cut && !verse) continued = true;
        first ??= { part, at: at + cut };
        const spot = { part, at: at + cut - before.length };
        if (until && !stop && (part > until.part || (part === until.part && until.at < at + line.length))) stop = { line: lines.length, at: Math.max(0, until.at - spot.at) };
        lines.push(before + line.slice(cut));
        spots.push(spot);
        size += line.length - cut;
        if (size > SPAN[lang] * 3) break;
      }
      at += line.length + 1;
    }
  }
  return { chapter, lines, continued, from: first ?? from, spots, ...(stop && { stop }) };
}

/** Open a book at a page, or where one can begin close by. */
export async function read(book: Book, page: number): Promise<Place> {
  const { part, at } = find(book, page);
  const from = { part, at: begin(await fetchPart(book.id, part), at, book.lang) };
  return { ...onward(book, await gather(book, from), from), page };
}

/** Words that end in a stop without ending a sentence. */
const SHORT = /(?:^|\s)[(“‘]*(?:Mr|Mrs|Ms|Dr|St|Esq|Messrs|Rev|Capt|Col|Prof|No|Nos|vol|p|pp|c|cf|i\.e|e\.g|viz|[A-Z])\.[”’)]*\s*$/;

/** Some lines from two pages that can stand by themselves; `luck`, from 0 to 1, says which. `legible`: what there is room for on these pages, without spaces. */
export function quote({ lines, continued }: Pick<Place, 'lines' | 'continued'>, lang: Book['lang'], luck: number, legible: string): string | null {
  const [least, most] = lang === 'en' ? [45, 190] : [12, 56];
  const found: string[] = [];
  lines.forEach((line, n) => {
    if (/^[#@]/.test(line)) return;
    if (line.startsWith('> ')) {
      const verses = line.slice(2).replace(/_/g, '').split('|').map((v) => v.trim());
      for (let i = 0; i + 1 < verses.length; i += 2) found.push(`${verses[i]}\n${verses[i + 1]}`);
      return;
    }
    const parts = line.replace(/_/g, '').match(lang === 'en' ? /.+?(?:[.!?]+[”’)]*(?=\s|$)|$)\s*/g : /.+?(?:[。！？]+[”’」』）]*|$)/g) ?? [];
    const sentences: string[] = [];
    for (const part of parts) {
      if (sentences.length && SHORT.test(sentences.at(-1)!)) sentences.push(sentences.pop()! + part);
      else sentences.push(part);
    }
    if (!n && continued) sentences.shift();
    sentences.forEach((first, i) => {
      let words = first;
      while (words.length < least && ++i < sentences.length) words += sentences[i];
      found.push(words.trim());
    });
  });
  const whole = found.filter((words) => {
    const count = (c: string) => words.split(c).length;
    return words.length >= Math.min(least, 10) && words.length <= most && legible.includes(words.replace(/\s/g, '')) && count('“') === count('”') && count('「') === count('」') && count('（') === count('）') && count('(') === count(')')
      && /^[“‘「『（(]*[\p{Lu}\p{Lo}]/u.test(words) && /[\p{Lo}。！？.!?”’」』;；：:,，—-]$/u.test(words);
  });
  return whole[Math.min(Math.floor(luck * whole.length), whole.length - 1)] ?? null;
}
