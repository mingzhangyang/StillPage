import * as THREE from 'three';
import { tr } from '../i18n';
import { notebookSize, sizeOf, type Volume } from './books';
import { byKeys, middle } from './keys';
import { type Pick, type Print, sheetOf, tiltOf } from './picks';
import type { Breaker, Place, Sound, Stage } from './place';
import { between } from './sky';
import { placeText } from './text';
import { Walker } from './walk';

export type { Breaker, Place, Volume };

/** What the room asks of the page around it. */
export interface Host {
  canvas: HTMLCanvasElement;
  /** The real text; laid over the open book. */
  print: HTMLElement;
  /** Its size in CSS pixels. */
  spread: { width: number; height: number };
  /** Over the lower corners of the open pages: a button to turn back, and one to turn on, where there is anything to turn to. */
  corners: { all: HTMLElement; back: HTMLButtonElement; on: HTMLButtonElement };
  /** Raises the head, bends over the book, or leads back to the desk. */
  look: HTMLButtonElement;
  /** Opens the panel for books of the reader's own; the room only shows and hides it. */
  mine: HTMLButtonElement;
  /** Empty; the room puts a button in it for every book within reach. */
  shelf: HTMLElement;
  /** Opens the panel for light and sound; shown and hidden together with `mine`. */
  mood: HTMLButtonElement;
  /** Leads to the other place; likewise. */
  elsewhere: HTMLButtonElement;
  hint: HTMLElement;
  /** Names the book in the hand; holds `.bring` and `.back`. */
  card: HTMLElement;
  curtain: HTMLElement;

  /** The light to begin with: which hour it is, and whether the lamp on the desk is lit. */
  light: () => Light;
  /** Something within reach was touched. */
  touch: (what: 'lamp' | 'clock') => void;
  /** Something happened that can be heard. */
  heard: (what: Sound) => void;
  /** Waves are about to break. */
  waves: (all: Breaker[]) => void;
  /** What a message in a bottle says: some lines out of one of the books. `unit`: as for `open`, once that book lies there. */
  letter: (unit: (id: string) => number) => Promise<Letter | null>;
  /** Have that book opened just there. */
  follow: (letter: Letter) => void;

  /** Books of the library, in the order they stand on the shelves. */
  books: Volume[];
  /** The reader's own books, and how many there can be. */
  own: () => Volume[];
  ownRoom: number;
  /** What the reader marked in their own books, of which there is no text. */
  notebook: Volume;
  /** Have the notebook opened at one of these books; false if it is not one of them. */
  turnTo: (id: string) => boolean;
  /** What lies on the desk, the open book first. */
  desk: () => string[];
  /** A book was laid open on the desk: remember it, and answer with those that have to make room. */
  place: (id: string) => string[];
  /** Fetch the text of a book. `open` needs it, but makes do without. */
  ready: (id: string) => Promise<void>;
  /** Set the text of a book. `unit`: screen pixels to a pixel of `spread` while reading. */
  open: (id: string, unit: number) => void;
  /** Find the pages after those that lie open (1), or before them (-1): null if there are none, or else what has to be done to have their text instead. */
  leafOver: (by: 1 | -1) => Promise<(() => void) | null>;
  /** The same text for another screen; false if it can stay as it is. */
  reset: (unit: number) => boolean;
  /** The text as a picture, `sharp` pixels to a pixel of `spread`. */
  draw: (sharp: number) => Print;
  /** How much of the open book lies on the left. */
  fraction: () => number;
  /** Title and a line about a book, and what can be done with it: read its text, or something else with a name of its own, or nothing. */
  about: (id: string) => { title: string; line: string; bring: string };
}

export interface Light { hour: number; lamp: boolean }
export interface Letter { id: string; words: string; from: string; lang: string }
export interface Room {
  /** Let the light change to that of another hour, or of another lamp. */
  light: (to: Light) => void;
  /** The reader's hands are free and nothing is on its way. */
  readonly free: boolean;
  /** The reader's own books have changed: set out shelf and desk again, and look at the open book. */
  restock: (read: boolean) => Promise<void>;
  say: (text: string, ms?: number) => void;
  /** Go somewhere else: the curtain falls, and nothing is left here. */
  leave: () => Promise<void>;
}

