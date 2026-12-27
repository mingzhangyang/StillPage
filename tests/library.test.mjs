import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { createServer } from 'vite';
import { Matrix4, MeshStandardMaterial, PerspectiveCamera, ShaderLib, Vector3, Vector4 } from 'three';

let vite, notebooks, library, lengths, places, desk, page, turning, leaves, ambience, sky, light, coast, heaven, stroll, land, hours, paths, height, hoursUp, waysUp, porch;
/** The parts of every book. */
const texts = {};
before(async () => {
  vite = await createServer({
    configFile: false, appType: 'custom', logLevel: 'error',
    server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true },
  });
  const load = name => vite.ssrLoadModule(`/src/${name}.ts`);
  [notebooks, { library }, { lengths }, places, desk, page, turning, leaves, ambience, sky, light, coast, heaven, stroll, land, hours, { paths }, height, hoursUp, { paths: waysUp }, porch] = await Promise.all(['notebooks', 'library', 'lengths', 'places', 'desk', 'page', 'turn', 'room/leaf', 'ambience', 'room/sky', 'room/light', 'shore/coast', 'shore/sky', 'shore/stroll', 'woods/land', 'woods/sky', 'woods/stroll', 'summit/land', 'summit/hours', 'summit/stroll', 'woods/cabin'].map(load));
  for (const { id } of library) texts[id] = await Promise.all(lengths[id].map((_, i) => readFile(new URL(`../public/books/${id}.${i}.txt`, import.meta.url), 'utf8')));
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

test('every book is there in full, and says where it comes from', async () => {
  assert.equal(new Set(library.map(b => b.id)).size, library.length);
  assert.deepEqual(Object.keys(lengths).sort(), library.map(b => b.id).sort());
  assert.deepEqual((await readdir(new URL('../public/books', import.meta.url))).filter(f => f !== 'README.txt').sort(), library.flatMap(b => lengths[b.id].map((_, i) => `${b.id}.${i}.txt`)).sort());
  for (const b of library) {
    assert.ok(b.book && b.author, b.id);
    assert.match(b.id, /^[a-z-]+$/);
    assert.match(b.cloth, /^#[\da-f]{6}$/, b.id);
    assert.match(b.source, /^https:\/\//, b.id);
    assert.deepEqual(texts[b.id].map(t => t.length), lengths[b.id], b.id);
    for (const [i, text] of texts[b.id].entries()) {
      const where = `${b.id}.${i}`;
      assert.ok(Buffer.byteLength(text) < 80_000, `${where} is slow to load`);
      assert.match(text, i ? /^#~? \S/ : /^# \S/, where);
      assert.ok(text.endsWith('\n') && !/\n\n|\r|\ufffd|<|\{\{|\[\[|\/\*|\*\//.test(text), where);
      for (const line of text.trimEnd().split('\n')) {
        assert.match(line, /^(#~? |## |@ |> )?[^\s#@>~]/, where);
        assert.equal(line.split('_').length % 2, 1, `${where}: italics never end: ${line.slice(0, 80)}`);
      }
      assert.equal(/[A-Za-z]{4}/.test(text), b.lang === 'en', where);
      assert.doesNotMatch(text, /^[a-z]+(_[a-z]+)+$/m, `${where}: the name of a picture`);
      // Its pictures stood in the middle of paragraphs, which go on without them.
      if (b.id === 'pride-and-prejudice') assert.doesNotMatch(text, /^[a-z]/m, `${where}: a paragraph in two`);
    }
  }
});

test('the lines everybody knows are in their books', () => {
  const known = {
    'lun-yu': ['学而时习之', '吾十有五而志于学', '不知命，无以为君子也'], 'yi-jing': ['天行健'], 'dao-de-jing': ['上善若水', '信言不美'],
    'zhuang-zi': ['水击三千里', '吾生也有涯'], 'meng-zi': ['何必曰利', '生于忧患'], 'da-xue': ['在明明德'], 'zhong-yong': ['天命之谓性'],
    'shi-jing': ['窈窕淑女', '蒹葭苍苍'], 'sun-zi': ['知彼知己', '兵者，诡道也'], 'zhan-guo-ce': ['父母之爱子，则为之计深远', '图穷而匕首见'],
    'huai-nan-zi': ['福之为祸，祸之为福', '往古之时，四极废'], 'chuan-xi-lu': ['知是行之始', '此花不在你的心外'], 'shi-shuo': ['何可一日无此君'],
    'tang-shi': ['床前明月光', '国破山河在', '同是天涯沦落人'], 'gu-wen': ['惟江上之清风', '先天下之忧而忧'], dongpo: ['但少闲人如吾两人'], 'tao-an': ['湖中人鸟声俱绝'],
    'fu-sheng': ['事如春梦了无痕'], 'hong-lou': ['满纸荒唐言', '质本洁来还洁去'], 'lao-can': ['大明湖'],
    walden: ['to live deliberately'], 'pride-and-prejudice': ['a truth universally acknowledged', 'uniting them'], 'jane-eyre': ['Reader, I married him'],
    'looking-glass': ['’Twas brillig'], 'moby-dick': ['Call me Ishmael', 'only found another orphan'], 'great-expectations': ['no shadow of another parting'],
    odyssey: ['Tell me, O Muse'], meditations: ['Betimes in the morning'], nature: ['transparent eye-ball'], origin: ['endless forms most beautiful'],
  };
  for (const { id } of library) for (const line of known[id]) {
    assert.ok(texts[id].some(t => t.replace(/_/g, '').includes(line)), `${id}: ${line}`);
  }
});

const lie = (book, number) => {
  const { part, at } = places.find(book, number);
  const from = { part, at: places.begin(texts[book.id][part], at, book.lang) };
  return { ...book, ...places.onward(book, texts[book.id], from), page: number };
};
/** The same for a text that is not in the library. */
const enter = (text, at, lang) => places.onward({ id: '', lang }, [text], { part: 0, at: places.begin(text, at, lang) });

test('every page of a book can come up, in order, and each begins where one can begin', () => {
  for (const b of library) {
    const last = places.lastPage(b);
    let before = 0;
    const seen = new Set();
    for (let n = 2; n <= last; n += 2) {
      const { part, at } = places.find(b, n);
      assert.ok(at >= 0 && at < lengths[b.id][part], `${b.id} ${n}`);
      assert.ok(part * 1e6 + at >= before, `${b.id} ${n}`);
      before = part * 1e6 + at;
      seen.add(part);
      const place = lie(b, n);
      const whole = texts[b.id][part].split('\n');
      const [first] = place.lines;
      assert.ok(place.chapter, `${b.id} ${n}: no chapter`);
      assert.ok(whole.some(l => l.startsWith('#') && l.endsWith(place.chapter)), `${b.id} ${n}`);
      if (place.continued) {
        assert.ok(whole.some(l => l.endsWith(first.replace(/^_/, '')) && l !== first), `${b.id} ${n}`);
        assert.doesNotMatch(first, /^[，。、；：？！”’）》,.;:!?\s]/, `${b.id} ${n}`);
      } else if (!first.startsWith('> ')) assert.ok(whole.includes(first), `${b.id} ${n}`);
      assert.ok(place.lines.every(l => !l.startsWith('#~') && l.split('_').length % 2), `${b.id} ${n}`);
    }
    assert.equal(seen.size, lengths[b.id].length, `${b.id}: a part that never opens`);
    assert.equal(lie(b, 2).lines[0], texts[b.id][0].split('\n')[0], `${b.id} does not begin at its beginning`);
  }
});

test('italics and stanzas that are entered halfway stay what they are', () => {
  const long = `# One\n${'Plain words here. '.repeat(40)}_${'Slanted words here. '.repeat(40)}_ ${'More words. '.repeat(400)}\n`;
  const { lines, continued } = enter(long, 1000, 'en');
  assert.ok(continued && lines[0].startsWith('_Slanted'));
  const poem = `# 一\n## 诗\n> ${Array.from({ length: 200 }, (_, i) => `第${i}句诗在这里，对句也在这里。`).join('|')}\n`;
  const place = enter(poem, 1500, 'zh-CN');
  assert.match(place.lines[0], /^> 第\d+句诗/);
  assert.equal(place.continued, false);
});

/** Widths much like those of a real serif. */
const measure = (font, text) => {
  const size = Number(/([\d.]+)px/.exec(font)[1]);
  return [...text].reduce((w, c) => w + (/[\u2e80-\uffef“”‘’—…]/.test(c) ? 1 : /[iljt.,;:'! ]/.test(c) ? 0.27 : 0.5) * size, 0);
};
const linesOf = spread => spread.blocks.flatMap(b => b.lines);
const wordsOf = spread => linesOf(spread).map(l => l.runs.map(r => (r.spaced ? ' ' : '') + r.text).join('')).join('\n');

test('every spread stays on its two pages and never starts a line with a stop', () => {
  for (const b of library) for (const scale of [1, 1.1, 1.4, 1.7]) for (let k = 0; k < 24; k++) {
    const p = lie(b, 2 * Math.floor(k / 23 * (places.lastPage(b) / 2 - 1)) + 2);
    const lines = linesOf(page.compose(p, measure, scale));
    assert.ok(lines.some(l => l.page === 1), `${p.id} ${p.page} ×${scale} fills only one page`);
    for (const l of lines) {
      const last = l.runs.at(-1);
      const [from, to] = l.page ? [942, 1662] : [92, 822];
      // A stop may hang in the margin; its ink is in the left half of its square.
      assert.ok(l.runs[0].x >= from - 1 && last.x + last.width / 2 <= to && l.y <= 1108, `${p.id} ${p.page} ×${scale}: ${wordsOf({ blocks: [{ lines: [l] }] })}`);
      assert.ok(!'，。、；：？！”’）》'.includes(l.runs[0].text), `${p.id} ${p.page} ×${scale}`);
    }
  }
});

test('a rare character takes one square like any other', () => {
  const p = { ...library.find(b => b.id === 'tao-an'), chapter: '', page: 0, continued: false, lines: ['牛头已入𬊈所。𬊈已，舁至'] };
  const [line] = linesOf(page.compose(p, measure));
  assert.deepEqual(new Set(line.runs.filter(r => /[^，。]/.test(r.text)).map(r => r.width)), new Set([30]));
});

test('a heading is never left alone at the foot of a page, and a short poem is not cut in two', () => {
  for (const b of library) for (let n = 2; n <= places.lastPage(b); n += 2) {
    const { blocks } = page.compose(lie(b, n), measure, 1);
    for (const [i, block] of blocks.entries()) if (/^h/.test(block.tag)) {
      assert.ok(i < blocks.length - 1 && blocks[i + 1].lines[0].page === block.lines[0].page, `${b.id} ${n}: ${wordsOf({ blocks: [block] })}`);
    }
  }
  const poems = library.find(b => b.id === 'tang-shi');
  const cut = (n) => page.compose(lie(poems, n), measure, 1).blocks.some((b, i, all) => b.tag === 'p' && all[i - 2]?.tag === 'h2' && b.lines.length < 13 && new Set(b.lines.map(l => l.page)).size > 1);
  const pages = Array.from({ length: places.lastPage(poems) / 2 }, (_, i) => 2 * i + 2);
  assert.ok(pages.filter(cut).length < pages.length / 5);
});

/* ---------- Turning leaves ---------- */

/** A text as it is read, without marks and spaces. */
const bareText = t => t.replace(/^#~ .*$/gm, '').replace(/^(##?|@|>) /gm, '').replace(/[|_\s]/g, '');
const set = (p, scale) => page.compose(p, measure, scale);
const turned = (by, p, scale) => turning.turn(by, p, texts[p.id], measure, scale);

test('leaf after leaf, nothing is left out and nothing comes twice, wherever one begins and whichever way one turns', () => {
  library.forEach((book, k) => {
    const parts = texts[book.id];
    const last = places.lastPage(book);
    const whole = parts.map(bareText).join('');
    // Where one part of the text gives way to the next, near both ends, and somewhere in between.
    const starts = [2, last, 2 * Math.ceil(last * 0.31), ...parts.slice(1, 3).map((_, n) => 2 * Math.floor(lengths[book.id].slice(0, n + 1).reduce((a, b) => a + b) / lengths[book.id].reduce((a, b) => a + b) * last / 2) - 2)];
    starts.filter(n => n >= 2).forEach((number, i) => {
      const scale = [1, 1.2, 1.35, 1.7][(k + i) % 4];
      const origin = { ...lie(book, number), scale };
      const where = `${book.id} ${number} ×${scale}`;
      let at = bareText(parts.slice(0, origin.from.part).join('')).length + bareText(parts[origin.from.part].slice(0, origin.from.at)).length;
      const words = p => page.legible(set(p, scale));

      let p = origin;
      let read = at;
      const seen = [p];
      for (let n = 0; n < 5 && p; n++) {
        const here = words(p);
        assert.equal(here, whole.slice(read, read + here.length), `${where}, ${n} on`);
        read += here.length;
        p = turned(1, p, scale);
        if (p) { assert.equal(p.page, seen.at(-1).page + 2); seen.push(p); }
        else assert.equal(read, whole.length, `${where} ends too soon`);
      }
      // The way back leads over the same pages.
      for (let n = seen.length - 1; n; n--) assert.equal(turned(-1, seen[n], scale), seen[n - 1], where);

      p = origin;
      for (let n = 0; n < 5; n++) {
        const before = turned(-1, p, scale);
        if (!before) { assert.ok(turning.isFirst(p), `${where} begins too late`); break; }
        const spread = set(before, scale);
        const here = page.legible(spread);
        if (turning.isFirst(before)) {
          assert.ok(whole.startsWith(here) && here.length >= at && before.page === 2, `${where}: the first pages`);
          break;
        }
        assert.equal(here, whole.slice(at - here.length, at), `${where}, ${n} back`);
        assert.ok(linesOf(spread).some(l => l.page === 1), `${where}, ${n} back: only one page`);
        assert.equal(turned(1, before, scale), p, where);
        at -= here.length;
        p = before;
      }
    });
  });
});

test('from cover to cover and back again', () => {
  for (const id of ['da-xue', 'zhong-yong', 'dao-de-jing', 'sun-zi', 'nature']) for (const scale of [1, 1.4]) {
    const book = library.find(b => b.id === id);
    const whole = texts[id].map(bareText).join('');
    let p = { ...lie(book, 2), scale };
    let read = '';
    const numbers = [];
    for (let next = p; next; next = turned(1, p, scale)) { p = next; read += page.legible(set(p, scale)); numbers.push(p.page); }
    assert.equal(read, whole, `${id} ×${scale}`);
    assert.deepEqual(numbers, numbers.map((_, i) => 2 * i + 2));
    // Without knowing the way it came.
    p = { ...p, prev: undefined };
    let back = 1;
    for (let before = turned(-1, p, scale); before; before = turned(-1, p, scale)) { p = before; back++; }
    assert.ok(turning.isFirst(p) && p.page === 2 && Math.abs(back - numbers.length) <= 1, `${id} ×${scale}: ${back} back, ${numbers.length} on`);
  }
});

test('in type of another size a book is divided anew, from the same place on', () => {
  const book = library.find(b => b.id === 'hong-lou');
  const p = lie(book, 200);
  turning.fit(p, 1);
  assert.equal(p.page, 200);
  const next = turned(1, p, 1);
  const { from } = next;
  turning.fit(next, 1.35);
  assert.deepEqual([next.from, next.page, next.prev, next.next], [from, 202, undefined, undefined]);
  const before = turned(-1, next, 1.35);
  assert.notEqual(before, p);
  // Larger again, the end of these pages is no longer that of the ones before.
  assert.ok(before.stop);
  turning.fit(before, 1);
  assert.ok(!before.stop && set(before, 1).end);
  // On a small screen there are more pages; a number that was asked for stays all the same.
  const small = lie(book, 200), asked = { ...lie(book, 200), scale: 0 };
  turning.fit(small, 1.35);
  turning.fit(asked, 1.35);
  assert.ok(small.page > 280 && small.page % 2 === 0 && asked.page === 200);
});

test('paper moves from right to left by character position, including across part boundaries', async () => {
  const { tiltOf } = await vite.ssrLoadModule('/src/room/picks.ts');
  const { sizeOf, BOARD } = await vite.ssrLoadModule('/src/room/books.ts');
  const { pageHeight } = await vite.ssrLoadModule('/src/room/furniture.ts');
  for (const [n, { id, lang }] of library.entries()) {
    const size = sizeOf(n, lang), h = size.x / 2, width = size.z - 0.003;
    let previous = 0;
    for (const [part, length] of lengths[id].entries()) {
      assert.equal(places.fractionRead(id, { part, at: 0 }), previous);
      const end = places.fractionRead(id, { part, at: length });
      assert.ok(end > previous);
      previous = end;
    }
    assert.equal(previous, 1);
    assert.equal(tiltOf(size, 0.5), 0);
    assert.ok(tiltOf(size, 0) > 0);
    assert.equal(tiltOf(size, 0), -tiltOf(size, 1));
    for (const t of [0, 0.1, 0.5, 0.9, 1]) {
      const thinnest = pageHeight(t, h) - width * t * Math.sin(tiltOf(size, 0));
      assert.ok(thinnest > BOARD, id);
    }
  }
});

test('contact follows the covers on a flat or leaning rest and clears when the book leaves', async () => {
  const { bookContact } = await vite.ssrLoadModule('/src/room/contact.ts');
  for (const slope of [0, 50 * Math.PI / 180]) {
    const rest = new Matrix4().makeRotationX(slope).setPosition(0, 0.72, 0);
    const wood = new MeshStandardMaterial();
    wood.onBeforeCompile = function (s) { s.uniforms.grain = { value: this.roughness }; };
    const original = wood.customProgramCacheKey();
    const contact = bookContact(wood, rest.clone().invert());
    assert.notEqual(original, wood.customProgramCacheKey());
    const shader = { ...ShaderLib.standard, uniforms: {} };
    wood.onBeforeCompile(shader);
    const { cover, toDesk, grain } = shader.uniforms;
    assert.equal(grain.value, wood.roughness);
    assert.match(shader.fragmentShader, /reflectedLight\.indirectDiffuse \*=/);
    assert.match(shader.fragmentShader, /reflectedLight\.indirectSpecular \*=/);
    assert.equal(cover.value.x, 0);
    const size = new Vector3(0.038, 0.28, 0.19);
    contact(size);
    const edge = new Vector3(size.z, 0, size.y / 2).applyMatrix4(rest).applyMatrix4(toDesk.value);
    assert.ok(edge.distanceTo(new Vector3(cover.value.x, 0, cover.value.y)) < 1e-8);
    assert.equal(cover.value.z, 1);
    contact(size, 0.08);
    assert.ok(cover.value.z > 0 && cover.value.z < 1);
    contact(size, 1);
    assert.deepEqual(cover.value.toArray(), [size.z, size.y / 2, 0]);
    contact(null);
    assert.equal(cover.value.length(), 0);
  }
});

test('ink and selectable text project to the same pixels at either end of a book', async () => {
  const { sheetOf, tiltOf } = await vite.ssrLoadModule('/src/room/picks.ts');
  const { placeText } = await vite.ssrLoadModule('/src/room/text.ts');
  const size = new Vector3(0.042, 0.28, 0.196);
  for (const [w, h] of [[1280, 800], [390, 844]]) for (const slope of [0, 50 * Math.PI / 180]) {
    const camera = new PerspectiveCamera(45, w / h, 0.01, 20);
    camera.position.set(0.06, 0.42, 0.3);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    const rest = new Matrix4().makeRotationX(slope);
    for (const fraction of [0, 0.5, 1]) {
      const sheet = sheetOf(size, tiltOf(size, fraction));
      const el = { style: {} };
      placeText(el, page.SPREAD, sheet, camera, w, h, rest);
      const css = new Matrix4().fromArray(el.style.transform.slice(9, -1).split(',').map(Number));
      for (const u of [0, 0.25, 0.75, 1]) for (const v of [0, 0.5, 1]) {
        const p = new Vector3((u - 0.5) * sheet.width, 0, (v - 0.5) * sheet.height);
        p.applyAxisAngle(new Vector3(0, 0, 1), sheet.tilt);
        p.y += sheet.y;
        p.applyMatrix4(rest).project(camera);
        const q = new Vector4(page.SPREAD.width * u, page.SPREAD.height * v, 0, 1).applyMatrix4(css);
        assert.ok(Math.abs(q.x / q.w - (1 + p.x) * w / 2) < 0.05);
        assert.ok(Math.abs(q.y / q.w - (1 - p.y) * h / 2) < 0.05);
      }
    }
  }
});

test('a turning leaf follows the resting profile on both sides, including the outer curl', async () => {
  const { ALONG, pageHeight, PAPER_Y, INK_GAP } = await vite.ssrLoadModule('/src/room/furniture.ts');
  for (const h of [0.0085, 0.0145, 0.0225]) for (const way of [0, 1]) {
    const a = leaves.leafAt(way, 0, { width: 0.18, height: 0.26, thick: h / PAPER_Y });
    ALONG.forEach((t, i) => {
      assert.ok(Math.abs(a[3 * i] - (way ? -1 : 1) * t * 0.18) < 1e-7);
      assert.ok(Math.abs(a[3 * i + 1] - pageHeight(t, h) - 2 * INK_GAP) < 1e-7);
    });
  }
});

test('a leaf lies flat on either side, and on its way neither stretches nor goes through the pages', () => {
  const format = { width: 0.14, height: 0.21, thick: 0.7 };
  const row = 31;
  const points = (way, lift) => { const a = leaves.leafAt(way, lift, format); return Array.from({ length: a.length / 3 }, (_, i) => a.slice(i * 3, i * 3 + 3)); };
  const length = (of, r) => of.slice(r * row, (r + 1) * row).reduce((sum, [x, y], i, all) => sum + (i ? Math.hypot(x - all[i - 1][0], y - all[i - 1][1]) : 0), 0);
  const [right, left] = [points(0, 0), points(1, 0)];
  right.forEach(([x, y, z], i) => {
    assert.ok(Math.abs(x + left[i][0]) < 1e-6 && Math.abs(y - left[i][1]) < 1e-6 && z === left[i][2]);
    assert.ok(x >= 0 && x <= format.width + 1e-6);
  });
  const flat = right[row - 1][1];
  for (let way = 0; way <= 1.0001; way += 0.02) {
    const leaf = points(Math.min(way, 1), 0);
    for (let r = 0; r * row < leaf.length; r += 7) assert.ok(Math.abs(length(leaf, r) - length(right, r)) < 1e-5);
    // Beyond the gutter it is never lower than where it lies at rest.
    for (const [x, y] of leaf) if (Math.abs(x) > 0.02) assert.ok(y > flat - 0.0006, `${way.toFixed(2)}: ${x} ${y}`);
  }
  // Under a hand only the lower outer corner lifts.
  const lifted = points(0, 1);
  const corner = right.length - 1;
  assert.ok(lifted[corner][1] > flat + 0.01);
  lifted.forEach(([x, y, z], i) => { if (x < format.width * 0.6 || z < 0) assert.deepEqual([x, y, z], [...right[i]]); });
});

const written = (book, n, more = {}) => ({ book, author: '', marks: Array.from({ length: n }, (_, i) => ({ chapter: '第一章', text: `${book}第${i}条，` + '字'.repeat(40), note: '', date: '', ...more })) });
const notes = (leaves) => ({ id: 'notebook', lang: 'zh-CN', book: '读书笔记', author: '', chapter: '', page: 0, continued: false, lines: [], leaves });

test('the notebook opens anywhere, but where enough is left to read', () => {
  const books = [written('甲', 30), written('空', 0), written('乙', 30)];
  const at = (luck, book) => page.leaf(books, luck, book).map(b => [b.book, b.marks.length]);
  assert.deepEqual(at(0), [['甲', 30], ['乙', 30]]);
  assert.deepEqual(at(0.25), [['甲', 17], ['乙', 30]]);
  assert.equal(at(0.9999)[0][0], '乙');
  assert.ok(at(0.9999)[0][1] > 5);
  assert.deepEqual(at(0, 2), [['乙', 30]]);
  assert.equal(at(0.9999, 0)[0][0], '甲');
  assert.deepEqual(page.leaf([written('空', 0)], 0.5), []);
  assert.deepEqual(page.leaf([written('丙', 1)], 0.99).map(b => b.marks.length), [1]);
});

test('notes stand on the ruled lines, whole, with their book above and the thought beside', () => {
  const leaves = [written('甲', 3, { note: '我的想法', date: '2024/3/9' }), written('A Book', 40, { chapter: '', text: 'A line of some length that somebody marked in an English book, and liked.' })];
  for (const scale of [1, 1.1, 1.4, 1.7]) {
    const spread = page.compose(notes(leaves), measure, scale);
    const lines = linesOf(spread);
    const words = wordsOf(spread);
    assert.ok(words.includes('《甲》') && words.includes('第一章') && words.includes('我的想法 2024/3/9'), `×${scale}`);
    for (const l of lines) {
      assert.equal((l.y - 132) % spread.ruled, 0, `×${scale}`);
      const last = l.runs.at(-1);
      const [from, to] = l.page ? [942, 1662] : [92, 822];
      assert.ok(l.runs[0].x >= from - 1 && last.x + last.width / 2 <= to && l.y <= 1108, `×${scale}`);
    }
    assert.ok(lines.some(l => l.page === 1), `×${scale}`);
    if (scale < 1.4) assert.ok(words.includes('A Book'));
    // The last note is there to its end.
    assert.match(words, /(liked\.|2024\/3\/9)$/, `×${scale}`);
  }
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
  const n = new Desk(null, 0).offered.length;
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

test('books come by themselves in the language of the interface, and in both only if asked to', () => {
  const { Desk } = desk;
  const langs = d => new Set(d.ids.filter(id => id !== 'notebook').map(id => d.book(id).lang));
  for (const [tongue, tag] of [['zh', 'zh-CN'], ['en', 'en']]) {
    const own = library.filter(b => b.lang === tag);
    const days = own.map((_, day) => new Desk(null, day, null, tongue));
    assert.deepEqual(days[0].offered, own);
    assert.equal(new Set(days.map(d => d.ids[0])).size, own.length);
    for (const d of days) { assert.equal(new Set(d.ids).size, 3); assert.deepEqual([...langs(d)], [tag]); }
    // There is always another one for the bottle.
    assert.ok(own.length > desk.ROOM);
  }
  const store = storage();
  const d = new Desk(store, 7, null, 'en');
  const usual = [...d.ids];
  d.both = true;
  assert.deepEqual(d.offered, library);
  const gone = d.refresh();
  assert.deepEqual(gone, usual.filter(id => !d.ids.includes(id)));
  assert.deepEqual(new Desk(store, 7, null, 'en').ids, d.ids);
  assert.equal(new Set(library.map((_, day) => new Desk(store, day, null, 'en').ids[0])).size, library.length);
  d.both = false;
  d.refresh();
  assert.deepEqual(d.ids, usual);
  assert.equal(new Desk(store, 7, null, 'en').both, false);
});

test('a desk the reader has arranged stays, whichever books are offered', () => {
  const { Desk } = desk;
  const store = storage();
  const d = new Desk(store, 7, null, 'en');
  assert.equal(d.arranged, false);
  d.open('tang-shi');
  d.save();
  d.both = true;
  assert.deepEqual(d.refresh(), []);
  // Not even another language changes it before the next morning.
  assert.deepEqual(new Desk(store, 7, null, 'zh').ids, d.ids);
  assert.equal(new Desk(store, 7, null, 'zh').arranged, true);
  assert.equal(new Desk(store, 8, null, 'zh').arranged, false);
  assert.equal(new Desk(null, 7, 'tang-shi', 'en').arranged, true);
});

test('an address opens its book, whatever else was on the desk', () => {
  const { Desk } = desk;
  const store = storage();
  assert.equal(new Desk(store, 3, 'tang-shi').ids[0], 'tang-shi');
  assert.deepEqual(new Desk(null, 3, 'nonsense').ids, new Desk(null, 3).ids);
});

test('books of one’s own are kept in this browser until they are taken away', () => {
  const { Desk, ownId, SHELF } = desk;
  const store = storage();
  const one = new Desk(store, 5);
  const two = new Desk(store, 5); // another tab, opened before anything was brought in
  const [a, b] = mine(2);
  assert.deepEqual(one.shelve([a], ownId(a)), { left: 0, saved: true });
  two.shelve([b], ownId(b));
  assert.deepEqual(new Desk(store, 5).mine.map(p => p.book).sort(), ['书0', '书1']);
  assert.deepEqual(new Desk(store, 5).shelve(mine(SHELF + 2), null), { left: 2, saved: true });
  const last = new Desk(store, 5);
  last.clear();
  assert.equal(store.kept.has('stillpage-notes'), false);
  assert.equal(last.ids.length, 3);
  assert.ok(!last.ids.includes('notebook'));
});

test('on a full shelf nothing the reader marked makes room for something else', () => {
  const { Desk, SHELF } = desk;
  const store = storage();
  const titles = (n, from = 0) => Array.from({ length: n }, (_, i) => ({ book: `只有书名${i + from}`, author: '', marks: [] }));
  const marked = () => new Desk(store, 5).mine.filter(b => b.marks.length).map(b => b.book).sort();
  const names = n => mine(n).map(b => b.book).sort();
  new Desk(store, 5).shelve(mine(3), null);
  // A long list of titles comes after the highlights, one of the books in it far down.
  const list = [...titles(SHELF + 5), { ...mine(1)[0], marks: [] }];
  assert.deepEqual(new Desk(store, 5).shelve(list, null), { left: 8, saved: true });
  assert.deepEqual(marked(), names(3));
  const { mine: shelf, ids } = new Desk(store, 5);
  assert.equal(shelf.length, SHELF);
  assert.equal(shelf[0].book, '只有书名0');
  assert.ok(ids.includes('notebook'));
  // New highlights come before titles; and before highlights that are there already, never.
  assert.deepEqual(new Desk(store, 5).shelve(mine(SHELF), null), { left: SHELF - 3, saved: true });
  assert.deepEqual(marked(), names(SHELF));
  const late = { ...mine(1)[0], book: '迟来的书' };
  assert.deepEqual(new Desk(store, 5).shelve([late], null), { left: 1, saved: true });
  assert.deepEqual(marked(), names(SHELF));
  // Brought in anew, a book takes its own place.
  const again = { ...mine(1)[0], marks: [{ chapter: '', text: '新的划线', note: '', date: '' }] };
  assert.deepEqual(new Desk(store, 5).shelve([again], null), { left: 0, saved: true });
  assert.equal(new Desk(store, 5).mine.find(b => b.book === again.book).marks[0].text, '新的划线');
});

test('the notebook lies beside the books as long as something is in it', () => {
  const { Desk, ownId, ROOM } = desk;
  const store = storage();
  const d = new Desk(store, 5);
  const [a] = mine(1);
  const blank = { book: '没有划线的书', author: '', marks: [] };
  d.shelve([blank], ownId(blank));
  assert.ok(!d.ids.includes('notebook'));
  assert.equal(d.turnTo(ownId(blank)), false);
  d.shelve([a], ownId(a));
  assert.equal(d.ids[0], 'notebook');
  assert.equal(d.leaf, ownId(a));
  assert.equal(d.turnTo('walden'), false);
  // It takes no book's place, and is never the one to go.
  const more = d.books.map(p => p.id).filter(id => !d.ids.includes(id)).slice(0, 4);
  assert.equal(more.flatMap(id => d.open(id)).length, 3 + 4 - ROOM);
  assert.equal(d.ids.length, ROOM + 1);
  assert.ok(d.ids.includes('notebook'));
  d.save();
  assert.deepEqual(new Desk(store, 5).ids, d.ids);
  assert.deepEqual(new Desk(store, 6).ids, [...new Desk(null, 6).ids, 'notebook']);
});

test('a browser that keeps nothing, or not enough, is no obstacle', () => {
  const { Desk, ownId } = desk;
  const [a] = mine(1, 2000);
  for (const [store, lasting] of [[null, false], [storage(0), false], [storage(5000), true]]) {
    const d = new Desk(store, 5);
    assert.equal(d.lasting, lasting);
    assert.deepEqual(d.shelve([a], ownId(a)), { left: 0, saved: false });
    assert.equal(d.own(ownId(a)).marks.length, 2000);
    assert.equal(d.ids[0], 'notebook');
  }
});

/* ---------- Light and sound ---------- */

test('light and sound stay as the reader left them, but every visit begins in silence', () => {
  const { Ambience } = ambience;
  const store = storage();
  const a = new Ambience(store);
  assert.deepEqual([a.time, a.lamp, a.on], ['auto', true, false]);
  a.time = 'dusk';
  a.lamp = false;
  a.volume = 0.3;
  a.choose('fire', true);
  assert.ok(a.on, 'asking for a sound is asking to hear it');
  a.save();
  const b = new Ambience(store);
  assert.deepEqual([b.time, b.lamp, b.volume, b.sounds, b.on], ['dusk', false, 0.3, ['rain', 'fire', 'pages'], false]);
  b.choose('fire', false);
  assert.ok(!b.on, 'taking one away is not');
  for (const s of ['rain', 'pages']) b.choose(s, false);
  b.play(true);
  assert.ok(b.sounds.length, 'something is heard once sound is on');
  for (const s of [...b.sounds]) b.choose(s, false);
  assert.ok(!b.on, 'with nothing left to hear it is off');
});

test('each place has sounds of its own, and the next visit begins where the last one ended', () => {
  const { Ambience, HERE } = ambience;
  const store = storage();
  const a = new Ambience(store);
  a.choose('clock', true);
  a.place = 'shore';
  assert.ok(a.sounds.every(s => HERE.shore.includes(s)));
  a.choose('waves', false);
  a.choose('breeze', true);
  a.save();
  const b = new Ambience(store);
  assert.deepEqual([b.place, b.sounds], ['shore', ['breeze', 'gulls', 'pages']]);
  b.place = 'hall';
  assert.deepEqual(b.sounds, ['rain', 'clock', 'pages']);
  b.place = 'woods';
  b.choose('birds', false);
  b.save();
  const again = new Ambience(store);
  assert.deepEqual([again.place, again.sounds], ['woods', ['brook', 'pages']]);
  again.place = 'summit';
  assert.deepEqual(again.sounds, ['wind', 'chimes', 'pages']);
  again.choose('pines', true);
  again.choose('chimes', false);
  again.save();
  const last = new Ambience(store);
  assert.deepEqual([last.place, last.sounds], ['summit', ['wind', 'pines', 'pages']]);
  // What was kept before there was a beach is still understood.
  store.setItem('stillpage-ambience', '{"time":"dusk","lamp":false,"sounds":["fire"],"volume":0.3}');
  const c = new Ambience(store);
  assert.deepEqual([c.place, c.time, c.lamp, c.sounds, c.volume], ['hall', 'dusk', false, ['fire'], 0.3]);
  store.setItem('stillpage-ambience', '{"place":"moon"}');
  assert.equal(new Ambience(store).place, 'hall');
});

test('what cannot be understood, or kept, changes nothing', () => {
  const { Ambience, SOUNDS } = ambience;
  for (const kept of ['', '{', 'null', '7', '{"time":"toString","lamp":1,"sounds":"rain","volume":9}', '{"time":"noon","sounds":["thunder"],"volume":-1}']) {
    const store = storage();
    store.setItem('stillpage-ambience', kept);
    const a = new Ambience(store);
    assert.deepEqual([a.time, a.lamp, a.volume], ['auto', true, 0.6], kept);
    assert.ok(a.sounds.every(s => SOUNDS.includes(s)));
  }
  for (const store of [null, storage(0)]) new Ambience(store).save();
});

test('the hour is that of the clock, unless another was asked for', () => {
  const a = new ambience.Ambience(null);
  const now = new Date(2026, 5, 1, 16, 45);
  assert.equal(a.hour(now), 16.75);
  a.time = 'night';
  assert.equal(a.hour(now), 22);
});

test('the light changes little by little all day, and the shorter way round the clock', () => {
  const { skyAt, between } = sky;
  const flat = s => Object.values(s).flat();
  const minute = 1 / 60;
  for (let h = 0; h < 24; h += minute) {
    const [a, b] = [flat(skyAt(h)), flat(skyAt(h + minute))];
    a.forEach((v, i) => {
      assert.ok(Number.isFinite(v) && v >= 0, `at ${h}`);
      assert.ok(Math.abs(v - b[i]) < 1, `a jump at ${h}`);
    });
    // There is always light enough to read by without the lamp.
    assert.ok(skyAt(h).desk[1] >= 0.24, `dark at ${h}`);
  }
  assert.deepEqual(skyAt(24), skyAt(0));
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);
  near(between(22, 6.8, 0.5), 2.4);
  near(between(6.8, 22, 0.5), 2.4);
  near(between(9.5, 17.2, 0.5), 13.35);
  near(between(17.2, 17.2, 1), 17.2);
});

test('exposure settles in one frame with reduced motion and at the same rate at different frame rates', async () => {
  const { Exposure } = await vite.ssrLoadModule('/src/room/picture.ts');
  const eye = new Exposure();
  eye.adapt(false, 1.2, 0);
  assert.deepEqual([eye.close, eye.gain], [0, 1.2]);
  eye.adapt(true, 0.65, 0);
  assert.deepEqual([eye.close, eye.gain], [1, 0.65]);

  const samples = [24, 60, 120].map(hz => {
    const looking = new Exposure();
    looking.adapt(true, 0.65, 0);
    for (let i = 0; i < hz / 4; i++) looking.adapt(false, 1.2, 1 / hz);
    assert.ok(looking.gain > 0.65 && looking.gain < 1.2);
    assert.ok(looking.close > 0 && looking.close < 1);
    return looking;
  });
  for (const { close, gain } of samples) {
    assert.ok(Math.abs(close - samples[0].close) < 1e-10);
    assert.ok(Math.abs(gain - samples[0].gain) < 1e-10);
  }
});

test('bent over a book on a table out of doors one sees nothing else, whatever the window; looking up, one does', async () => {
  const [{ fills }, { Walker }, woods, summit] = await Promise.all(['room/fills', 'room/walk', 'woods/table', 'summit/table'].map(name => vite.ssrLoadModule(`/src/${name}.ts`)));
  for (const [grounds, { BOARD, TOP }] of [[paths, woods], [waysUp, summit]]) {
    for (const [w, h] of [[1280, 720], [1440, 900], [1024, 768], [3440, 1440], [844, 390], [390, 844], [820, 1180]]) {
      const camera = new PerspectiveCamera(40, 1, 0.05, 400), walker = new Walker(camera, grounds);
      walker.resize(w, h);
      const seen = pitch => { walker.sitDown(pitch); return fills(camera, BOARD, TOP); };
      assert.ok(seen(grounds.reading), `${w} × ${h}`);
      for (const pitch of [grounds.ahead, -0.35, 0, 0.6]) assert.ok(!seen(pitch), `${w} × ${h}, ${pitch}`);
      // Between the two there is one moment from which on more is to be seen.
      const rising = Array.from({ length: 60 }, (_, i) => seen(grounds.reading + (i / 59) * (grounds.ahead - grounds.reading)));
      assert.ok(!rising.slice(rising.indexOf(false)).includes(true));
    }
  }
});

test('the sun comes in through the windows, but never onto the desk', () => {
  const { HALL, PANES } = light;
  /** Is the sun seen from here? As in light.ts, but for bars, bookcases and chairs. */
  const lit = (x, y, z, [a, b, c]) => {
    const way = (Math.sign(a) * (HALL.WALL - 0.02) - x) / a;
    const cell = Math.floor((HALL.FIRST - (z + c * way)) / HALL.CELL);
    const mid = HALL.FIRST - (cell + 0.5) * HALL.CELL;
    return cell >= -PANES.before && cell < HALL.STACKS && Math.abs(z + c * way - mid) < PANES.w && Math.abs(y + b * way - PANES.y) < PANES.h;
  };
  let hours = 0;
  for (let h = 0; h < 24; h += 0.05) {
    if (!sky.skyAt(h).sun[0]) continue;
    const way = sky.sunAt(h);
    assert.ok(way[1] > 0, `sun below the ground at ${h}`);
    for (let x = -0.95; x <= 0.95; x += 0.1) for (let z = -0.62; z <= 0.36; z += 0.07) assert.ok(!lit(x, -HALL.FLOOR, z, way), `sun on the desk at ${h.toFixed(2)}`);
    let floor = false;
    for (let x = -4.4; x <= 4.4; x += 0.1) floor ||= lit(x, 0, HALL.FIRST - 1.5 * HALL.CELL, way);
    hours += floor ? 0.05 : 0;
  }
  assert.ok(hours > 6, `sun on the floor for ${hours} hours`);
});

test('every sound is there, no longer than it says', async () => {
  const code = await readFile(new URL('../src/sound.ts', import.meta.url), 'utf8');
  const files = await readdir(new URL('../public/sound/', import.meta.url));
  // The pines sigh in the same wind as the crowns in the woods.
  for (const s of ambience.SOUNDS) assert.ok(files.includes(`${s === 'pines' ? 'leaves' : s}.mp3`), s);
  // Constant bit rates: the length follows from the size.
  const length = async (name, rate) => (await readFile(new URL(`../public/sound/${name}.mp3`, import.meta.url))).length / (rate * 125);
  for (const [name, rate] of [['rain', 80], ['fire', 64], ['clock', 48], ['sea', 64], ['breeze', 64], ['crickets', 64], ['brook', 64], ['leaves', 64], ['wind', 64], ['chimes', 64]]) {
    const said = +code.match(new RegExp(`${name}: \\{ length: ([\\d.]+)`))[1];
    const real = await length(name, rate);
    assert.ok(real > said + 0.3 && real < said + 0.8, `${name}: ${said} of ${real}`);
  }
  for (const [list, name, many, rate] of [['PAGES', 'pages', 7, 64], ['WAVES', 'waves', 4, 80], ['CALLS', 'gulls', 5, 64], ['SONGS', 'birds', 6, 64], ['OWLS', 'birds', 2, 64], ['TEA', 'tea', 2, 64], ['BELL', 'bell', 1, 80]]) {
    const [text] = code.slice(code.indexOf(`const ${list} =`)).split(';', 1);
    const ends = [...text.matchAll(/\[(\d[\d.]*), (\d[\d.]*)\]/g)].map(m => +m[1] + +m[2]);
    assert.equal(ends.length, many, name);
    assert.ok(Math.max(...ends) < await length(name, rate), name);
  }
});

/* ---------- The beach ---------- */

test('a letter in a bottle is a few whole sentences, or verses, that can be seen where its book then lies open', () => {
  const bare = s => s.replace(/[_|\s]|^> |^#+~? |^@ /gm, '');
  // The smaller the screen, the larger the type, and the less there is on two pages.
  for (const scale of [1, 1.2, 1.45, 1.7]) for (const book of library) {
    const all = texts[book.id].map(bare);
    let found = 0;
    for (let i = 1; i <= 24; i++) {
      const n = 2 * Math.ceil((i / 24) * (places.lastPage(book) / 2));
      const here = lie(book, n);
      const { part } = places.find(book, n);
      const spread = page.compose(here, measure, scale);
      for (const luck of [0, 0.4, 0.999]) {
        const words = places.quote(here, book.lang, luck, page.legible(spread));
        if (words === null) continue;
        found++;
        const where = `${book.id}, ${n} ×${scale}: ${words}`;
        assert.ok(words.length >= 10 && words.length <= (book.lang === 'en' ? 190 : 56), where);
        assert.ok(!/[_|#@]|^> /.test(words), where);
        for (const [a, b] of ['“”', '「」', '（）', '()']) assert.equal(words.split(a).length, words.split(b).length, where);
        assert.ok(all[part].includes(bare(words)), where);
        assert.ok(bare(wordsOf(spread)).includes(bare(words)), `not on the open pages: ${where}`);
      }
    }
    assert.ok(found > 24, `${book.id} ×${scale} has only ${found}`);
  }
});

test('sun and moon stand over the sea, before the reader, and one of them is always up or near it', () => {
  for (let h = 0; h < 24; h += 0.05) {
    const [sun, moon] = [heaven.sunAt(h), heaven.moonAt(h)];
    for (const way of [sun, moon]) {
      assert.ok(Math.abs(way.length() - 1) < 1e-6);
      if (way.y > 0) assert.ok(way.z < 0, `behind the reader at ${h.toFixed(2)}`);
    }
    assert.ok(Math.max(sun.y, moon.y) > -0.15, `neither at ${h.toFixed(2)}`);
    const { haze, lantern } = heaven.hourAt(h);
    assert.ok(haze > 0 && lantern > 0.099 && lantern < 1.001);
  }
  assert.ok(heaven.sunAt(12).y > 0.7 && heaven.sunAt(22).y < -0.5);
});

test('the sand runs on without a step, and no wave reaches the lounger', () => {
  const { ground, outAt, reachOf, REACH, waterline } = coast;
  for (let x = -REACH; x <= REACH; x += 1.7) {
    for (let z = waterline(x) - 40; z < 60; z += 0.05) assert.ok(Math.abs(ground(x, z) - ground(x, z + 0.05)) < 0.045, `a step at ${x}, ${z}`);
    assert.ok(ground(x, waterline(x) - 1) < 0 && ground(x, waterline(x) + 1) > 0);
  }
  for (let clock = 0; clock < 700; clock += 0.31) for (const x of [-50, -7, 0, 12, 44]) assert.ok(reachOf(x, clock) < coast.MAX_WASH);
  assert.ok(outAt(0, -2) < -7);
});

test('the sound of a breaker precedes the same wave washing up the beach', () => {
  const { breaking, breakLead, reachOf, REACH } = coast;
  assert.ok(breakLead(0.4) < breakLead(1.25));
  for (let x = -REACH; x <= REACH; x += 8) {
    for (const { size, after } of breaking(x, 0, 300)) {
      const arrival = after + breakLead(size);
      const peak = arrival + 7.4 * 0.32;
      const high = reachOf(x, peak);
      assert.ok(Math.abs(high - (1.2 + 3.3 * size)) < 1e-8);
      assert.ok(reachOf(x, peak - 0.5) < high);
      assert.ok(reachOf(x, peak + 0.5) < high);
    }
  }
});

test('every wave is heard once, whichever way the time is cut', () => {
  const { breaking } = coast;
  for (const x of [-40, 0, 23]) {
    const whole = breaking(x, 100, 400).map(w => 100 + w.after);
    const pieces = [];
    for (let t = 100; t < 400; t += 0.75) for (const w of breaking(x, t, Math.min(400, t + 0.75))) pieces.push(t + w.after);
    assert.equal(pieces.length, whole.length);
    whole.sort((a, b) => a - b).forEach((t, i) => assert.ok(Math.abs(t - pieces[i]) < 1e-9));
    assert.ok(whole.length > 38 && whole.length < 48, `${whole.length} waves`);
  }
});

test('one can walk anywhere along the bay, and through nothing', () => {
  const { sands, things } = stroll;
  const { keepClear, findWay, out, seat } = sands;
  const P = out.constructor;
  let seed = 5;
  const chance = (a, b) => { seed = (seed * 16807) % 2147483647; return a + (seed / 2147483647) * (b - a); };
  const free = (x, z) => things.every(([a, b, r]) => Math.hypot(x - a, z - b) > r + 0.2);
  assert.ok(free(out.x, out.y), 'getting up');
  assert.ok(!free(seat.x, seat.z));
  let from = out.clone();
  for (let i = 0; i < 400; i++) {
    const far = i % 2 ? 6 : 58;
    const to = keepClear(new P(chance(-far, far), chance(-far, far * 0.6)), null);
    assert.ok(free(to.x, to.y), `${to.x}, ${to.y}`);
    let at = from;
    for (const next of findWay(from.clone(), to.clone())) {
      const steps = Math.ceil(at.distanceTo(next) / 0.05);
      for (let k = 0; k <= steps; k++) {
        const x = at.x + ((next.x - at.x) * k) / steps, z = at.y + ((next.y - at.y) * k) / steps;
        if (steps) assert.ok(free(x, z), `from ${from.toArray()} to ${to.toArray()} through ${x.toFixed(2)}, ${z.toFixed(2)}`);
      }
      at = next;
    }
    assert.ok(at.distanceTo(to) < 1e-6, `no way from ${from.toArray()} to ${to.toArray()}`);
    from = to;
  }
});

/* ---------- The woods ---------- */

test('in the woods the light comes from ahead at every hour, and never jumps', () => {
  const flat = h => Object.values(hours.hourAt(h)).flat();
  const minute = 1 / 60;
  for (let h = 0; h < 24; h += minute) {
    const way = hours.wayTo(hours.hourAt(h));
    assert.ok(Math.abs(way.length() - 1) < 1e-6 && way.y > 0 && way.z < 0, `at ${h}`);
    const [a, b] = [flat(h), flat(h + minute)];
    a.forEach((v, i) => assert.ok(Number.isFinite(v) && Math.abs(v - b[i]) < 5, `a jump at ${h}`));
  }
  assert.deepEqual(hours.hourAt(24), hours.hourAt(0));
});

test('nothing stands on the paths, in the brook, in the cabin or where the reader sits', () => {
  const { brook, breadth, CABIN, toCabin, trailAt, trees, young, rocks } = land;
  assert.ok(trees.length > 200);
  for (const { x, z, r } of trees) {
    const [a, b] = toCabin(x, z), near = brook.near(x, z), where = `a tree at ${x.toFixed(1)}, ${z.toFixed(1)}`;
    assert.ok(Math.hypot(x, z) > 3, where);
    assert.ok(Math.abs(a) > CABIN.wide + r || b < -CABIN.deep - r || b > CABIN.deep + CABIN.porch + r, where);
    assert.ok(near.far > breadth(near.along) - 0.1, where);
    assert.ok(trailAt(x, z) > 0.4 + r, where);
  }
  for (const { x, z } of [...young, ...rocks]) assert.ok(Math.hypot(x, z) > 1.6);
});

test('the table and the chair stand on the porch of the cabin, under its eaves, and look out', () => {
  const { CABIN, footing, toCabin } = land;
  // The corners of the table, and the chair with its back to the wall.
  for (const [x, z] of [[-0.8, -0.55], [0.8, -0.55], [0.8, 0.35], [-0.8, 0.35], [-0.35, 1.4], [0.35, 1.4]]) {
    const [a, b] = toCabin(x, z), where = `${x}, ${z}`;
    assert.ok(Math.abs(a) < CABIN.wide && b > CABIN.deep + 0.3 && b < CABIN.deep + CABIN.porch, `on the porch at ${where}`);
    assert.ok(b < porch.EAVE.z - 0.5, `under the roof at ${where}`);
    assert.equal(footing(x, z), CABIN.floor);
  }
  assert.ok(toCabin(0, -5)[1] > toCabin(0, 0)[1], 'the wall is behind the reader');
  assert.ok(paths.seat.y > CABIN.floor + 1 && paths.seat.y < porch.EAVE.y - 0.4);
});

test('the reader can walk from the table to the books, over the bridge and into the glade', () => {
  const { BRIDGE, CABIN, footing, fromCabin, GLADE, standable } = land;
  const start = paths.out.clone(), at = (x, z) => paths.keepClear(start.clone().set(x, z), null);
  assert.ok(standable(start.x, start.y));
  const shelf = at(...fromCabin(porch.CASE.x, CABIN.deep + 1.26));
  assert.ok(Math.abs(footing(shelf.x, shelf.y) - CABIN.floor) < 0.01, 'on the porch');
  for (const goal of [shelf, at(BRIDGE.x, BRIDGE.z), at(BRIDGE.x + 9 * BRIDGE.dx, BRIDGE.z + 9 * BRIDGE.dz), at(GLADE.x, GLADE.z), at(20, -50), at(-38, -20)]) {
    const way = paths.findWay(start, goal);
    assert.ok(way.at(-1).distanceTo(goal) < 0.8, `${goal.toArray()} ends at ${way.at(-1).toArray()}`);
    let from = start, high = footing(from.x, from.y);
    for (const to of way) {
      const n = Math.ceil(from.distanceTo(to) / 0.1);
      for (let i = 1; i <= n; i++) {
        const p = from.clone().lerp(to, i / n), y = footing(p.x, p.y);
        assert.ok(standable(p.x, p.y) || i === n, `through something at ${p.toArray()}`);
        assert.ok(Math.abs(y - high) < 0.4, `a step of ${(y - high).toFixed(2)} at ${p.toArray()}`);
        high = y;
      }
      from = to;
    }
  }
});

test('whoever walks on blindly through the woods is led round what stands there', () => {
  for (let r = 0; r < 40; r++) {
    let here = paths.out.clone(), way = r * 0.7;
    for (let i = 0; i < 500; i++) {
      if (i % 60 === 0) way += Math.sin(r * 9 + i) * 1.5;
      const next = here.clone().set(here.x + Math.cos(way) * 0.06, here.y + Math.sin(way) * 0.06);
      paths.keepClear(next, here);
      assert.ok(land.standable(next.x, next.y) && next.distanceTo(here) < 0.12);
      here = next;
    }
  }
});

/* ---------- The summit ---------- */

test('clouds keep travelling down the valley while small curls rise and fall without drifting away', async () => {
  const { cloudDrift } = await vite.ssrLoadModule('/src/summit/clouds.ts');
  const flow = new Vector4(), previous = new Vector4();
  cloudDrift(0, previous);
  assert.deepEqual(previous.toArray(), [0, 0, 0, 0]);
  for (let i = 1; i <= 3600; i++) {
    cloudDrift(i / 3, flow);
    const speed = (flow.x - previous.x) * 3;
    assert.ok(speed > 2 && speed < 4.5 && flow.y > previous.y);
    assert.ok(Math.abs(flow.z) < 8 && Math.abs(flow.w) < 5);
    previous.copy(flow);
  }
  cloudDrift(1200, flow);
  assert.ok(previous.equals(flow));
});

test('on the summit the sun comes from behind on the left, and sets beside the mountains', () => {
  const { sunAt, moonAt, hourAt } = hoursUp;
  const aside = way => Math.atan2(way.x, -way.z) * 180 / Math.PI;
  const minute = 1 / 60;
  for (let h = 0; h < 24; h += minute) {
    const [sun, moon] = [sunAt(h), moonAt(h)];
    for (const way of [sun, moon]) {
      assert.ok(Math.abs(way.length() - 1) < 1e-6);
      // Never over the peaks: there it would leave the snow dark.
      if (way.y > 0) assert.ok(aside(way) < -39 && aside(way) > -151, `${aside(way)} at ${h.toFixed(2)}`);
    }
    assert.ok(Math.max(sun.y, moon.y) > -0.12, `neither at ${h.toFixed(2)}`);
    const [a, b] = [hourAt(h), hourAt(h + minute)];
    for (const k in a) assert.ok(Number.isFinite(a[k]) && Math.abs(a[k] - b[k]) < 0.45, `${k} jumps at ${h.toFixed(2)}`);
    // The clouds stay below the reader, and do not sink away.
    assert.ok(a.level < -120 && a.level > -200 && a.lamps >= 0 && a.lamps <= 1);
  }
  assert.ok(aside(sunAt(ambience.TIMES.dawn)) < -90 && aside(sunAt(ambience.TIMES.dusk)) > -60);
  assert.deepEqual(hourAt(24), hourAt(0));
});

test('from the table one can walk to the bell and the cairn, and nowhere over the brink', () => {
  const { BELL, CAIRN, footing, KNOLL, standable, TO_RING } = height;
  const start = waysUp.out.clone(), at = (x, z) => waysUp.keepClear(start.clone().set(x, z), null);
  assert.ok(standable(start.x, start.y), 'getting up');
  assert.ok(!standable(0, 0) && !standable(waysUp.seat.x, waysUp.seat.z));
  const bell = at(...TO_RING), cairn = at(CAIRN.x - 1.2, CAIRN.z - 0.6);
  assert.ok(Math.hypot(bell.x - BELL.x, bell.y - BELL.z) < 1.5, 'beside the bell');
  assert.ok(!standable(BELL.x, BELL.z), 'through the bell');
  assert.ok(Math.abs(footing(BELL.x, BELL.z)) < 0.05, 'the bell stands on level ground');
  assert.ok(Math.abs(footing(cairn.x, cairn.y) - KNOLL.y) < 0.3, 'on the knoll');
  // Whoever wants to go out over the clouds stops at the edge.
  const goals = [bell, cairn, at(0, -30), at(-40, 0), at(25, 25)];
  for (const goal of goals) for (const [here, there] of [[start, goal], [goal, bell]]) {
    const way = waysUp.findWay(here.clone(), there.clone());
    if (here.distanceTo(there) > 0.01) assert.ok(way.at(-1).distanceTo(there) < 0.8, `${there.toArray()} ends at ${way.at(-1)?.toArray()}`);
    let from = here, high = footing(from.x, from.y);
    for (const to of way) {
      const n = Math.ceil(from.distanceTo(to) / 0.1);
      for (let i = 1; i <= n; i++) {
        const p = from.clone().lerp(to, i / n), y = footing(p.x, p.y);
        // Ways are looked at every 11 cm, so that they may shave a corner; one is given 27 cm of room there.
        assert.ok(i === n || [[0, 0], [0.04, 0], [-0.04, 0], [0, 0.04], [0, -0.04]].some(([a, b]) => standable(p.x + a, p.y + b)), `through something at ${p.toArray()}`);
        assert.ok(Math.abs(y - high) < 0.45, `a step of ${(y - high).toFixed(2)} at ${p.toArray()}`);
        high = y;
      }
      from = to;
    }
  }
});

test('the tent is pitched beside the table: on level ground, away from the brink, and not before the mountains', () => {
  const { AT_TENT, beyond, footing, standable, TENT, toTent } = height;
  const [c, s] = [Math.cos(TENT.turn), Math.sin(TENT.turn)];
  const out = (x, z) => [TENT.x + x * c + z * s, TENT.z - x * s + z * c];
  const eye = waysUp.seat;
  for (const x of [-1, 0, 1]) for (const z of [-1, 0, 1]) {
    const here = out(x * TENT.wide, z * TENT.long);
    toTent(...here).forEach((v, i) => assert.ok(Math.abs(v - [x * TENT.wide, z * TENT.long][i]) < 1e-9));
    assert.ok(beyond(...here) < -0.6, `${here} is ${beyond(...here)} from the brink`);
    assert.ok(Math.abs(footing(...here)) < 0.06, `${footing(...here)} at ${here}`);
    assert.ok(!standable(...here), 'through the canvas');
    const aside = Math.atan2(here[0] - eye.x, eye.z - here[1]) * 180 / Math.PI, far = Math.hypot(here[0] - eye.x, here[1] - eye.z);
    assert.ok(aside > 27, `${aside} degrees from straight ahead`);
    if (!x) assert.ok(Math.atan2(TENT.high - eye.y, far) * 180 / Math.PI < 1.5, 'as high as the horizon');
  }
  assert.ok(Math.hypot(TENT.x, TENT.z) < 4.5, 'beside the table');
  // One can go and look in at the door.
  assert.ok(standable(...AT_TENT) && toTent(...AT_TENT)[1] > TENT.long);
  const way = waysUp.findWay(waysUp.out.clone(), waysUp.out.clone().set(...AT_TENT));
  assert.ok(way.at(-1).distanceTo(waysUp.out.clone().set(...AT_TENT)) < 0.5);
});

test('step by step one gets down the stairs to the knoll, and up again', () => {
  const { KNOLL, stairAt, standable } = height;
  const [x, , z] = stairAt(-0.8);
  for (const [from, to] of [[[x, z], [KNOLL.x, KNOLL.z]], [[KNOLL.x, KNOLL.z], [x, z]]]) {
    let here = waysUp.out.clone().set(...from);
    assert.ok(standable(here.x, here.y));
    const goal = here.clone().set(...to);
    for (let i = 0; i < 400 && here.distanceTo(goal) > 0.1; i++) {
      const next = here.clone().add(goal.clone().sub(here).setLength(0.05));
      here = waysUp.keepClear(next, here);
    }
    assert.ok(here.distanceTo(goal) < 0.2, `stuck at ${here.toArray()}`);
  }
});

test('whoever walks on blindly on the summit does not fall', () => {
  const { beyond, footing, KNOLL, onStairs, standable } = height;
  for (let r = 0; r < 40; r++) {
    let here = waysUp.out.clone(), way = r * 0.7;
    for (let i = 0; i < 500; i++) {
      if (i % 60 === 0) way += Math.sin(r * 9 + i) * 1.5;
      const next = here.clone().set(here.x + Math.cos(way) * 0.06, here.y + Math.sin(way) * 0.06);
      waysUp.keepClear(next, here);
      assert.ok(standable(next.x, next.y) && next.distanceTo(here) < 0.12);
      assert.ok(Math.abs(footing(next.x, next.y) - footing(here.x, here.y)) < 0.45);
      assert.ok(beyond(next.x, next.y) < -0.5 || Math.abs(onStairs(next.x, next.y).off) < 1 || Math.hypot(next.x - KNOLL.x, next.y - KNOLL.z) < KNOLL.r, `over the brink at ${next.toArray()}`);
      here = next;
    }
  }
});

test('the language is the one asked for, else the one chosen, else the browser\u2019s', async () => {
  const { resolve } = await vite.ssrLoadModule('/src/i18n.ts');
  assert.equal(resolve('en', 'zh', ['zh-CN']), 'en');
  assert.equal(resolve(null, 'zh', ['en-US']), 'zh');
  assert.equal(resolve('fr', 'de', ['zh-TW', 'en']), 'zh');
  assert.equal(resolve(null, null, ['en-GB', 'zh-CN']), 'en');
  assert.equal(resolve(null, null, ['ja', 'zh-Hant-HK', 'en']), 'zh');
  assert.equal(resolve(null, null, ['ja', 'fr']), 'en');
  assert.equal(resolve(null, null, []), 'en');
});

test('everything written in index.html can be said in both languages', async () => {
  const { PAGE } = await vite.ssrLoadModule('/src/i18n.ts');
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const unescape = text => text.replaceAll('&#10;', '\n');
  const used = new Set();
  // The Chinese in the file is what is read before the script runs, so the two must agree.
  for (const [, key, text] of html.matchAll(/ data-t="([\w-]+)"[^>]*>([^<]*)</g)) {
    used.add(key);
    assert.equal(unescape(text), PAGE[key][0], key);
  }
  for (const [data, attribute] of [['data-t-label', 'aria-label'], ['data-t-placeholder', 'placeholder']]) {
    for (const [tag, key] of html.matchAll(new RegExp(`<[^>]* ${data}="([\\w-]+)"[^>]*>`, 'g'))) {
      used.add(key);
      assert.equal(unescape(new RegExp(` ${attribute}="([^"]*)"`).exec(tag)[1]), PAGE[key][0], key);
    }
  }
  // Nothing Chinese is left unmarked, but for the name by which Chinese readers find their language.
  const rest = html.replace(/<([a-z0-9]+)[^>]* data-t="[^"]*"[^>]*>[^<]*<\/\1>/g, '')
    .replace(/<[^>]* data-t-(label|placeholder)="[^"]*"[^>]*>/g, '')
    .replace(/<legend>语言 · Language<\/legend>|<span lang="zh-CN">中文<\/span>|<!--[^]*?-->/g, '');
  assert.doesNotMatch(rest, /\p{Script=Han}/u);
  // The names of the sounds are said by the keys that switch them, too.
  for (const key of Object.values(ambience.SOUNDS)) assert.ok(PAGE[key], key);
  assert.deepEqual([...used].sort(), Object.keys(PAGE).sort());
  // In English, Chinese stays only where it names what a Chinese app writes.
  for (const [key, [, en]] of Object.entries(PAGE)) assert.doesNotMatch(en.replace(/微信读书|个笔记|[《》]/g, ''), /\p{Script=Han}/u, key);
});

test('what was marked is counted in either language', async () => {
  const { countOf } = await vite.ssrLoadModule('/src/panel.ts');
  const mark = (text, note = '') => ({ chapter: '', text, note, date: '' });
  assert.equal(countOf([]), '还没有划线');
  assert.equal(countOf([mark('甲', '乙')]), '1 条划线 · 1 条想法');
  assert.equal(countOf([], 'en'), 'No highlights yet');
  assert.equal(countOf([mark('a'), mark('b', 'c')], 'en'), '2 highlights · 1 thought');
  assert.equal(countOf([mark('', 'c'), mark('', 'd')], 'en'), '2 thoughts');
});
