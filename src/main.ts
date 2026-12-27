import { Ambience, isPlace, type Where } from './ambience';
import { Desk, dayOf, NOTEBOOK, SHELF } from './desk';
import { keepLang, type Lang, lang, tr, translate } from './i18n';
import type { Book } from './library';
import { heard, setUpMood } from './mood';
import { compose, copyWhole, draw, flow, lay, leaf, legible, type Measure, type Passage, SIZE, SPREAD, type Spread } from './page';
import { countOf, setUpPanel } from './panel';
import { fractionRead, gather, lastPage, onward, quote, read, type Spot } from './places';
import type { Host, Letter, Room } from './room';
import { Player } from './sound';
import { after, fit, isFirst, turn } from './turn';

const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

/** Some browsers forbid even asking for storage. */
function storage(kind: 'localStorage' | 'sessionStorage'): Storage | null {
  try {
    return window[kind];
  } catch {
    return null;
  }
}

translate();

/* ---------- Which book, and where it lies open ---------- */

/** `?p=<id>` opens a book, `&page=<n>` at that page; `?s=shore`, `?s=woods`, `?s=summit` or `?s=hall` says where. */
const asked = new URLSearchParams(location.search);
/** Excerpts had addresses before the library had whole books. */
const FORMER: Record<string, string> = { 'xue-er': 'lun-yu', 'wei-zheng': 'lun-yu' };
const wanted = asked.get('p');

/** One book per local calendar day. */
const desk = new Desk(storage('localStorage'), dayOf(new Date()), wanted && (FORMER[wanted] ?? wanted));

/** The page to open, when it is not to be just any: its number, or the very place where one was, and what was printed there. */
interface Bidden { id: string; page: number; from?: Spot; scale?: number }
const LAST = 'stillpage-page';
/** Have the same page again when this tab is loaded anew. */
function remember(): void {
  try {
    const { id, page, from, scale, spots } = open;
    if (spots.length) sessionStorage.setItem(LAST, JSON.stringify({ id, page, from, scale } satisfies Bidden));
  } catch { /* then it is another page */ }
}
let bidden: Bidden | null = asked.has('page') ? { id: desk.ids[0], page: Number(asked.get('page')) } : null;
try {
  // The browser may take the room away from a tab that stays in the background: after that, the same page again.
  const tab = storage('sessionStorage');
  const last = tab?.getItem(LAST);
  tab?.removeItem(LAST);
  if (last) bidden = JSON.parse(last) as Bidden;
} catch { /* then it is another page */ }

/** Books that lie open somewhere. Every time this page is loaded, that is somewhere else. */
const places = new Map<string, Passage>();
async function ready(id: string): Promise<void> {
  if (places.has(id) || id === NOTEBOOK.id || desk.own(id)) return;
  const book = desk.book(id);
  const last = lastPage(book);
  const { page: number = 0, from, scale } = bidden?.id === id ? bidden : {};
  const page = number > 0 ? Math.min(2 * Math.floor(number / 2) || 2, last) : 2 * Math.ceil(Math.random() * (last / 2)) || 2;
  try {
    places.set(id, from ? { ...book, ...onward(book, await gather(book, from), from), page: number, scale } : { ...book, ...await read(book, page), ...(number > 0 && { scale: 0 }) });
  } catch (error) {
    console.warn('No text:', error);
  }
}
/** What stands before and after may as well arrive while the reader reads. */
const lookAhead = ({ id, from, spots }: Passage) => { if (spots.length) void gather(desk.book(id), from, true).catch(() => {}); };
function passage(id: string): Passage {
  const nowhere = { chapter: '', page: 0, lines: [], continued: false, from: { part: 0, at: 0 }, spots: [] };
  if (id === NOTEBOOK.id) {
    // Somewhere else each time it is opened, unless a certain book was asked for.
    const at = desk.mine.findIndex((b) => b.id === desk.leaf);
    desk.leaf = null;
    const leaves = leaf(desk.mine, Math.random(), at);
    // Its name is the interface's, but what is written in it sets how it is read.
    const han = leaves.some((b) => b.marks.some((m) => /[一-鿿]/.test(m.text + m.note)));
    return { ...NOTEBOOK, ...nowhere, lang: lang === 'zh' || han ? 'zh-CN' : 'en', leaves };
  }
  const book = desk.book(id);
  return places.get(id) ?? { ...book, ...nowhere, lines: [`# ${book.book}`, tr('@ 没有取到这本书的文字，请检查网络后刷新', '@ The text did not arrive. Check your connection and reload.')] };
}

