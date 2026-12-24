import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

let vite, notebooks, library, desk, page;
before(async () => {
  vite = await createServer({
    configFile: false, appType: 'custom', logLevel: 'error',
    server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true },
  });
  const load = name => vite.ssrLoadModule(`/src/${name}.ts`);
  [notebooks, library, desk, page] = await Promise.all(['notebooks', 'passages', 'desk', 'page'].map(load));
});
after(() => vite.close());

const read = (...texts) => notebooks.readNotes(texts.map((t, i) => ({ name: `${i}.txt`, text: typeof t === 'string' ? t : JSON.stringify(t) })));
const brief = book => [book.book, book.author, ...book.marks.map(m => [m.chapter, m.text, m.note].join('|'))];

/* ---------- 微信读书 ---------- */

const EXPORT = `《菜根谭》
洪应明
4个笔记

修身

◆ 宠辱不惊，闲看庭前花开花落。

◆ 2024/03/09发表想法
常常想起这一句。
原文：宠辱不惊，闲看庭前花开花落。

应酬

◆ 路径窄处，留一步与人行。

◆ 路径窄处，留一步与人行。
-- 来自微信读书
`;

test('an export of the app becomes a book, each thought beside its line', () => {
  const { books, lost } = read(EXPORT);
  assert.deepEqual(lost, []);
  assert.deepEqual(books.map(brief), [['菜根谭', '洪应明',
    '修身|宠辱不惊，闲看庭前花开花落。|常常想起这一句。',
    '应酬|路径窄处，留一步与人行。|']]);
});

test('several exports in one text stay apart, and the same book twice is one', () => {
  const other = EXPORT.replace('菜根谭', '围炉夜话').replace('洪应明', '王永彬');
  assert.deepEqual(read(`${EXPORT}\n${other}`, EXPORT).books.map(b => [b.book, b.marks.length]), [['菜根谭', 2], ['围炉夜话', 2]]);
});

test('a list of titles is enough for books without highlights', () => {
  const { books } = read('《边城》 沈从文\n1.《瓦尔登湖》\n');
  assert.deepEqual(books.map(brief), [['边城', '沈从文'], ['瓦尔登湖', '']]);
});

const bookmarks = {
  updated: [
    { bookId: '1', chapterUid: 12, markText: '同一句话', range: '200-220' },
    { bookId: '1', chapterUid: 12, markText: '后面的话', range: '300-320' },
    { bookId: '1', chapterUid: 11, markText: '同一句话', range: '100-120' },
  ],
  chapters: [{ bookId: '1', chapterUid: 11, chapterIdx: 2, title: '第一章' }, { bookId: '1', chapterUid: 12, chapterIdx: 3, title: '第二章' }],
};
const reviews = { reviews: [{ review: { bookId: '1', abstract: '同一句话', chapterUid: 12, content: '想法', createTime: 1700000000 } }] };
const shelf = { books: [
  { bookId: '1', title: '一本书', author: '作者', secret: 0, readUpdateTime: 3 },
  { bookId: '7', title: '私密的书', author: '乙', secret: 1, readUpdateTime: 10 },
] };

test('saved answers of the WeRead interface are put together, private books left out', () => {
  const expected = ['一本书', '作者', '第一章|同一句话|', '第二章|同一句话|想法', '第二章|后面的话|'];
  assert.deepEqual(read(bookmarks, reviews, shelf).books.map(brief), [expected]);
  assert.deepEqual(read([bookmarks, reviews, shelf]).books.map(brief), [expected]);
});

test('whatever holds no book is named, not guessed at', () => {
  const { books, lost } = read('随便一段话', '{"a":1}', '[1,2', '');
  assert.deepEqual(books, []);
  assert.deepEqual(lost.sort(), ['0.txt', '1.txt', '2.txt', '3.txt']);
});

/* ---------- The library ---------- */

