import { Ambience } from './ambience';
import { Desk, dayOf, NOTEBOOK, SHELF } from './desk';
import type { Book } from './library';
import { heard, setUpMood } from './mood';
import { compose, copyWhole, draw, flow, lay, leaf, type Measure, type Passage, SIZE, SPREAD, type Spread } from './page';
import { countOf, setUpPanel } from './panel';
import { lastPage, read } from './places';
import { Player } from './sound';

const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

/** Some browsers forbid even asking for storage. */
function storage(kind: 'localStorage' | 'sessionStorage'): Storage | null {
  try {
    return window[kind];
  } catch {
    return null;
  }
}

/* ---------- Which book, and where it lies open ---------- */

/** `?p=<id>` opens a book, `&page=<n>` at that page. */
const asked = new URLSearchParams(location.search);
/** Excerpts had addresses before the library had whole books. */
const FORMER: Record<string, string> = { 'xue-er': 'lun-yu', 'wei-zheng': 'lun-yu' };
const wanted = asked.get('p');

/** One book per local calendar day. */
const desk = new Desk(storage('localStorage'), dayOf(new Date()), wanted && (FORMER[wanted] ?? wanted));

/** The page to open, when it is not to be just any: `<id> <page>`. */
const LAST = 'stillpage-page';
let bidden = asked.has('page') ? `${desk.ids[0]} ${asked.get('page')}` : '';
try {
  // The browser may take the room away from a tab that stays in the background: after that, the same page again.
  const tab = storage('sessionStorage');
  bidden = tab?.getItem(LAST) ?? bidden;
  tab?.removeItem(LAST);
} catch { /* then it is another page */ }

/** Books that lie open somewhere. Every time this page is loaded, that is somewhere else. */
const places = new Map<string, Passage>();
async function ready(id: string): Promise<void> {
  if (places.has(id) || id === NOTEBOOK.id || desk.own(id)) return;
  const book = desk.book(id);
  const last = lastPage(book);
  const [which, number] = bidden.split(' ');
  const page = which === id && Number(number) > 0 ? Math.min(2 * Math.floor(Number(number) / 2) || 2, last) : 2 * Math.ceil(Math.random() * (last / 2)) || 2;
  try {
    places.set(id, { ...book, ...await read(book, page) });
  } catch (error) {
    console.warn('No text:', error);
  }
}
function passage(id: string): Passage {
  const nowhere = { chapter: '', page: 0, lines: [], continued: false };
  if (id === NOTEBOOK.id) {
    // Somewhere else each time it is opened, unless a certain book was asked for.
    const at = desk.mine.findIndex((b) => b.id === desk.leaf);
    desk.leaf = null;
    return { ...NOTEBOOK, ...nowhere, leaves: leaf(desk.mine, Math.random(), at) };
  }
  const book = desk.book(id);
  return places.get(id) ?? { ...book, ...nowhere, lines: [`# ${book.book}`, '@ 没有取到这本书的文字，请检查网络后刷新'] };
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
const set = () => {
  spread = compose(open, measure, scale);
  lay(text, spread);
};
/** Small screens show the book smaller, so its type is set larger. */
const scaleFor = (unit: number) => Math.round(Math.min(Math.max(16 / (SIZE * unit), 1), 1.7) * 20) / 20;

const nameOf = (p: Pick<Book, 'lang' | 'book'>) => (p.lang === 'en' ? p.book : `《${p.book}》`);
const named = (p: Passage) => {
  print.setAttribute('aria-label', [p.leaves ? p.book : nameOf(p), p.author].filter(Boolean).join(' '));
};

/* ---------- Light and sound ---------- */

const ambience = new Ambience(storage('localStorage'));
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

copyWhole(text);
byId('room').addEventListener('webglcontextlost', () => {
  try {
    if (open.page) sessionStorage.setItem(LAST, `${desk.ids[0]} ${open.page}`);
  } catch { /* then it is another page */ }
});

/** What the lamp and the clock on the desk do when they are touched. */
const touched = { lamp: () => {}, clock: () => {} };

// Without WebGL, or if the room fails to load, the page is still there to read.
whenVisible()
  .then(() => Promise.all([import('./room'), ready(desk.ids[0])]))
  .then(([{ enterRoom }]) =>
    enterRoom({
      canvas: byId<HTMLCanvasElement>('room'),
      print,
      spread: SPREAD,
      look: byId<HTMLButtonElement>('look'),
      mine: byId<HTMLButtonElement>('mine'),
      shelf: byId('shelf'),
      mood: byId<HTMLButtonElement>('mood'),
      light,
      touch: (what) => touched[what](),
      heard: (what) => player.hear(what),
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
      open(id, unit) {
        open = passage(id);
        scale = scaleFor(unit);
        named(open);
        set();
      },
      reset(unit) {
        if (scaleFor(unit) === scale) return false;
        scale = scaleFor(unit);
        set();
        return true;
      },
      draw: (sharp) => draw(spread, sharp),
      about(id) {
        const own = desk.own(id);
        const book = desk.book(id);
        return {
          title: nameOf(book),
          line: [book.author, own && countOf(own.marks)].filter(Boolean).join(' · '),
          bring: !own ? '带回桌上' : own.marks.length ? '翻开笔记' : '',
        };
      },
    }),
  )
  .then((room) => {
    setUpPanel(byId<HTMLDialogElement>('import'), byId<HTMLButtonElement>('mine'), desk, room);
    const change = () => room.light(light());
    const sound = async () => {
      const well = await player.play(ambience.on ? ambience.sounds : [], ambience.volume);
      if (!well) room.say('有的声音没有取到，请检查网络后再试');
    };
    const { open: openMood } = setUpMood(byId<HTMLDialogElement>('ambience'), byId<HTMLButtonElement>('mood'), ambience, change, () => void sound());
    touched.lamp = () => {
      ambience.lamp = !ambience.lamp;
      ambience.save();
      change();
    };
    touched.clock = openMood;
    addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || document.querySelector('dialog[open]')) return;
      const key = e.key.toLowerCase();
      if (key === 'l') {
        touched.lamp();
        room.say(ambience.lamp ? '台灯已开' : '台灯已关', 1800);
      } else if (key === 'm') {
        ambience.play(!ambience.on);
        void sound();
        room.say(heard(ambience), 2600);
      }
    });
    follow(change);
    room.say('拖动环顾四周 · 滚轮抬头低头', 5000);
  })
  .catch((error: unknown) => {
    console.warn('Showing the page without the room:', error);
    open ??= passage(desk.ids[0]);
    named(open);
    flow(text, open);
    document.body.classList.add('flat');
  })
  .finally(() => document.body.classList.remove('loading'));