const WALK_KEYS = ['w', 'a', 's', 'd'];
const ARROWS: Record<string, [number, number]> = { arrowleft: [0.16, 0], arrowright: [-0.16, 0], arrowup: [0, 0.16], arrowdown: [0, -0.16] };

const wait = (ms: number) => new Promise<void>((done) => { setTimeout(done, ms); });

/**
 * Browsers keep only a limited number of 3D contexts and drop the oldest, which
 * happens when many new tabs are open. Rebuild the room once its tab is seen again.
 */
function watchContext(canvas: HTMLCanvasElement, signal: AbortSignal): void {
  canvas.addEventListener('webglcontextlost', () => {
    if (!document.hidden) location.reload();
    else document.addEventListener('visibilitychange', () => location.reload(), { once: true });
  }, { signal });
}

/** Sit down somewhere: in the library, on the beach or in the woods. */
export async function enterRoom(host: Host, place: Place): Promise<Room> {
  const { canvas, print, corners, look, mine, mood, elsewhere, hint, card, curtain } = host;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
  renderer.toneMapping = place.tone;
  renderer.shadowMap.enabled = true;
  const { grounds, rest, words } = place;
  const { reading: READING, ahead: AHEAD, putting: PUTTING } = grounds;
  /** Ends everything that goes on here when the reader leaves. */
  const stay = new AbortController();
  const { signal } = stay;

  const camera = new THREE.PerspectiveCamera(40, 1, 0.05, place.far);
  const walker = new Walker(camera, grounds);
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const narrow = () => innerWidth < innerHeight;

  let stage: Stage | null = null;
  let busy = true; // hands full: a book is on its way
  let holding: Pick | null = null;
  let pending: (() => void) | null = null; // what the reader is walking over there for
  let keyed = false; // the reader uses the keyboard, not a pointer
  let keys: ReturnType<typeof byKeys> | null = null;
  let dawning = (_dt: number): boolean => false; // the light is changing
  let leafing = false; // a leaf is being turned
  let further: 1 | -1 | 0 = 0; // and then another one

  /* ---------- The text on the open book ---------- */

  // Known before there is a book to print it on, so the text can be read while the room loads.
  const first = host.desk()[0];
  const size = (() => {
    const n = host.books.findIndex((v) => v.id === first);
    return n >= 0 ? sizeOf(n, host.books[n].lang) : notebookSize();
  })();
  const sheet = () => sheetOf(stage?.picks.opened?.size ?? size, stage?.picks.tilt ?? tiltOf(size, host.fraction()));
  const unit = (on = sheet()) => (innerHeight / walker.readingHeight) * (on.width / host.spread.width);
  /** Two dots of the picture to each dot of the screen, or as near to it as memory allows. */
  const sharpness = () => THREE.MathUtils.clamp(unit() * Math.min(devicePixelRatio, 2) * 2, 1, 2);
  const layText = () => {
    // Only words that lie still under the eyes can be selected; screen readers always find them.
    const there = !stage || (walker.overBook && stage.picks.flat);
    if (print.classList.contains('away') === there) print.classList.toggle('away', !there);
    if (there || walker.reading) placeText(print, host.spread, sheet(), camera, innerWidth, innerHeight, rest);
  };

  /* ---------- Drawing: only while something moves ---------- */

  const SHARPNESS = [1, 0.8, 0.62, 0.5];
  let level = 0; // on a slower machine, sharpness is traded for a steady walk
  let slow = 0;
  let frame = 0;
  let last = 0;
  let frames = 0;
  let since = 0;
  let idle = false; // nothing moves but what always does
  const render = (still: boolean) => {
    if (!stage) return;
    const over = walker.overBook;
    // A page at rest is worth every pixel of the screen, however slow the machine: letters do not bear to be enlarged.
    const ratio = still && over ? Math.min(devicePixelRatio, 2) : Math.min(devicePixelRatio, 1.5) * SHARPNESS[level];
    if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio);
    stage.before(over, walker.neck);
    renderer.render(stage.scene, camera);
  };
  const draw = (now: number) => {
    // Waves do not need every frame the screen can show; over a page, on a slow machine, even fewer, as each is drawn in full.
    const pace = level && walker.overBook ? 62 : 30;
    if (idle && last && now - last < pace) { frame = requestAnimationFrame(draw); return; }
    const dt = last ? Math.min((now - last) / 1000, 0.1) : 1 / 60;
    let moving = walker.step(dt, calm.matches);
    label();
    let alive = false;
    if (stage) {
      if (pending && !walker.walking) {
        const there = pending;
        pending = null;
        there();
        moving = true;
      }
      if (stage.picks.tick(dt)) moving = true;
      if (dawning(dt)) moving = true;
      if (stage.picks.stirred) renderer.shadowMap.needsUpdate = true;
      alive = stage.live?.(dt, walker.neck, !walker.seated, walker.overBook) ?? false;
    }
    layText();
    render(!moving);
    frames++;
    if (idle === moving) { idle = !moving; since = now; frames = 0; }
    if (now - since > 500) {
      if (last && frames > 1) {
        slow = (frames * 1000) / (now - since) < (idle ? 720 / pace : 40) ? slow + 1 : 0;
        if (slow >= 3 && level < SHARPNESS.length - 1) { level++; slow = 0; }
      }
      since = now;
      frames = 0;
    }
    last = moving || alive ? now : 0;
    frame = moving || alive ? requestAnimationFrame(draw) : 0;
  };
  const wake = () => {
    idle = false;
    if (frame || signal.aborted) return;
    since = performance.now();
    frames = 0;
    frame = requestAnimationFrame(draw);
  };
  const resize = () => {
    renderer.setSize(innerWidth, innerHeight, false);
    walker.resize(innerWidth, innerHeight);
    if (stage) {
      stage.picks.arrange(narrow());
      if (host.reset(unit())) stage.picks.setType(host.draw(sharpness()));
    }
    wake();
  };

  /* ---------- One button, named after what it does from here ---------- */

  let quiet = 0;
  const say = (text: string, ms = 4200) => {
    hint.textContent = text;
    hint.classList.add('on');
    clearTimeout(quiet);
    quiet = window.setTimeout(() => hint.classList.remove('on'), ms);
  };
  let told = false;
  const label = () => {
    const text = !walker.seated ? words.back : walker.reading ? words.up : words.down;
    if (look.textContent !== text) look.textContent = text;
    look.hidden = !!holding || busy || !card.hidden;
    mine.hidden = look.hidden || !walker.seated || walker.reading || place.id !== 'hall';
    mood.hidden = elsewhere.hidden = look.hidden || walker.reading;
    const away = look.hidden || !walker.reading;
    if (corners.all.hidden !== away) { corners.all.hidden = away; if (stage) reachFor(); }
    keys?.show(!look.hidden && !walker.reading);
    if (!told && !walker.reading && !busy) {
      told = true;
      say(keyed ? words.keyed : words.around, 9000);
    }
  };

  // The text takes its place at once, so it can be read while the room loads.
  walker.resize(innerWidth, innerHeight);
  walker.step(0);
  host.open(first, unit(sheetOf(size)));
  layText();
  document.body.classList.add('placed');
  addEventListener('resize', resize, { signal });
  resize();

  /* ---------- Building the room ---------- */

  let fresh = true; // the text on the page is not on paper yet
  const built = await place.build({
    renderer, camera, books: host.books, own: host.ownRoom, notebook: host.notebook, calm: () => calm.matches,
    print(volume) {
      if (!fresh) host.open(volume.id, unit());
      fresh = false;
      return host.draw(sharpness());
    },
  });
  const { picks } = built;
  const byId = (id: string) => picks.list.find((k) => k.volume.id === id)!;
  const setOut = () => {
    built.shelve(host.own(), host.desk().includes(host.notebook.id));
    picks.lay(host.desk().map(byId));
  };
  picks.quick = calm.matches;
  calm.addEventListener('change', () => { picks.quick = calm.matches; wake(); }, { signal });
  picks.arrange(narrow());
  setOut();
  walker.step(0);

  /* The light: `from` one state it goes `to` another while `t` runs to 1. */
  let shown = { hour: host.light().hour, lamp: +host.light().lamp };
  let change: { from: typeof shown; to: typeof shown; t: number; ms: number } | null = null;
  built.setLight(shown.hour, shown.lamp);
  dawning = (dt) => {
    if (!change) return false;
    const { from, to, ms } = change;
    change.t = calm.matches ? 1 : Math.min(1, change.t + (dt * 1000) / ms);
    const t = THREE.MathUtils.smootherstep(change.t, 0, 1);
    shown = { hour: between(from.hour, to.hour, t), lamp: THREE.MathUtils.lerp(from.lamp, to.lamp, t) };
    built.setLight(shown.hour, shown.lamp);
    if (change.t < 1) return true;
    change = null;
    built.settled?.();
    return true;
  };

  await built.prepare();
  stage = built;
  busy = false;
  built.live?.(0, walker.neck, false, walker.overBook);
  render(false);
  watchContext(canvas, signal);
  wake();

  if (built.waves) {
    const EACH = 500;
    const listen = window.setInterval(() => { if (!document.hidden) host.waves(built.waves!(EACH / 1000, walker.neck)); }, EACH);
    signal.addEventListener('abort', () => clearInterval(listen));
  }

  /* ---------- What the pointer means ---------- */

  const ring = new THREE.Raycaster();
  const cast = (e: PointerEvent) => {
    ring.setFromCamera(new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2), camera);
    return ring.ray;
  };
  const pickAt = (e: PointerEvent): Pick | null => {
    const ray = cast(e);
    let limit = 10;
    for (const box of built.solid) {
      const at = ray.intersectBox(box, new THREE.Vector3());
      if (at) limit = Math.min(limit, at.distanceTo(ray.origin));
    }
    return picks.hit(ray, e.pointerType !== 'mouse', limit)?.pick ?? null;
  };
  /** What can be used, if nothing is in front of it; what is not within arm's reach only if there is a place to stand for it. */
  type What = keyof ReturnType<Stage['useful']>;
  const thingAt = (e: PointerEvent): { what: What; far: number } | null => {
    const ray = cast(e);
    let near = picks.hit(ray, false)?.far ?? Infinity;
    let found: { what: What; far: number } | null = null;
    for (const [what, { at, reach, stand }] of Object.entries(built.useful()) as [What, NonNullable<ReturnType<Stage['useful']>[What]>][]) {
      const local = ray.clone().applyMatrix4(at.clone().invert());
      for (const box of reach) {
        const far = local.intersectBox(box, new THREE.Vector3())?.distanceTo(local.origin) ?? Infinity;
        if (far < Math.min(near, stand ? 30 : 3.2)) { near = far; found = { what, far }; }
      }
    }
    return found;
  };

  /* ---------- Looking around ---------- */

  const within = (e: Event, what: string) => e.target instanceof Element && e.target.closest(what) !== null;
  const overText = (e: Event) => within(e, '.text');
  const overPanel = (e: Event) => within(e, 'button, dialog, #card');
  let drag: { id: number; x: number; y: number; far: number; corner: boolean } | null = null;
  let dragged = false; // the last touch moved the view, and is not a click on a corner
  let hovered: Pick | null = null;
  const point = (k: Pick | null, thing = false) => {
    document.body.classList.toggle('pointing', !!k || thing);
    if (k === hovered) return;
    if (hovered) hovered.hover = false;
    hovered = k;
    if (k) k.hover = true;
    wake();
  };

  addEventListener('pointerdown', (e) => {
    keyed = false;
    if (!overPanel(e)) keys?.leave();
    // A mouse over the text selects it; anywhere else, and with touch, it moves the view.
    const corner = within(e, '#corners');
    if (drag || e.button !== 0 || (overPanel(e) && !corner) || (e.pointerType === 'mouse' && overText(e))) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, far: 0, corner };
    dragged = false;
    if (e.pointerType === 'mouse') {
      e.preventDefault();
      getSelection()?.empty();
    }
  }, { signal });
  addEventListener('pointermove', (e) => {
    if (!drag && e.pointerType === 'mouse' && !busy) {
      const free = !holding && !overPanel(e) && !overText(e);
      const thing = free && !!thingAt(e);
      point(free && !thing ? pickAt(e) : null, thing);
    }
    if (drag?.id !== e.pointerId) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    drag.far += Math.abs(dx) + Math.abs(dy);
    if (drag.far < 6) return;
    document.body.classList.add('dragging');
    const perPixel = THREE.MathUtils.degToRad(75) / innerHeight;
    walker.turn(dx * perPixel, dy * perPixel);
    drag.x = e.clientX;
    drag.y = e.clientY;
    wake();
  }, { signal });
  const release = (e: PointerEvent) => {
    if (drag?.id !== e.pointerId) return;
    dragged = drag.far >= 6;
    const click = !dragged && !drag.corner && e.type === 'pointerup';
    drag = null;
    document.body.classList.remove('dragging');
    walker.settle();
    wake();
    if (!click || busy) return;
    const k = pickAt(e);
    if (letter) { castOff(); return; }
    if (holding) {
      if (k !== holding) void putBack();
      return;
    }
    const thing = thingAt(e);
    if (thing) { use(thing.what, thing.far); return; }
    pending = null;
    if (k) void choose(k);
    else if (walker.reading) { if (!built.atSeat(cast(e))) walker.lookAt(0, AHEAD); } else if (!walker.seated || !built.atSeat(cast(e))) stroll(built.spotAt(cast(e), walker.neck));
  };
  addEventListener('pointerup', release, { signal });
  addEventListener('pointercancel', release, { signal });

  addEventListener(
    'wheel',
    (e) => {
      if (e.ctrlKey || within(e, 'dialog')) return; // pinch or browser zoom
      e.preventDefault();
      const px = e.deltaMode === WheelEvent.DOM_DELTA_LINE ? 30 : 1;
      walker.turn(-e.deltaX * px * 0.0012, -e.deltaY * px * 0.0012);
      wake();
    },
    { passive: false, signal },
  );
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || within(e, 'dialog')) return;
    const key = e.key.toLowerCase();
    if (key === 'tab') {
      if (keys?.tab(e.shiftKey)) e.preventDefault();
      return;
    }
    if (key in ARROWS || WALK_KEYS.includes(key)) keyed = true;
    if (key === 'pagedown' || key === 'pageup') {
      if (!walker.reading) return;
      e.preventDefault();
      void leafOver(key === 'pagedown' ? 1 : -1, true);
      return;
    }
    if (key === 'escape' || key === 'home') {
      if (busy) return;
      if (letter) castOff();
      else if (holding) void putBack();
      else if (!walker.seated) void sitDown();
      else walker.lookAt(0, READING);
    } else if (WALK_KEYS.includes(key) || (key in ARROWS && !walker.seated)) {
      if (busy) return;
      pending = null;
      keys?.leave();
      walker.keys.add(key);
      if (letter) castOff();
      if (holding) void putBack();
    } else if (key === 't' && walker.seated && !busy && built.useful().cup) use('cup', 0);
    else if (key === 'b' && !busy && !holding && !e.repeat && built.useful().bell) {
      const { at, stand } = built.useful().bell!;
      keys?.leave();
      // Close by, there is no need to go to the very spot.
      use('bell', stand ? new THREE.Vector3().setFromMatrixPosition(at).distanceTo(camera.position) : 0);
    }
    else if (key in ARROWS && !e.shiftKey) walker.turn(...ARROWS[key]);
    else return;
    e.preventDefault();
    wake();
  }, { signal });
  addEventListener('keyup', (e) => walker.keys.delete(e.key.toLowerCase()), { signal });
  addEventListener('blur', () => walker.keys.clear(), { signal });
  // A tab that comes back into view goes on where it was.
  document.addEventListener('visibilitychange', () => { last = 0; if (!document.hidden) wake(); }, { signal });

  /* ---------- Leaves ---------- */

  /** Turn to the next pages (1), or to those before (-1). `paged`: where only one page is in view, first go on to the other. */
  const leafOver = async (by: 1 | -1, paged = false): Promise<void> => {
    const book = picks.opened;
    if (busy || holding || letter || !book || !walker.reading) return;
    if (leafing) { further = by; return; }
    if (paged && walker.across(by)) { wake(); return; }
    if (book.volume.id === host.notebook.id) return;
    leafing = true;
    try {
      const open = await host.leafOver(by);
      // Meanwhile the reader may have looked up, taken another book or gone somewhere else.
      if (busy || picks.opened !== book || !walker.reading || signal.aborted) further = 0;
      else if (open) {
        open();
        host.heard('turn');
        walker.begin(by);
        const turned = picks.turnLeaf(by, host.draw(sharpness()), 820);
        wake();
        await turned;
      } else say(by > 0 ? tr('这本书到这里就读完了', 'This is where the book ends') : tr('这是书的第一页', 'This is the first page of the book'), 2600);
    } catch (error) {
      console.warn('No leaf:', error);
      further = 0;
      if (!signal.aborted) say(tr('没有取到后面的文字，请检查网络后再试', 'The next pages did not arrive. Check your connection and try again.'));
    }
    leafing = false;
    reachFor();
    const next = further;
    further = 0;
    if (next) void leafOver(next, paged);
  };
  /** The corner lifts under a mouse, or when the keyboard comes to it. */
  function reachFor(): void {
    const at = (b: HTMLElement) => !corners.all.hidden && !b.hidden && b.matches(':hover, :focus-visible') && !matchMedia('(hover: none)').matches;
    picks.reachFor(at(corners.on) ? 1 : at(corners.back) ? -1 : 0);
    wake();
  }
  for (const [corner, by] of [[corners.back, -1], [corners.on, 1]] as const) {
    for (const what of ['pointerenter', 'pointerleave', 'focus', 'blur']) corner.addEventListener(what, reachFor, { signal });
    corner.addEventListener('click', (e) => { if (!e.detail || !dragged) void leafOver(by, !e.detail); }, { signal });
  }

  /* ---------- Books in the hand and on the desk ---------- */

  const cover = async (on: boolean) => {
    curtain.classList.toggle('on', on);
    await wait(calm.matches ? 60 : 380);
  };
  /** A button that is hidden loses the keyboard; give it to the one to go on from. */
  const goOn = (k?: Pick) => {
    label();
    if (!keyed) return;
    if (k) keys?.focus(k);
    else look.focus({ preventScroll: true });
  };
  const sitDown = async () => {
    busy = true;
    await cover(true);
    walker.sitDown(AHEAD);
    wake();
    await cover(false);
    busy = false;
    goOn();
    wake();
  };

  /** Open a closed book on the desk. Nothing may have moved while its text was on the way. */
  const swap = (k: Pick) => {
    const done = picks.swap(k);
    host.heard('open');
    wake();
    return done;
  };

  /** Walk over there, or simply be there where motion is unwelcome. */
  const go = async (to: THREE.Vector2) => {
    walker.walkTo(to.x, to.y);
    wake();
    if (!calm.matches) return;
    busy = true;
    await cover(true);
    walker.arrive();
    wake();
    await cover(false);
    busy = false;
    wake();
  };

  /** Go over there, and look at what there is to see. */
  const stroll = (to: THREE.Vector2) => {
    const see = built.seenFrom?.(to);
    void go(to).then(() => {
      if (!see) return;
      pending = () => { walker.face(see); wake(); };
      wake();
    });
  };

  /** A click on a book: on the desk it opens; to one on a shelf the reader goes over and takes it down. */
  const choose = async (k: Pick) => {
    point(null);
    if (k.where === 'moving') return; // still on its way back
    if (k.where === 'open') {
      if (!walker.seated) await sitDown();
      if (!walker.reading) walker.lookAt(0, READING);
      wake();
      return;
    }
    if (k.where === 'desk') {
      if (!walker.seated) await sitDown();
      busy = true;
      if (walker.reading) walker.lookAt(0, PUTTING);
      wake();
      await host.ready(k.volume.id);
      host.place(k.volume.id);
      await swap(k);
      walker.lookAt(0, READING);
      busy = false;
      goOn();
      wake();
      return;
    }
    const stand = built.standFor(k, walker.neck, walker.seated);
    if (!stand) { void reach(k); return; }
    await go(stand);
    pending = () => void reach(k);
    wake();
  };

  const reach = async (k: Pick) => {
    busy = true;
    const { title, line, bring } = host.about(k.volume.id);
    const verb = (bring === 'text' ? words.bring : bring) ?? '';
    if (verb) void host.ready(k.volume.id);
    hint.classList.remove('on');
    walker.halt();
    walker.face(middle(k, rest));
    wake();
    host.heard('take');
    await picks.take(k);
    holding = k;
    busy = false;
    hold(title, line, k.volume.lang, verb, words.away ?? '');
    wake();
  };
  /** What the card says about the thing in the hand. */
  const hold = (title: string, line: string, lang: string, verb: string, other: string) => {
    card.querySelector('b')!.textContent = title;
    card.querySelector('span')!.textContent = line;
    card.lang = lang;
    card.hidden = false;
    card.classList.toggle('letter', !!letter);
    const [button, back] = ['.bring', '.back'].map((b) => card.querySelector<HTMLButtonElement>(b)!);
    // The buttons speak the reader's language, whatever that of the thing in the hand.
    button.lang = back.lang = tr('zh-CN', 'en');
    button.textContent = verb;
    button.hidden = !verb;
    back.textContent = other;
    (verb ? button : back).focus({ preventScroll: true });
  };

  /* ---------- What lies about ---------- */

  let letter: Letter | null = null;
  /** Use something, going over to it first if need be. */
  const use = (what: What, far: number) => {
    if (what === 'lamp' || what === 'clock') { host.touch(what); return; }
    const { at, stand, use: itself } = built.useful()[what]!;
    const act = itself ? () => {
      if (stand) walker.face(new THREE.Vector3(0, 0.3, 0).applyMatrix4(at));
      const sound = itself();
      if (sound) host.heard(sound);
      wake();
    } : what === 'bottle' ? () => void uncork() : () => void rummage();
    if (stand && far > 2.6) void go(stand).then(() => { pending = act; wake(); });
    else act();
  };
  /** Any book out of the basket that can be read, or read about in the notebook. */
  const rummage = async () => {
    const inside = picks.list.filter((k) => k.where === 'shelf' && k.volume.id !== host.notebook.id && host.about(k.volume.id).bring);
    if (busy || holding || !inside.length) return;
    await reach(inside[Math.floor(Math.random() * inside.length)]);
  };
  /** A message in a bottle. */
  const uncork = async () => {
    const it = built.useful().bottle;
    if (busy || holding || !it) return;
    busy = true;
    walker.halt();
    // The letter will cover the lower half of the view: keep the bottle above it.
    walker.face(new THREE.Vector3(0, -1.1, 0).applyMatrix4(it.at));
    hint.classList.remove('on');
    wake();
    const [found] = await Promise.all([host.letter((id) => unit(sheetOf(byId(id).size))), wait(calm.matches ? 0 : 500)]);
    busy = false;
    if (!found) { say(tr('瓶子里的纸已经看不清了', 'The writing in the bottle has faded')); return; }
    host.heard('open');
    letter = found;
    hold(found.words, found.from, found.lang, tr('回去接着读', 'Read on'), tr('放回海里', 'Throw it back'));
    wake();
  };
  const castOff = () => {
    letter = null;
    card.hidden = true;
    built.castOff?.();
    host.heard('put');
    goOn();
    wake();
  };
  /** Back at the seat, the book the lines are from lies open just there. */
  const readOn = async (found: Letter) => {
    busy = true;
    letter = null;
    card.hidden = true;
    host.follow(found);
    host.place(found.id);
    await cover(true);
    built.castOff?.();
    setOut();
    walker.sitDown(PUTTING);
    picks.tick(0);
    wake();
    await cover(false);
    walker.lookAt(0, READING);
    busy = false;
    goOn();
    wake();
  };

  const putBack = async () => {
    const k = holding;
    if (!k || busy) return;
    holding = null;
    card.hidden = true;
    wake();
    const back = picks.giveBack(k);
    if (!walker.keys.size) goOn(k); // or else the reader walks off
    await back;
    host.heard('put');
  };

  /** A book of the reader's own stays on its shelf; the notebook tells what they marked in it. */
  const consult = async (k: Pick) => {
    await cover(true);
    holding = null;
    picks.putAway(k);
    const notes = byId(host.notebook.id);
    const there = notes.where === 'open';
    host.place(notes.volume.id);
    if (there) picks.reprint();
    walker.sitDown(PUTTING);
    picks.tick(0);
    wake();
    await cover(false);
    if (!there) await swap(notes);
    walker.lookAt(0, READING);
    busy = false;
    goOn();
    wake();
  };
  const bring = async () => {
    if (letter && !busy) { await readOn(letter); return; }
    const k = holding;
    if (!k || busy) return;
    busy = true;
    card.hidden = true;
    if (host.turnTo(k.volume.id)) { await consult(k); return; }
    await Promise.all([cover(true), host.ready(k.volume.id)]);
    holding = null;
    const gone = host.place(k.volume.id).map(byId);
    picks.makeRoom(gone);
    walker.sitDown(PUTTING);
    picks.tick(0);
    wake();
    await cover(false);
    await wait(calm.matches ? 0 : 260);
    wake();
    host.heard('open');
    await picks.setDown(k);
    walker.lookAt(0, READING);
    busy = false;
    goOn();
    if (gone.length && words.full) say(words.full(host.about(gone[0].volume.id).title));
    wake();
  };
  card.querySelector('.bring')!.addEventListener('click', () => void bring(), { signal });
  card.querySelector('.back')!.addEventListener('click', () => { if (letter) castOff(); else void putBack(); }, { signal });
  look.addEventListener('click', (e) => {
    if (busy) return;
    keyed = e.detail === 0;
    if (!walker.seated) void sitDown();
    else walker.lookAt(0, walker.reading ? AHEAD : READING);
    wake();
  }, { signal });

  let taught = false;
  keys = byKeys(host.shelf, {
    camera,
    list: picks.list,
    stock: host.books.length,
    about: host.about,
    rest, solid: built.solid, order: built.order, near: words.near, signal,
    onFocus(k) {
      if (!k) { point(null); return; }
      keyed = true;
      // Another one after all.
      if (pending) { pending = null; walker.halt(); }
      point(k);
      walker.face(middle(k, rest));
      wake();
      if (!taught) say(tr('← → 换一本 · 回车取书', '← → for another book · Enter to take it'), 6000);
      taught = true;
    },
    onChoose(k, byKey) {
      if (busy || holding) return;
      keyed = byKey;
      pending = null;
      void choose(k);
    },
  });

  const room: Room = {
    get free() { return !busy && !holding && !letter; },
    light({ hour, lamp }) {
      const to = { hour, lamp: +lamp };
      const far = Math.abs(between(shown.hour, hour, 1) - shown.hour) > 0.02;
      if (!far && to.lamp === shown.lamp && !change) return;
      change = { from: shown, to, t: 0, ms: far ? 2600 : 260 };
      wake();
    },
    say,
    async restock(read) {
      busy = true;
      await Promise.all([cover(true), host.ready(host.desk()[0])]);
      setOut();
      walker.sitDown(read ? PUTTING : AHEAD);
      picks.tick(0);
      wake();
      await cover(false);
      if (read) walker.lookAt(0, READING);
      busy = false;
      wake();
    },
    async leave() {
      busy = true;
      label();
      hint.classList.remove('on');
      await cover(true);
      stay.abort();
      cancelAnimationFrame(frame);
      host.shelf.replaceChildren();
      host.shelf.hidden = true;
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
  if (import.meta.env.DEV) Object.assign(window, { stillpage: { renderer, scene: built.scene, camera, walker, picks, stage: built, wake, use, uncork, shown: () => shown, light: room.light, choose, bring, putBack, leafOver, state: () => ({ busy, holding: holding?.volume.id ?? null, pending: !!pending, letter }) } });
  return room;
}
