/*
 * Reads highlights and thoughts brought along from 微信读书 (WeRead). Nothing here
 * touches the network or the page: text goes in, books with their marks come out.
 *
 * Understood are
 * - the notes the app itself copies or exports;
 * - Markdown made by common export tools;
 * - answers of the WeRead agent gateway saved as JSON, one or many together:
 *   /book/bookmarklist, /review/list/mine, /user/notebooks, /shelf/sync, /book/info;
 * - a bare list of 《书名》 and authors.
 */

/** A highlight, a thought, or a thought about a highlight. */
export interface Mark {
  chapter: string;
  text: string;
  note: string;
  /** Day the thought was written, as 2024/3/9; may be empty. */
  date: string;
}
export interface Notebook { book: string; author: string; marks: Mark[] }
/** A file or a pasted text. */
export interface Source { name: string; text: string }

const squeeze = (s: string) => s.replace(/\s+/g, '');
/** Without leftovers of pictures and footnotes, or the gap a missing picture leaves between Chinese words. */
const tidy = (s: string) =>
  s.replace(/\[插图\]|\[\d{1,3}\]/g, '')
    .replace(/[\u200b\ufeff\ufffc]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/([一-鿿，。、；：？！”’）》]) (?=[一-鿿“‘（《])/g, '$1')
    .trim();

/** Join parts of the same book, and a line with the thought about it. Books without marks only stay if `empty`. */
function finish(books: Notebook[], empty = false): Notebook[] {
  const out = new Map<string, Notebook>();
  const seen = new Map<Notebook, Map<string, Mark[]>>();
  for (const b of books) {
    const name = `${squeeze(b.book)}|${squeeze(b.author)}`;
    const into = out.get(name) ?? { book: tidy(b.book), author: tidy(b.author), marks: [] };
    out.set(name, into);
    const lines = seen.get(into) ?? new Map<string, Mark[]>();
    seen.set(into, lines);
    for (const raw of b.marks) {
      const m = { chapter: raw.chapter.replace(/\s+/g, ' ').trim(), text: tidy(raw.text), note: tidy(raw.note), date: raw.date };
      if (!m.text && !m.note) continue;
      // A line both underlined and commented on is listed twice. The same words in another chapter are another mark.
      const line = squeeze(m.text);
      const twin = line && lines.get(line)?.find((t) => t.chapter === m.chapter || !t.chapter || !m.chapter);
      if (!twin) {
        into.marks.push(m);
        if (line) lines.set(line, [...(lines.get(line) ?? []), m]);
        continue;
      }
      twin.chapter ||= m.chapter;
      if (m.note && !twin.note.includes(m.note)) {
        twin.note = twin.note ? `${twin.note} ${m.note}` : m.note;
        twin.date ||= m.date;
      }
    }
  }
  return [...out.values()].filter((b) => b.book && (empty || b.marks.length));
}

/* ---------- The app's own export ---------- */

const COUNT = /^(\d+)\s*(?:个|条)笔记$/;
const THOUGHT = /^◆?\s*(\d{4}[/.-]\d{1,2}[/.-]\d{1,2})\s*发表想法\s*(.*)$/;

