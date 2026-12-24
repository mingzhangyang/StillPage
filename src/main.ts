import { Desk, dayOf, SHELF } from './desk';
import { anywhere, compose, copyWhole, draw, flow, lay, type Measure, SIZE, SPREAD, type Spread } from './page';
import { countOf, setUpPanel } from './panel';
import type { Passage } from './passages';

const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

/** Some browsers forbid even asking for storage. */
function storage(): Storage | null {
  try {
    return localStorage;
  } catch {
    return null;
  }
}

/** One book per local calendar day; `?p=<id>` opens a specific passage. */
const desk = new Desk(storage(), dayOf(new Date()), new URLSearchParams(location.search).get('p'));

/* ---------- The open spread ---------- */

const print = document.querySelector<HTMLElement>('.print')!;
const text = byId('text');
const pen = document.createElement('canvas').getContext('2d')!;
const measure: Measure = (font, words) => {
  pen.font = font;
  return pen.measureText(words).width;
};
let open: Passage;
let from = 0;
let scale = 1;
let spread: Spread;
const set = () => {
  spread = compose(open, measure, scale, from);
  lay(text, spread);
};
/** Small screens show the book smaller, so its type is set larger. */
const scaleFor = (unit: number) => Math.round(Math.min(Math.max(16 / (SIZE * unit), 1), 1.7) * 20) / 20;

const nameOf = (p: Passage) => (p.lang === 'en' ? p.book : `《${p.book}》`);
const named = (p: Passage) => {
  print.setAttribute('aria-label', [nameOf(p), p.author].filter(Boolean).join(' '));
};

/** A tab opened in the background waits, instead of building a room nobody sees. */
function whenVisible(): Promise<void> {
  if (!document.hidden) return Promise.resolve();
  return new Promise((resolve) =>
    document.addEventListener('visibilitychange', () => resolve(), { once: true }),
  );
}

copyWhole(text);

// Without WebGL, or if the room fails to load, the page is still there to read.
whenVisible()
  .then(() => import('./room'))
  .then(({ enterRoom }) =>
    enterRoom({
      canvas: byId<HTMLCanvasElement>('room'),
      print,
      spread: SPREAD,
      look: byId<HTMLButtonElement>('look'),
      mine: byId<HTMLButtonElement>('mine'),
      hint: byId('hint'),
      card: byId('card'),
      curtain: byId('curtain'),
      books: desk.books,
      own: () => desk.mine,
      ownRoom: SHELF,
      desk: () => desk.ids,
      place(id) {
        const gone = desk.open(id);
        desk.save();
        return gone;
      },
      open(id, unit) {
        open = desk.passage(id);
        // One's own book falls open somewhere else each time.
        from = open.marks ? anywhere(open.marks, Math.random()) : 0;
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
        const p = desk.passage(id);
        return { title: nameOf(p), line: [p.author, p.marks ? countOf(p.marks) : p.heading.replace(/\u3000/g, ' ')].filter(Boolean).join(' · ') };
      },
    }),
  )
  .then((room) => {
    setUpPanel(byId<HTMLDialogElement>('import'), byId<HTMLButtonElement>('mine'), desk, room);
    room.say('拖动环顾四周 · 滚轮抬头低头', 5000);
  })
  .catch((error: unknown) => {
    console.warn('Showing the page without the room:', error);
    open ??= desk.passage(desk.ids[0]);
    named(open);
    flow(text, open);
    document.body.classList.add('flat');
  })
  .finally(() => document.body.classList.remove('loading'));
