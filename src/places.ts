import { lengths } from './lengths';
import type { Book } from './library';

/*
 * Opens a book anywhere. A text comes in parts of some twenty pages, of which only one is
 * loaded. In each part a line is a paragraph; a mark in front tells what else it is:
 * `# ` a chapter, `#~ ` a chapter that goes on from the part before, `## ` a section,
 * `@ ` an author or a source, and `> ` a stanza, its verses kept apart by bars.
 */

/** Where a book lies open. */
export interface Place {
  chapter: string;
  /** Number on the left-hand page: even, as in any book. */
  page: number;
  /** What is to be read from there on; more than fits on two pages. */
  lines: string[];
  /** The first line begins in the middle of a paragraph. */
  continued: boolean;
}

/** Characters on two pages, more or less. */
const SPAN = { 'zh-CN': 700, en: 1900 };

/** The last left-hand page of a book. */
export const lastPage = ({ id, lang }: Book) => 2 * Math.ceil(lengths[id].reduce((a, b) => a + b, 0) / SPAN[lang]);

/** The part that holds a page, and how far into it the page begins. */
export function find({ id, lang }: Book, page: number): { part: number; at: number } {
  let at = (page / 2 - 1) * SPAN[lang];
  let part = 0;
  while (at >= lengths[id][part] && part < lengths[id].length - 1) at -= lengths[id][part++];
  return { part, at };
}

/** From `at` on, or from close by, where a reader can begin: at a heading, a paragraph, a stanza or at least a sentence. */
export function begin(text: string, at: number, lang: Book['lang']): Omit<Place, 'page'> {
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
  let first = '';
  if (above <= span * (verse ? 0.6 : 0.35)) i = head;
  else if (verse) {
    const verses = lines[i].slice(2).split('|');
    while (verses.length > 4 && rest > verses[0].length) rest -= verses.shift()!.length + 1;
    first = `> ${verses.join('|')}`;
  } else if (lines[i].length > span * 0.35 && rest > span * 0.18) {
    const stop = lang === 'en' ? /[.!?][”’)]*_? +(?=[_“‘(]*[A-Z])/g : /[。！？；][”’）]*/g;
    stop.lastIndex = rest;
    const end = stop.exec(lines[i]) ? stop.lastIndex : lines[i].length;
    if (lines[i].length - end > 40) {
      // Italics may have begun before.
      first = (lines[i].slice(0, end).split('_').length % 2 ? '' : '_') + lines[i].slice(end);
    } else if (i < lines.length - 1) i++;
  }

  const chapter = lines.slice(0, i + 1).filter((l) => /^#~? /.test(l)).pop() ?? '';
  const onward = lines.slice(i);
  if (first) onward[0] = first;
  let size = 0;
  const enough = onward.findIndex((l) => (size += l.length) > span * 3) + 1 || onward.length;
  return {
    chapter: chapter.replace(/^#~? /, ''),
    lines: onward.slice(0, enough).filter((l) => !l.startsWith('#~ ')),
    continued: !!first && !verse,
  };
}

/** Load what stands on a page of a book. */
export async function read(book: Book, page: number): Promise<Place> {
  const { part, at } = find(book, page);
  const answer = await fetch(`${import.meta.env.BASE_URL}books/${book.id}.${part}.txt`);
  if (!answer.ok) throw new Error(`${book.id}.${part}: ${answer.status}`);
  return { ...begin(await answer.text(), at, book.lang), page };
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
