import { type Lang, lang, tagOf, tr } from './i18n';
import { type Book, library } from './library';
import { fit, type Mark, merge, type Notebook } from './notebooks';

/** Most books that lie on the desk at once, the open one included. */
export const ROOM = 5;
/** Most books of the reader's own; two rows of a bookcase. */
export const SHELF = 40;

/** What the reader marked and thought, in all their books: a notebook that lies beside the others. */
export const NOTEBOOK: Book = { id: 'notebook', lang: tagOf(lang), book: tr('读书笔记', 'Reading Notes'), author: '', cloth: '#22262c', source: '' };

const DESK = 'stillpage-desk';
const NOTES = 'stillpage-notes';
const BOTH = 'stillpage-both';

/** A book of the reader's own. There is no text of it, only what they marked. */
export interface Own extends Book { marks: Mark[] }

/** Every one of these books has its day before the first comes round again, neighbours on the shelf well apart. */
function daily(books: Book[], day: number): string {
  const n = books.length;
  const divisor = (a: number, b: number): number => (b ? divisor(b, a % b) : a);
  let stride = Math.round(n * 0.38);
  while (divisor(stride, n) > 1) stride++;
  return books[(((day * stride) % n) + n) % n].id;
}

const hash = (text: string) => {
  let h = 7;
  for (const c of text) h = (h * 31 + c.codePointAt(0)!) >>> 0;
  return h;
};
const CLOTH = ['#2b3f52', '#5b2a26', '#2f4a3c', '#5c4526', '#463353', '#1f4650', '#6a3a2a', '#39422a', '#33375a', '#5a2f3c'];

export const ownId = (b: Notebook) => `me:${hash(`${b.book}|${b.author}`).toString(36)}`;
const asBook = (b: Notebook): Own => ({
  id: ownId(b),
  lang: /[一-鿿]/.test(b.book) ? 'zh-CN' : 'en',
  book: b.book,
  author: b.author,
  cloth: CLOTH[hash(b.book) % CLOTH.length],
  source: '',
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
  readonly books = library;
  /** The reader's own. */
  mine: Own[] = [];
  /** What lies on the desk now, the open book first. The notebook is always there once something is in it. */
  ids: string[];
  /** The book at which the notebook is to be opened; else anywhere. */
  leaf: string | null = null;
  /** Whether this page may keep anything at all. */
  readonly lasting: boolean;
  /** Whether the desk is as the reader left it today, rather than as it is every morning. */
  arranged = false;
  /** Whether books in the other language come to the reader by themselves, too. */
  private mixed: boolean;
  private notebooks: Notebook[];

  constructor(private readonly store: Storage | null, private readonly day: number, wanted: string | null = null, private readonly tongue: Lang = lang) {
    this.lasting = this.keep('stillpage-try', 1);
    if (this.lasting) store!.removeItem('stillpage-try');
    this.notebooks = this.stored();
    this.mine = this.notebooks.map(asBook);
    this.mixed = this.read(BOTH) === true;

    const kept = this.read(DESK) as { day?: number; books?: unknown } | null;
    const ids = Array.isArray(kept?.books) ? (kept.books as unknown[]).filter((id): id is string => typeof id === 'string') : [];
    const books = ids.filter((id) => id !== NOTEBOOK.id);
    const sound = kept?.day === day && books.length >= 3 && books.length <= ROOM && new Set(ids).size === ids.length && ids.every((id) => this.has(id));
    this.arranged = sound;
    this.ids = sound ? ids : this.usual();
    this.layNotebook();
    // A book asked for by address opens, whatever was on the desk.
    if (library.some((b) => b.id === wanted)) {
      this.open(wanted!);
      this.arranged = true;
    }
  }

  /** Books that come to the reader by themselves, day by day or in a bottle: those in the language of the interface, unless both are wanted. All others wait on the shelves. */
  get offered(): Book[] {
    return this.mixed ? library : library.filter((b) => b.lang === tagOf(this.tongue));
  }

  get both(): boolean {
    return this.mixed;
  }

  set both(yes: boolean) {
    this.mixed = yes;
    if (yes) this.keep(BOTH, true);
    else this.drop(BOTH);
  }

  /** Today's book, then yesterday's and the day before's. */
  usual(): string[] {
    const books = this.offered;
    return [0, 1, 2].map((ago) => daily(books, this.day - ago));
  }

  /** Lay out the usual books anew, now that others are offered; answers with those that went. What the reader arranged stays. */
  refresh(): string[] {
    if (this.arranged) return [];
    const old = this.ids;
    this.ids = this.usual();
    this.layNotebook();
    return old.filter((id) => !this.ids.includes(id));
  }

  /** Whether it can lie on the desk. */
  private has(id: string): boolean {
    return id === NOTEBOOK.id ? this.mine.some((b) => b.marks.length) : library.some((b) => b.id === id);
  }

  private layNotebook(): void {
    if (this.has(NOTEBOOK.id) && !this.ids.includes(NOTEBOOK.id)) this.ids.push(NOTEBOOK.id);
  }

  own(id: string): Own | undefined {
    return this.mine.find((b) => b.id === id);
  }

  book(id: string): Book {
    return this.own(id) ?? [...library, NOTEBOOK].find((b) => b.id === id)!;
  }

  /** Lay a book open on the desk; answers with the ones that have to go back to their shelves. */
  open(id: string): string[] {
    const all = [id, ...this.ids.filter((x) => x !== id)];
    const gone = all.filter((x) => x !== NOTEBOOK.id).slice(ROOM);
    this.ids = all.filter((x) => !gone.includes(x));
    return gone;
  }

  /** Open the notebook at one of the reader's own books; false if nothing is marked in it. */
  turnTo(id: string): boolean {
    if (!this.own(id)?.marks.length) return false;
    this.leaf = id;
    return true;
  }

  save(): void {
    this.arranged = true;
    this.keep(DESK, { day: this.day, books: this.ids });
  }

  /** Put the reader's books on their shelf, and open the notebook at `show`. `left`: how many found no place. */
  shelve(more: Notebook[], show: string | null): { left: number; saved: boolean } {
    // Another tab may have brought some in since this one was opened.
    const old = this.lasting ? this.stored() : this.notebooks;
    const all = merge(old, more);
    return { left: Math.max(0, all.length - SHELF), saved: this.replace(fit(all, old, SHELF), show) };
  }

  /** Take the reader's books away again, along with everything kept of them. */
  clear(): void {
    this.replace([], null);
  }

  private replace(notebooks: Notebook[], show: string | null): boolean {
    this.notebooks = notebooks;
    this.mine = notebooks.map(asBook);
    const saved = notebooks.length ? this.keep(NOTES, notebooks) : this.drop(NOTES);
    this.ids = this.ids.filter((id) => this.has(id));
    if (show && this.turnTo(show)) this.open(NOTEBOOK.id);
    this.layNotebook();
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