/* ---------- The open spread ---------- */

const print = document.querySelector<HTMLElement>('.print')!;
const text = byId('text');
const pen = document.createElement('canvas').getContext('2d')!;
const measure: Measure = (font, words) => {
  pen.font = font;
  return pen.measureText(words).width;
};
let open: Passage;
let scale = 1;
let spread: Spread;
/** The corners of the pages, by which a leaf is turned. */
const corners = { back: byId<HTMLButtonElement>('page-back'), on: byId<HTMLButtonElement>('page-on') };
const set = () => {
  fit(open, scale);
  spread = compose(open, measure, scale);
  lay(text, spread);
  const { activeElement } = document;
  corners.back.hidden = !open.spots.length || isFirst(open);
  corners.on.hidden = !after(open, spread);
  // Whoever turned the last leaf with a key goes on from the other corner.
  if (activeElement === corners.on && corners.on.hidden) corners.back.focus({ preventScroll: true });
  if (activeElement === corners.back && corners.back.hidden) corners.on.focus({ preventScroll: true });
};
/** Find the pages after these, or before them: null if there are none, or else what to do for them to lie open. */
async function leafOver(by: 1 | -1): Promise<(() => void) | null> {
  const here = open;
  if (!here.spots.length) return null;
  const next = turn(by, here, await gather(desk.book(here.id), here.from, true), measure, scale);
  return next && (() => {
    // A book somebody has read on in is there again until the day is over.
    if (!desk.arranged) desk.save();
    places.set(here.id, next);
    open = next;
    set();
    lookAhead(open);
  });
}
/** Small screens show the book smaller, so its type is set larger. */
const scaleFor = (unit: number) => Math.round(Math.min(Math.max(16 / (SIZE * unit), 1), 1.7) * 20) / 20;

const nameOf = (p: Pick<Book, 'lang' | 'book'>) => (p.lang === 'en' ? p.book : `《${p.book}》`);
const named = (p: Passage) => {
  print.lang = p.lang;
  print.setAttribute('aria-label', [p.leaves ? p.book : nameOf(p), p.author].filter(Boolean).join(' '));
};

/* ---------- Light and sound ---------- */

const ambience = new Ambience(storage('localStorage'));
const scene = asked.get('s');
if (isPlace(scene)) ambience.place = scene;
const player = new Player(`${import.meta.env.BASE_URL}sound/`);
const light = () => ({ hour: ambience.hour(new Date()), lamp: ambience.lamp });

/** Keep the light of the room to the clock on the wall, as long as somebody is there to see it. */
function follow(change: () => void): void {
  let clock = 0;
  const look = () => {
    clearInterval(clock);
    if (document.hidden) return;
    change();
    clock = window.setInterval(change, 5 * 60_000);
  };
  document.addEventListener('visibilitychange', look);
  look();
}

/** A tab opened in the background waits, instead of building a room nobody sees. */
function whenVisible(): Promise<void> {
  if (!document.hidden) return Promise.resolve();
  return new Promise((resolve) =>
    document.addEventListener('visibilitychange', () => resolve(), { once: true }),
  );
}

/* ---------- A message in a bottle ---------- */

let washedUp: { id: string; passage: Passage } | null = null;
async function letter(unit: (id: string) => number): Promise<Letter | null> {
  const others = desk.offered.filter((b) => !desk.ids.includes(b.id));
  for (let tries = 0; tries < 6; tries++) {
    const book = others[Math.floor(Math.random() * others.length)];
    try {
      const at = await read(book, 2 * Math.ceil(Math.random() * (lastPage(book) / 2)) || 2);
      const passage = { ...book, ...at };
      // Only what will be there to see when the book is opened, in type as large as this screen needs.
      const words = quote(at, book.lang, Math.random(), legible(compose(passage, measure, scaleFor(unit(book.id)))));
      if (!words) continue;
      washedUp = { id: book.id, passage };
      return { id: book.id, words, from: `${nameOf(book)}${tr(' ', ', ')}${book.author}`, lang: book.lang };
    } catch (error) {
      console.warn('No letter:', error);
      return null;
    }
  }
  return null;
}