/** 《书名》, author, N个笔记, then chapters and ◆ entries. */
function fromApp(source: string): Notebook[] {
  const lines = source.split('\n').map((l) => l.trim());
  const next = (i: number) => lines.slice(i + 1).find(Boolean) ?? '';
  // Pasting through another app often drops the empty lines, and with them a clue.
  const airy = lines.some((l, i) => l.startsWith('◆') && i > 0 && !lines[i - 1]);
  const books: Notebook[] = [];
  let book: Notebook | null = null;
  let mark: Mark | null = null;
  let into: 'text' | 'note' = 'text';
  let chapter = '';
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line || line === '∨') continue;
    const title = /^《(.+)》$/.exec(line);
    if (title) {
      const ahead: string[] = [];
      for (let k = i + 1; k < lines.length && ahead.length < 3; k++) if (lines[k]) ahead.push(lines[k]);
      const at = ahead.findIndex((l) => COUNT.test(l));
      if (at >= 0) {
        book = { book: title[1], author: ahead.slice(0, at).join(' '), marks: [] };
        books.push(book);
        mark = null;
        chapter = '';
        while (!COUNT.test(lines[i])) i++;
        continue;
      }
    }
    if (/^[-—–\s]*来自微信读书/.test(line)) {
      book = null;
      mark = null;
      continue;
    }
    if (!book) continue;
    const begin = (first: string, where: 'text' | 'note', date = '') => {
      mark = { chapter, text: '', note: '', date };
      mark[where] = first;
      into = where;
      book!.marks.push(mark);
    };
    const thought = THOUGHT.exec(line);
    if (thought) { begin(thought[2], 'note', thought[1].replace(/[.-]/g, '/')); continue; }
    if (line.startsWith('◆')) { begin(line.slice(1).trim(), 'text'); continue; }
    const origin = /^原文\s*[:：]\s*(.*)$/.exec(line);
    if (origin && mark) { into = 'text'; (mark as Mark).text = origin[1]; continue; }
    if (/^[★☆]+$/.test(line)) continue;
    const heading = line.length <= 48 && !/[。！？；…，]”?$/.test(line) && next(i).startsWith('◆') && (!airy || !lines[i - 1]);
    if (line === '点评') { chapter = '点评'; begin('', 'note'); continue; }
    if (!mark || heading) { chapter = line; mark = null; continue; }
    const open: Mark = mark;
    open[into] = open[into] ? `${open[into]} ${line}` : line;
  }
  return finish(books);
}

/* ---------- Markdown ---------- */