test('every passage is complete, and says where it comes from', () => {
  const { passages } = library;
  assert.equal(new Set(passages.map(p => p.id)).size, passages.length);
  for (const p of passages) {
    assert.ok(p.book && p.author && p.heading && p.page > 0, p.id);
    assert.match(p.id, /^[a-z-]+$/);
    assert.match(p.cloth, /^#[\da-f]{6}$/, p.id);
    assert.match(p.source, /^https:\/\//, p.id);
    assert.ok(p.paragraphs.join('').length > (p.lang === 'en' ? 1000 : 240), p.id);
    assert.equal((p.paragraphs.join('').match(/_/g) ?? []).length % 2, 0, `${p.id}: italics never end`);
    assert.equal(/[A-Za-z]{4}/.test(p.paragraphs.join('')), p.lang === 'en', p.id);
  }
});

/** Widths much like those of a real serif. */
const measure = (font, text) => {
  const size = Number(/([\d.]+)px/.exec(font)[1]);
  return [...text].reduce((w, c) => w + (/[\u2e80-\uffef“”‘’—…]/.test(c) ? 1 : /[iljt.,;:'! ]/.test(c) ? 0.27 : 0.5) * size, 0);
};
const linesOf = spread => spread.blocks.flatMap(b => b.lines);
const wordsOf = spread => linesOf(spread).map(l => l.runs.map(r => (r.spaced ? ' ' : '') + r.text).join('')).join('\n');

test('every spread stays on its two pages and never starts a line with a stop', () => {
  for (const p of library.passages) for (const scale of [1, 1.1, 1.4, 1.7]) {
    const lines = linesOf(page.compose(p, measure, scale));
    assert.ok(lines.some(l => l.page === 1), `${p.id} ×${scale} fills only one page`);
    for (const l of lines) {
      const last = l.runs.at(-1);
      const [from, to] = l.page ? [942, 1662] : [92, 822];
      // A stop may hang in the margin; its ink is in the left half of its square.
      assert.ok(l.runs[0].x >= from - 1 && last.x + last.width / 2 <= to && l.y <= 1108, `${p.id} ×${scale}: ${wordsOf({ blocks: [{ lines: [l] }] })}`);
      assert.ok(!'，。、；：？！”’）》'.includes(l.runs[0].text), `${p.id} ×${scale}`);
    }
  }
});

test('the line a passage was chosen for can be seen, on a phone too', () => {
  const known = {
    'xue-er': '学而时习之', 'wei-zheng': '吾十有五而志于学', 'yi-jing': '天行健', 'dao-de-jing': '上善若水', 'zhuang-zi': '水击三千里',
    'chuan-xi-lu': '知是行之始', 'gu-wen': '惟江上之清风', walden: 'to live deliberately', 'pride-and-prejudice': 'a truth universally acknowledged',
  };
  for (const [id, line] of Object.entries(known)) for (const scale of [1, 1.1, 1.4]) {
    const text = wordsOf(page.compose(library.passages.find(p => p.id === id), measure, scale));
    const flat = s => s.replace(/\s/g, '');
    assert.ok(flat(text).includes(flat(line)), `${id} ×${scale}`);
  }
});

test('one’s own book shows its marks, and falls open where enough is left to read', () => {
  const marks = Array.from({ length: 30 }, (_, i) => ({ chapter: '第一章', text: `第${i}条划线，` + '字'.repeat(40), note: i === 29 ? '想法' : '', date: '' }));
  const own = { id: 'me:1', lang: 'zh-CN', book: '书', author: '', heading: '我的划线', page: 0, cloth: '#000000', source: '', paragraphs: [], marks };
  assert.equal(page.anywhere(marks, 0), 0);
  const last = page.anywhere(marks, 0.9999);
  assert.ok(last > 10 && last < 29);
  assert.ok(wordsOf(page.compose(own, measure, 1, last)).includes(`第${last}条`));
  assert.ok(wordsOf(page.compose(own, measure, 1, last)).includes('想法'));
  assert.equal(page.anywhere([], 0.5), 0);
  assert.ok(wordsOf(page.compose({ ...own, marks: [] }, measure)).includes('书'));
});

/* ---------- The desk ---------- */

const storage = (limit = Infinity) => {
  const kept = new Map();
  return {
    kept,
    getItem: k => kept.get(k) ?? null,
    setItem(k, v) { if (v.length > limit) throw new Error('full'); kept.set(k, v); },
    removeItem: k => kept.delete(k),
  };
};
const mine = (n, lines = 1) => Array.from({ length: n }, (_, i) => ({ book: `书${i}`, author: '', marks: Array.from({ length: lines }, (_, k) => ({ chapter: '', text: `${i}-${k}`, note: '', date: '' })) }));

test('every book has its day', () => {
  const { Desk, dayOf } = desk;
  const n = new Desk(null, 0).books.length;
  const days = Array.from({ length: n }, (_, day) => new Desk(null, day).ids);
  assert.equal(new Set(days.map(ids => ids[0])).size, n);
  for (const ids of days) assert.equal(new Set(ids).size, 3);
  assert.equal(dayOf(new Date(2026, 11, 24, 23, 59)) - dayOf(new Date(2026, 11, 24, 0, 1)), 0);
  assert.equal(dayOf(new Date(2026, 11, 25, 0, 1)) - dayOf(new Date(2026, 11, 24, 23, 59)), 1);
});

test('the desk is kept for the day, holds five books, and starts afresh the next morning', () => {
  const { Desk, ROOM } = desk;
  const store = storage();
  const today = new Desk(store, 100);
  const usual = [...today.ids];
  const more = today.books.map(p => p.id).filter(id => !usual.includes(id)).slice(0, 3);
  assert.deepEqual(more.map(id => today.open(id)), [[], [], [usual[2]]]);
  assert.equal(today.ids.length, ROOM);
  today.save();
  assert.deepEqual(new Desk(store, 100).ids, today.ids);
  assert.deepEqual(new Desk(store, 101).ids, new Desk(null, 101).ids);
  for (const broken of ['{"day":100', '{"day":100,"books":["gone","x","y"]}', '7', 'null']) {
    store.setItem('stillpage-desk', broken);
    assert.deepEqual(new Desk(store, 100).ids, usual);
  }
});

test('an address opens its passage; a book with two places has one for each day', () => {
  const { Desk } = desk;
  const asked = new Desk(null, 3, 'wei-zheng');
  assert.equal(asked.passage(asked.ids[0]).id, 'wei-zheng');
  assert.deepEqual(new Desk(null, 3, 'nonsense').ids, new Desk(null, 3).ids);
  assert.deepEqual(new Set([3, 4].map(day => new Desk(null, day).passage('xue-er').id)), new Set(['xue-er', 'wei-zheng']));
});

test('books of one’s own are kept in this browser until they are taken away', () => {
  const { Desk, ownId, SHELF } = desk;
  const store = storage();
  const one = new Desk(store, 5);
  const two = new Desk(store, 5); // another tab, opened before anything was brought in
  const [a, b] = mine(2);
  assert.deepEqual(one.shelve([a], ownId(a)), { left: 0, saved: true });
  assert.equal(one.ids[0], ownId(a));
  two.shelve([b], ownId(b));
  assert.deepEqual(new Desk(store, 5).mine.map(p => p.book).sort(), ['书0', '书1']);
  assert.deepEqual(new Desk(store, 5).shelve(mine(SHELF + 2), null), { left: 2, saved: true });
  const last = new Desk(store, 5);
  last.clear();
  assert.equal(store.kept.has('stillpage-notes'), false);
  assert.equal(last.ids.length, 3);
  assert.ok(last.ids.every(id => !id.startsWith('me:')));
});

test('a browser that keeps nothing, or not enough, is no obstacle', () => {
  const { Desk, ownId } = desk;
  const [a] = mine(1, 2000);
  for (const [store, lasting] of [[null, false], [storage(0), false], [storage(5000), true]]) {
    const d = new Desk(store, 5);
    assert.equal(d.lasting, lasting);
    assert.deepEqual(d.shelve([a], ownId(a)), { left: 0, saved: false });
    assert.equal(d.passage(d.ids[0]).marks.length, 2000);
  }
});