/* ---------- The library, the beach, the woods and the summit ---------- */

copyWhole(text);

/** What the lamp and the clock do when they are touched. */
const touched = { lamp: () => {}, clock: () => {} };

const host: Host = {
  canvas: byId<HTMLCanvasElement>('room'),
  print,
  spread: SPREAD,
  corners: { all: byId('corners'), ...corners },
  look: byId<HTMLButtonElement>('look'),
  mine: byId<HTMLButtonElement>('mine'),
  shelf: byId('shelf'),
  mood: byId<HTMLButtonElement>('mood'),
  elsewhere: byId<HTMLButtonElement>('elsewhere'),
  light,
  touch: (what) => touched[what](),
  heard(what) {
    player.hear(what);
    if (what === 'bell' && !(ambience.on && ambience.sounds.includes('pages'))) room.say(ambience.on
      ? tr('在“光线与声音”里选上翻书声，就能听见钟声', 'Tick “Page turns” under Light & sound to hear the bell')
      : tr('按 M 打开声音，听钟声从山间传回来', 'Press M for sound, and hear the bell come back from the mountains'), 3200);
  },
  waves: (all) => player.waves(all),
  letter,
  follow({ id }) { if (washedUp?.id === id) places.set(id, washedUp.passage); },
  hint: byId('hint'),
  card: byId('card'),
  curtain: byId('curtain'),
  books: desk.books,
  own: () => desk.mine,
  ownRoom: SHELF,
  notebook: NOTEBOOK,
  turnTo: (id) => desk.turnTo(id),
  desk: () => desk.ids,
  place(id) {
    const gone = desk.open(id);
    desk.save();
    for (const other of gone) places.delete(other);
    return gone;
  },
  ready,
  leafOver,
  open(id, unit) {
    open = passage(id);
    scale = scaleFor(unit);
    named(open);
    set();
    lookAhead(open);
  },
  reset(unit) {
    if (scaleFor(unit) === scale) return false;
    scale = scaleFor(unit);
    set();
    return true;
  },
  draw: (sharp) => ({ canvas: draw(spread, sharp), fraction: host.fraction() }),
  fraction: () => (open.spots.length ? fractionRead(open.id, open.from) : 0.5),
  about(id) {
    const own = desk.own(id);
    const book = desk.book(id);
    return {
      title: nameOf(book),
      line: [book.author, own && countOf(own.marks)].filter(Boolean).join(' · '),
      bring: !own ? 'text' : own.marks.length ? tr('翻开笔记', 'Open my notes') : '',
    };
  },
};

const PLACES = { hall: () => import('./room/hall'), shore: () => import('./shore'), woods: () => import('./woods'), summit: () => import('./summit') };
/** From one place to the next, and round again. */
const OTHER: Record<Where, [Where, string]> = {
  hall: ['shore', tr('去海边', 'To the shore')],
  shore: ['woods', tr('去林中小屋', 'To the cabin')],
  woods: ['summit', tr('去山顶云海', 'To the summit')],
  summit: ['hall', tr('回图书馆', 'To the library')],
};
/** Switched on or off with a key: what is said of the lamp of each place. */
const LAMP = tr<(where: Where, on: boolean) => string>(
  (where, on) => `${{ hall: '台灯', shore: '提灯', woods: '马灯', summit: '风灯' }[where]}已${on ? '开' : '关'}`,
  (where, on) => `${{ hall: 'Desk lamp', shore: 'Lantern', woods: 'Hurricane lamp', summit: 'Storm lantern' }[where]} ${on ? 'on' : 'off'}`,
);
let room: Room;

/** Show the plain page: without WebGL, or if the room fails to load, it is still there to read. */
function flatten(error: unknown): void {
  console.warn('Showing the page without the room:', error);
  open ??= passage(desk.ids[0]);
  named(open);
  flow(text, open);
  document.body.classList.add('flat');
}

async function enter(where: Where): Promise<void> {
  const { classList, dataset } = document.body;
  dataset.place = where;
  classList.add('loading');
  host.elsewhere.textContent = OTHER[where][1];
  host.canvas.addEventListener('webglcontextlost', () => {
    if (!document.body.classList.contains('leaving')) remember();
  });
  try {
    const [{ enterRoom }, { place }] = await Promise.all([import('./room'), PLACES[where](), ready(desk.ids[0])]);
    host.curtain.classList.remove('on');
    room = await enterRoom(host, place);
  } finally {
    classList.remove('loading');
  }
}