const bare = (value: string) => value.trim().replace(/^(["'])(.*)\1$/, '$2').replace(/^《|》$/g, '');

/** Title and author from the block between two `---` lines. */
function frontMatter(head: string): { book: string; author: string } {
  const field = (names: string) => new RegExp(`^\\s*(?:${names})\\s*[:：][ \\t]*(\\S.*)$`, 'im').exec(head)?.[1] ?? '';
  const list = /^\s*(?:authors|author|作者)\s*:\s*\n((?:\s*-\s*.+\n?)+)/im.exec(head)?.[1] ?? '';
  const authors = [...list.matchAll(/-\s*(.+)/g)].map((m) => bare(m[1])).join('、');
  return { book: bare(field('书名|title|bookName')), author: authors || bare(field('作者|author')) };
}

/** Quotes are highlights; 💭, 想法： or Note: marks a thought about the one before. */
function fromMarkdown(source: string, name: string): Notebook[] {
  const head = /^\s*---[ \t]*\n([\s\S]*?)\n---[ \t]*(?:\n|$)/.exec(source);
  const book: Notebook = { ...(head ? frontMatter(head[1]) : { book: '', author: '' }), marks: [] };
  const ownNotes = !!head && head[1].includes('weread.qq.com'); // one kind of Markdown export keeps the address of the book
  const SECTIONS = /^(元数据|高亮划线|划线|读书笔记|笔记|本书评论|书评|划线评论|章节评论|正文|目录|想法)$/;
  let chapter = '';
  let aside = false;
  let mark: Mark | null = null;
  let quoting = false;
  let noting = false; // inside a thought set in italics over several lines
  const think = (text: string) => {
    if (!mark) book.marks.push((mark = { chapter, text: '', note: '', date: '' }));
    const m: Mark = mark;
    m.note = m.note ? `${m.note} ${text}` : text;
  };
  for (const raw of source.slice(head?.[0].length ?? 0).split('\n')) {
    const line = raw.replace(/\s+\^[\w-]+\s*$/, '').trimEnd();
    const plain = (s: string) => s.replace(/\\([\\`*_{}[\]()#+\-.!|<>~])/g, '$1');
    if (noting) {
      noting = !/[^\\][_*]$/.test(line);
      think(plain(line.replace(/(?<!\\)[_*]$/, '')));
      continue;
    }
    const field = /^[>\s-]*(书名|title|bookName|作者|author)\s*[:：]\s*(.+?)\s*$/i.exec(line);
    if (field) {
      if (/^(作者|author)$/i.test(field[1])) book.author ||= bare(field[2]);
      else book.book ||= bare(field[2]);
      continue;
    }
    const title = /^(#+)\s+(.+)$/.exec(line);
    if (title) {
      const text = plain(title[2].trim());
      quoting = false;
      mark = null;
      if (SECTIONS.test(text)) aside = text === '元数据' || text === '目录';
      else if (title[1].length === 1 && !book.book) book.book = text.replace(/^《(.+)》.*$/, '$1');
      else { chapter = text; aside = false; }
      continue;
    }
    if (aside || !line.trim()) { quoting = false; continue; }
    if (/⏱|^\s*[>-]*\s*\[!/.test(line) || /^-{3,}$/.test(line.trim())) continue;
    const aloud = /^([_*])Note:\s*(.*)$/.exec(line);
    if (aloud) {
      noting = !(aloud[2].endsWith(aloud[1]) && !aloud[2].endsWith(`\\${aloud[1]}`));
      think(plain(noting ? aloud[2] : aloud[2].slice(0, -1)));
      quoting = false;
      continue;
    }
    const thought = /^[>\s*-]*(?:💭|想法\s*[:：]|笔记\s*[:：])\s*(.+)$/.exec(line);
    if (thought) { think(plain(thought[1])); quoting = false; continue; }
    const quote = /^\s*(>|[-*+]|\d+\.)\s*(.*)$/.exec(line);
    if (!quote) { quoting = false; continue; }
    let text = plain(quote[2].replace(/^📌\s*/, '').trim());
    if (ownNotes) text = text.replace(/ \((?:chapter \d+(?: · [\d-]+)?|\d+-\d+)\)$/, '').replace(/^WeRead note$/, '');
    if (!text && !ownNotes) continue;
    if (quoting && quote[1] === '>' && mark && !quote[2].startsWith('📌')) {
      const m: Mark = mark;
      m.text += ` ${text}`;
      continue;
    }
    book.marks.push((mark = { chapter, text, note: '', date: '' }));
    quoting = quote[1] === '>';
  }
  book.book ||= name.replace(/\.\w+$/, '').replace(/^《(.+)》.*$/, '$1');
  return finish([book]);
}

/* ---------- Saved answers of the WeRead agent gateway ---------- */

type Json = Record<string, unknown>;
const isObject = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v);
const words = (...values: unknown[]): string => {
  for (const v of values) {
    if (typeof v === 'string' && v.trim()) return v.trim();
    if (Array.isArray(v)) { const all = v.filter((x) => typeof x === 'string' && x.trim()); if (all.length) return all.join('、'); }
  }
  return '';
};
const idOf = (...values: unknown[]): string => {
  for (const v of values) if ((typeof v === 'string' && v) || typeof v === 'number') return String(v);
  return '';
};
const amount = (...values: unknown[]): number => {
  for (const v of values) if ((typeof v === 'number' || (typeof v === 'string' && v.trim())) && Number.isFinite(Number(v))) return Number(v);
  return NaN;
};
/** Seconds since 1970, or a written date. */
const dayOf = (v: unknown): string => {
  const seconds = amount(v);
  if (seconds > 0) {
    const d = new Date(seconds * 1000);
    return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`;
  }
  return /^\d{4}[-/.]\d{1,2}[-/.]\d{1,2}/.exec(typeof v === 'string' ? v.trim() : '')?.[0].replace(/[-.]/g, '/').replace(/\/0/g, '/') ?? '';
};

interface Entry { id: string; uid: string; chapter: string; order: number; start: number; text: string; note: string; date: string }

/**
 * Highlights, thoughts, chapters and titles arrive in separate answers that only share
 * ids, so everything is collected first and put together afterwards.
 */
function fromJson(answers: { name: string; data: unknown }[]): Notebook[] {
  const names = new Map<string, { book: string; author: string }>();
  const recent = new Map<string, number>();
  const secret = new Set<string>();
  const chapters = new Map<string, { title: string; order: number }>();
  const entries: Entry[] = [];

  const called = (id: string, o: Json) => {
    const source = isObject(o.source) ? o.source : {};
    const book = words(o.title, source.title);
    if (!id || !book) return;
    names.set(id, { book, author: words(o.author, o.authors, source.authors) || names.get(id)?.author || '' });
  };
  const enter = (id: string, o: Json, inner: Json, text: string, note: string) => {
    entries.push({
      id: idOf(inner.bookId, inner.book_id, o.bookId, o.book_id, id),
      uid: idOf(o.chapterUid, o.chapter_uid, inner.chapterUid, inner.chapter_uid),
      chapter: words(o.chapterName, o.chapter_name, inner.chapterName, inner.chapter_name, o.chapterTitle, inner.chapterTitle, o.chapter),
      order: amount(o.chapterIdx, o.chapter_index, inner.chapterIdx, inner.chapter_index),
      start: parseInt(words(o.range, inner.range), 10),
      text, note,
      date: note ? dayOf(o.createTime ?? o.create_time ?? inner.createTime ?? o.created_at) : '',
    });
  };
  const visit = (node: unknown, id: string, key: string, depth: number): void => {
    if (depth > 12) return;
    if (Array.isArray(node)) { for (const item of node) visit(item, id, key, depth + 1); return; }
    if (!isObject(node)) return;
    const book = isObject(node.book) ? node.book : {};
    const own = idOf(node.bookId, node.book_id, book.bookId, book.book_id);
    const at = own || id;

    const underlined = words(node.markText, node.mark_text);
    if (underlined) { enter(at, node, node, underlined, ''); return; }
    const review = isObject(node.review) ? node.review : node;
    const content = words(review.content);
    if (content && (review !== node || 'reviewId' in node || 'abstract' in node)) {
      enter(at, node, review, words(node.abstract, review.abstract), content);
      if (isObject(review.book)) called(idOf(review.book.bookId, review.bookId, at), review.book);
      return;
    }
    if (own || key === 'book' || key === 'bookInfo') {
      called(at, node);
      const time = amount(node.readUpdateTime, node.sort);
      if (time) recent.set(at, Math.max(time, recent.get(at) ?? 0));
      if (Number(node.secret) === 1) secret.add(at);
    }
    for (const [name, value] of Object.entries(node)) {
      if (name === 'chapters' && Array.isArray(value)) {
        value.forEach((c, i) => {
          if (!isObject(c)) return;
          const uid = idOf(c.chapterUid, c.chapter_uid, c.uid);
          const order = amount(c.chapterIdx, c.chapter_index);
          if (uid) chapters.set(`${idOf(c.bookId, c.book_id, at)}|${uid}`, { title: words(c.title), order: Number.isNaN(order) ? i : order });
        });
      } else if (name === 'entries' && Array.isArray(value)) {
        // An export already put together: one book with all its entries.
        for (const e of value) if (isObject(e)) enter(at, e, e, words(e.text).replace(/^WeRead note$/, ''), words(e.note));
      } else visit(value, at, name, depth + 1);
    }
  };
  for (const { name, data } of answers) {
    const before = entries.length;
    visit(data, '', '', 0);
    // An answer about a single book need not say which one: the file name has to do.
    const stray = entries.slice(before).filter((e) => !e.id);
    if (!stray.length) continue;
    const id = `file:${name}`;
    for (const e of stray) e.id = id;
    for (const [k, c] of [...chapters]) if (k.startsWith('|')) { chapters.set(`${id}${k}`, c); chapters.delete(k); }
    if (names.size !== 1) called(id, { title: name.replace(/\.\w+$/, '') });
    else names.set(id, [...names.values()][0]);
  }

  const marks = new Map<string, (Entry & { n: number })[]>();
  entries.forEach((e, n) => {
    const known = chapters.get(`${e.id}|${e.uid}`);
    const order = known?.order ?? e.order;
    const line = { ...e, n, chapter: known?.title || e.chapter, order: Number.isNaN(order) ? Infinity : order, start: Number.isNaN(e.start) ? Infinity : e.start };
    marks.set(e.id, [...(marks.get(e.id) ?? []), line]);
  });
  const by = (a: number, b: number) => (a === b ? 0 : a < b ? -1 : 1);
  return finish(
    [...names].filter(([id]) => marks.has(id) || !secret.has(id)) // read in private: not on show
      .sort(([a], [b]) => by(+!marks.has(a), +!marks.has(b)) || by(recent.get(b) ?? 0, recent.get(a) ?? 0))
      .map(([id, name]) => ({
        ...name,
        marks: (marks.get(id) ?? [])
          .sort((a, b) => by(a.order, b.order) || by(a.start, b.start) || a.n - b.n)
          .map(({ chapter, text, note, date }) => ({ chapter, text, note, date })),
      })),
    true,
  );
}

/* ---------- */

function readText(source: string, name: string): Notebook[] {
  const text = source.replace(/\r\n?/g, '\n').replace(/\u00a0/g, ' ');
  if (/^\s*◆/m.test(text) || /^\s*\d+\s*(个|条)笔记\s*$/m.test(text)) return fromApp(text);
  if (/^\s*(>|[-*+]\s|#)/m.test(text)) return fromMarkdown(text, name);
  // A bare list of books being read: 《书名》 and perhaps the author, one to a line.
  const rows = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const listed = rows.map((l) => /^(?:\d+[.、]\s*)?《([^》]+)》\s*[-—·/,，]*\s*(.{0,40})$/.exec(l));
  if (!rows.length || !listed.every((m) => m !== null)) return [];
  return finish(listed.map((m) => ({ book: m[1], author: m[2], marks: [] })), true);
}

const asJson = (text: string): unknown => {
  if (!/^\s*[[{]/.test(text)) return undefined;
  try { return JSON.parse(text); } catch { return undefined; }
};

/** Everything found in the sources, and the names of those that held nothing. */
export function readNotes(sources: Source[]): { books: Notebook[]; lost: string[] } {
  const answers: { name: string; data: unknown }[] = [];
  const lost: string[] = [];
  let books: Notebook[] = [];
  for (const { name, text } of sources) {
    const data = asJson(text.replace(/^\ufeff/, ''));
    if (data !== undefined) { answers.push({ name, data }); continue; }
    const found = readText(text, name);
    if (found.length) books = merge(books, found);
    else lost.push(name);
  }
  if (answers.length) {
    const found = fromJson(answers);
    if (found.length) books = merge(books, found);
    else lost.push(...answers.map((a) => a.name));
  }
  return { books, lost };
}

const key = (b: Notebook) => `${squeeze(b.book)}|${squeeze(b.author)}`;

/** One set of books: what comes in again replaces what was there. */
export function merge(old: Notebook[], more: Notebook[]): Notebook[] {
  const had = new Map(old.map((b) => [key(b), b]));
  const fresh = new Map(more.map((b) => [key(b), b.marks.length ? b : (had.get(key(b)) ?? b)]));
  return [...fresh.values(), ...old.filter((b) => !fresh.has(key(b)))];
}

/**
 * As many of the books as there is room for, in the same order. Those of the `old` ones with
 * something marked in them always stay, for that may be nowhere else; then come others with
 * marks, and last bare titles.
 */
export function fit(all: Notebook[], old: Notebook[], room: number): Notebook[] {
  const had = new Set(old.filter((b) => b.marks.length).map(key));
  const worth = (b: Notebook) => (!b.marks.length ? 0 : had.has(key(b)) ? 2 : 1);
  const chosen = new Set([...all].sort((a, b) => worth(b) - worth(a)).slice(0, room));
  return all.filter((b) => chosen.has(b));
}

/** A file as text. Windows still makes files in GB encodings. */
export async function readFile(file: Blob): Promise<string> {
  const bytes = await file.arrayBuffer();
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('gb18030').decode(bytes);
  }
}
