import { merge, type Notebook } from './notebooks';
import { type Passage, passages } from './passages';

/** Most books that lie on the desk at once, the open one included. */
export const ROOM = 5;
/** Most books of the reader's own; two rows of a bookcase. */
export const SHELF = 40;

const DESK = 'stillpage-desk';
const NOTES = 'stillpage-notes';

/** Each book once. */
const books = passages.filter((p, i) => passages.findIndex((q) => q.book === p.book) === i);

/** Every book has its day before the first comes round again, neighbours on the shelf well apart. */
const daily = (() => {
  const n = books.length;
  const divisor = (a: number, b: number): number => (b ? divisor(b, a % b) : a);
  let stride = Math.round(n * 0.38);
  while (divisor(stride, n) > 1) stride++;
  return (day: number) => books[(((day * stride) % n) + n) % n].id;
})();

const hash = (text: string) => {
  let h = 7;
  for (const c of text) h = (h * 31 + c.codePointAt(0)!) >>> 0;
  return h;
};
const CLOTH = ['#2b3f52', '#5b2a26', '#2f4a3c', '#5c4526', '#463353', '#1f4650', '#6a3a2a', '#39422a', '#33375a', '#5a2f3c'];

export const ownId = (b: Notebook) => `me:${hash(`${b.book}|${b.author}`).toString(36)}`;
const asPassage = (b: Notebook): Passage => ({
  id: ownId(b),
  lang: /[一-鿿]/.test(b.book) ? 'zh-CN' : 'en',
  book: b.book,
  author: b.author,
  heading: '我的划线',
  page: 0,
  cloth: CLOTH[hash(b.book) % CLOTH.length],
  source: '',
  paragraphs: [],
  marks: b.marks,
});

/** Local calendar day, counted from 1970. */
export const dayOf = (now: Date) => Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86_400_000);

/**
 * Which books lie on the desk, and the reader's own ones. A book of the day lies open
 * every morning; what the reader changes stays until the day is over. Everything is
 * kept in this browser and nowhere else.
 */
export class Desk {
  /** Books that can be taken from the shelves. */
  readonly books = books;
  /** The reader's own. */
  mine: Passage[] = [];
  /** What lies on the desk now, the open book first. */
  ids: string[];
  /** Whether this page may keep anything at all. */
  readonly lasting: boolean;
  private notebooks: Notebook[];

  constructor(private readonly store: Storage | null, private readonly day: number, private readonly wanted: string | null = null) {
    this.lasting = this.keep('stillpage-try', 1);
    if (this.lasting) store!.removeItem('stillpage-try');
    this.notebooks = this.stored();
    this.mine = this.notebooks.map(asPassage);

    const kept = this.read(DESK) as { day?: number; books?: unknown } | null;
    const ids = Array.isArray(kept?.books) ? (kept.books as unknown[]).filter((id): id is string => typeof id === 'string') : [];
    const sound = kept?.day === day && ids.length >= 3 && ids.length <= ROOM && new Set(ids).size === ids.length && ids.every((id) => this.has(id));
    this.ids = sound ? ids : this.usual();
    // A passage asked for by address opens, whatever was on the desk.
    const asked = passages.find((p) => p.id === wanted);
    if (asked) this.open(books.find((p) => p.book === asked.book)!.id);
  }

  /** Today's book, then yesterday's and the day before's, or one of the reader's own. */
  usual(): string[] {
    const own = this.mine.length ? this.mine[this.day % this.mine.length].id : null;
    return [daily(this.day), own ?? daily(this.day - 1), daily(this.day - (own ? 1 : 2))];
  }

  has(id: string): boolean {
    return [...books, ...this.mine].some((p) => p.id === id);
  }

  /** The place where a book opens today. */
  passage(id: string): Passage {
    const own = this.mine.find((p) => p.id === id);
    if (own) return own;
    const { book } = books.find((p) => p.id === id)!;
    const places = passages.filter((p) => p.book === book);
    return places.find((p) => p.id === this.wanted) ?? places[this.day % places.length];
  }

  /** Lay a book open on the desk; answers with the ones that have to go back to their shelves. */
  open(id: string): string[] {
    const all = [id, ...this.ids.filter((x) => x !== id)];
    this.ids = all.slice(0, ROOM);
    return all.slice(ROOM);
  }

  save(): void {
    this.keep(DESK, { day: this.day, books: this.ids });
  }

  /** Put the reader's books on their shelf, `show` open on the desk. `left`: how many found no place. */
  shelve(more: Notebook[], show: string | null): { left: number; saved: boolean } {
    // Another tab may have brought some in since this one was opened.
    const all = merge(this.lasting ? this.stored() : this.notebooks, more);
    return { left: Math.max(0, all.length - SHELF), saved: this.replace(all.slice(0, SHELF), show) };
  }

  /** Take the reader's books away again, along with everything kept of them. */
  clear(): void {
    this.replace([], null);
  }

  private replace(notebooks: Notebook[], show: string | null): boolean {
    this.notebooks = notebooks;
    this.mine = notebooks.map(asPassage);
    const saved = notebooks.length ? this.keep(NOTES, notebooks) : this.drop(NOTES);
    this.ids = this.ids.filter((id) => this.has(id));
    if (show && this.has(show)) this.open(show);
    for (const id of this.usual()) if (this.ids.length < 3 && !this.ids.includes(id)) this.ids.push(id);
    this.save();
    return saved;
  }

  private stored(): Notebook[] {
    const kept = this.read(NOTES);
    if (!Array.isArray(kept)) return [];
    return (kept as Notebook[]).filter((b) => typeof b?.book === 'string' && typeof b.author === 'string' && Array.isArray(b.marks)).slice(0, SHELF);
  }

  private read(key: string): unknown {
    try {
      return JSON.parse(this.store?.getItem(key) ?? 'null');
    } catch {
      return null;
    }
  }

  private keep(key: string, value: unknown): boolean {
    try {
      this.store!.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      return false; // storage is full, or forbidden here
    }
  }

  private drop(key: string): boolean {
    try {
      this.store!.removeItem(key);
      return true;
    } catch {
      return false;
    }
  }
}