/** Get up from the desk and go to the sea, into the woods or up a mountain, with the book open at the same page. */
async function goElsewhere(): Promise<void> {
  if (!room.free) return;
  document.body.classList.add('leaving');
  await room.leave();
  // The old canvas belongs to what was drawn on it.
  const canvas = host.canvas.cloneNode() as HTMLCanvasElement;
  host.canvas.replaceWith(canvas);
  host.canvas = canvas;
  document.body.classList.remove('leaving', 'placed');
  [ambience.place] = OTHER[ambience.place];
  ambience.save();
  void sound();
  try {
    await enter(ambience.place);
    room.light(light());
  } catch (error) {
    host.curtain.classList.remove('on');
    flatten(error);
  }
}

const change = () => room.light(light());
let night = false;
const sound = async () => {
  const { hour } = light();
  night = hour > 18.2 || hour < 5.9;
  const well = await player.play(ambience.on ? ambience.sounds : [], ambience.volume, night);
  if (!well) room.say(tr('有的声音没有取到，请检查网络后再试', 'Some sounds did not arrive. Check your connection and try again.'));
};

/**
 * The words are settled when the page is loaded, so another language is another loading, in the
 * same place. Books the reader has laid out stay, open at the same page; the usual ones may be others.
 */
function speak(next: Lang): void {
  if (next === lang) return;
  if (desk.arranged) desk.save();
  ambience.save();
  remember();
  const url = new URL(location.href);
  // What the address asked for has been had, and might no longer be where the reader is.
  for (const name of ['p', 'page', 's', 'lang']) url.searchParams.delete(name);
  if (!keepLang(next)) url.searchParams.set('lang', next);
  location.replace(url.href);
}

/** Books in both languages, or only in the reader's own: on a desk nobody has touched today, at once. */
let laying = Promise.resolve();
function offer(both: boolean): void {
  desk.both = both;
  if (desk.arranged) {
    room.say(tr('今天桌上的书保持不变，明天起生效', 'Your desk stays as you left it; this begins tomorrow'), 5000);
    return;
  }
  // One after the other, however fast the switch is flicked.
  laying = laying.then(async () => {
    const gone = desk.refresh();
    for (const id of gone) places.delete(id);
    if (gone.length) await room.restock(false);
  });
}

whenVisible()
  .then(() => enter(ambience.place))
  .then(() => {
    /** Whichever it is just now. */
    const here = {
      get free() { return !document.body.classList.contains('loading') && room.free; },
      restock: (yes: boolean) => room.restock(yes),
      say: (words: string, ms?: number) => room.say(words, ms),
      get shelf() {
        return ambience.place === 'hall'
          ? tr('右手边第一排书架', 'the first bookcase on your right')
          : tr('图书馆右手边第一排书架', 'the first bookcase on your right in the library');
      },
    };
    setUpPanel(byId<HTMLDialogElement>('import'), byId<HTMLButtonElement>('mine'), desk, here);
    const { open: openMood } = setUpMood(byId<HTMLDialogElement>('ambience'), byId<HTMLButtonElement>('mood'), ambience, () => {
      change();
      void sound();
    }, () => void sound(), { speak, offer, both: () => desk.both });
    touched.lamp = () => {
      ambience.lamp = !ambience.lamp;
      ambience.save();
      change();
    };
    touched.clock = openMood;
    host.elsewhere.addEventListener('click', () => void goElsewhere());
    addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || document.querySelector('dialog[open]') || document.body.classList.contains('loading')) return;
      const key = e.key.toLowerCase();
      if (key === 'l') {
        touched.lamp();
        room.say(LAMP(ambience.place, ambience.lamp), 1800);
      } else if (key === 'm') {
        ambience.play(!ambience.on);
        void sound();
        room.say(heard(ambience), 2600);
      }
    });
    follow(() => {
      if (document.body.classList.contains('loading')) return;
      change();
      // At nightfall other creatures are heard.
      const { hour } = light();
      if (ambience.on && night !== (hour > 18.2 || hour < 5.9)) void sound();
    });
    room.say(tr('拖动环顾四周 · 滚轮抬头低头 · 点书角翻页', 'Drag to look around · Scroll to look up and down · Click a corner to turn the page'), 7000);
  })
  .catch(flatten);
