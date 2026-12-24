import * as THREE from 'three';
import { notebookSize, sizeOf, type Volume } from './books';
import { buildHall, solid } from './hall';
import { byKeys, middle } from './keys';
import { HALL } from './light';
import { type Pick, sheetOf } from './picks';
import { between } from './sky';
import { placeText } from './text';
import { AHEAD, DESK_VIEW, keepClear, READING, Walker } from './walk';

export type { Volume };

/** What the room asks of the page around it. */
export interface Host {
  canvas: HTMLCanvasElement;
  /** The real text; laid over the open book. */
  print: HTMLElement;
  /** Its size in CSS pixels. */
  spread: { width: number; height: number };
  /** Raises the head, bends over the book, or leads back to the desk. */
  look: HTMLButtonElement;
  /** Opens the panel for books of the reader's own; the room only shows and hides it. */
  mine: HTMLButtonElement;
  /** Empty; the room puts a button in it for every book within reach. */
  shelf: HTMLElement;
  /** Opens the panel for light and sound; shown and hidden together with `mine`. */
  mood: HTMLButtonElement;
  hint: HTMLElement;
  /** Names the book in the hand; holds `.bring` and `.back`. */
  card: HTMLElement;
  curtain: HTMLElement;

  /** The light to begin with: which hour it is, and whether the lamp on the desk is lit. */
  light: () => Light;
  /** Something on the desk was touched. */
  touch: (what: 'lamp' | 'clock') => void;
  /** Something happened that can be heard. */
  heard: (what: 'take' | 'put' | 'open') => void;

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
  /** The same text for another screen; false if it can stay as it is. */
  reset: (unit: number) => boolean;
  /** The text as a picture, `sharp` pixels to a pixel of `spread`. */
  draw: (sharp: number) => HTMLCanvasElement;
  /** Title and a line about a book, and what can be done with it at the desk, if anything. */
  about: (id: string) => { title: string; line: string; bring: string };
}

export interface Light { hour: number; lamp: boolean }
export interface Room {
  /** Let the light change to that of another hour, or of another lamp. */
  light: (to: Light) => void;
  /** The reader's hands are free and nothing is on its way. */
  readonly free: boolean;
  /** The reader's own books have changed: set out shelf and desk again, and look at the open book. */
  restock: (read: boolean) => Promise<void>;
  say: (text: string, ms?: number) => void;
}

const { FLOOR } = HALL;
const WALK_KEYS = ['w', 'a', 's', 'd'];
const ARROWS: Record<string, [number, number]> = { arrowleft: [0.16, 0], arrowright: [-0.16, 0], arrowup: [0, 0.16], arrowdown: [0, -0.16] };

const wait = (ms: number) => new Promise<void>((done) => { setTimeout(done, ms); });

/**
 * Browsers keep only a limited number of 3D contexts and drop the oldest, which
 * happens when many new tabs are open. Rebuild the room once its tab is seen again.
 */
function watchContext(canvas: HTMLCanvasElement): void {
  canvas.addEventListener('webglcontextlost', () => {
    if (!document.hidden) location.reload();
    else document.addEventListener('visibilitychange', () => location.reload(), { once: true });
  });
}

export async function enterRoom(host: Host): Promise<Room> {
  const { canvas, print, look, mine, mood, hint, card, curtain } = host;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.shadowMap.enabled = true;

  const camera = new THREE.PerspectiveCamera(40, 1, 0.05, 40);
  const walker = new Walker(camera);
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const narrow = () => innerWidth < innerHeight;

  let hall: Awaited<ReturnType<typeof buildHall>> | null = null;
  let busy = true; // hands full: a book is on its way
  let holding: Pick | null = null;
  let pending: Pick | null = null; // walking up to this book
  let keyed = false; // the reader uses the keyboard, not a pointer
  let keys: ReturnType<typeof byKeys> | null = null;
  let dawning = (_dt: number): boolean => false; // the light is changing

  /* ---------- The text on the open book ---------- */

  // Known before there is a book to print it on, so the text can be read while the room loads.
  const first = host.desk()[0];
  const size = (() => {
    const n = host.books.findIndex((v) => v.id === first);
    return n >= 0 ? sizeOf(n, host.books[n].lang) : notebookSize();
  })();
  const sheet = () => sheetOf(hall?.picks.opened?.size ?? size);
  const unit = () => (innerHeight / walker.readingHeight) * (sheet().width / host.spread.width);
  const sharpness = () => THREE.MathUtils.clamp(unit() * Math.min(devicePixelRatio, 2) * 1.25, 1, 2);
  const layText = () => {
    // Only words that lie still under the eyes can be selected; screen readers always find them.
    const there = !hall || (walker.overBook && hall.picks.flat);
    if (print.classList.contains('away') === there) print.classList.toggle('away', !there);
    if (there) placeText(print, host.spread, sheet(), camera, innerWidth, innerHeight);
  };

  /* ---------- Drawing: only while something moves ---------- */

  const SHARPNESS = [1, 0.8, 0.62, 0.5];
  let level = 0; // on a slower machine, sharpness is traded for a steady walk
  let slow = 0;
  let frame = 0;
  let last = 0;
  let frames = 0;
  let since = 0;
  const render = (still: boolean) => {
    if (!hall) return;
    const over = walker.overBook;
    // A page at rest is worth every pixel of the screen.
    const ratio = still && over ? Math.min(devicePixelRatio, 2) : Math.min(devicePixelRatio, 1.5) * SHARPNESS[level];
    if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio);
    if (!over) hall.reflect(camera); // the floor is out of sight behind the desk
    hall.detail(walker.neck);
    renderer.render(hall.scene, camera);
  };
  const draw = (now: number) => {
    const dt = last ? Math.min((now - last) / 1000, 0.1) : 1 / 60;
    let moving = walker.step(dt, calm.matches);
    label();
    if (hall) {
      if (pending && !walker.walking) {
        const k = pending;
        pending = null;
        void reach(k);
        moving = true;
      }
      if (hall.picks.tick(dt)) moving = true;
      if (dawning(dt)) moving = true;
      if (hall.picks.stirred) renderer.shadowMap.needsUpdate = true;
    }
    layText();
    render(!moving);
    frames++;
    if (now - since > 500) {
      if (last && frames > 1) {
        slow = (frames * 1000) / (now - since) < 40 ? slow + 1 : 0;
        if (slow >= 3 && level < SHARPNESS.length - 1) { level++; slow = 0; }
      }
      since = now;
      frames = 0;
    }
    last = moving ? now : 0;
    frame = moving ? requestAnimationFrame(draw) : 0;
  };
  const wake = () => {
    if (frame) return;
    since = performance.now();
    frames = 0;
    frame = requestAnimationFrame(draw);
  };
  const resize = () => {
    renderer.setSize(innerWidth, innerHeight, false);
    walker.resize(innerWidth, innerHeight);
    if (hall) {
      hall.picks.arrange(narrow());
      if (host.reset(unit())) hall.picks.setType(host.draw(sharpness()));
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
    const text = !walker.seated ? '回到书桌' : walker.reading ? '抬头' : '低头看书';
    if (look.textContent !== text) look.textContent = text;
    look.hidden = !!holding || busy;
    mine.hidden = look.hidden || !walker.seated || walker.reading;
    mood.hidden = look.hidden || walker.reading;
    keys?.show(!look.hidden && !walker.reading);
    if (!told && !walker.reading && !busy) {
      told = true;
      say(keyed ? '按 Tab 选一本书 · 用 WASD 走动' : '点击地面走过去 · 垂着红丝带的书可以取下来', 9000);
    }
  };

  // The text takes its place at once, so it can be read while the room loads.
  walker.resize(innerWidth, innerHeight);
  walker.step(0);
  host.open(first, unit());
  layText();
  document.body.classList.add('placed');
  addEventListener('resize', resize);
  resize();

  /* ---------- Building the room ---------- */

  let fresh = true; // the text on the page is not on paper yet
  const built = await buildHall(renderer, camera, host.books, host.ownRoom, host.notebook, (volume) => {
    if (!fresh) host.open(volume.id, unit());
    fresh = false;
    return host.draw(sharpness());
  });
  const { scene, picks } = built;
  const byId = (id: string) => picks.list.find((k) => k.volume.id === id)!;
  const setOut = () => {
    built.shelve(host.own(), host.desk().includes(host.notebook.id));
    picks.lay(host.desk().map(byId));
  };
  picks.quick = calm.matches;
  calm.addEventListener('change', () => { picks.quick = calm.matches; });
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
    mirrorHall();
    return true;
  };

  // Brass and gilding reflect this hall, seen from beside the desk. An empty stand-in of the
  // same size lets the shaders be prepared just once, and in the background: first for the
  // pictures taken of the hall, then for the screen.
  const pmrem = new THREE.PMREMGenerator(renderer);
  const blank = pmrem.fromScene(new THREE.Scene());
  scene.environment = blank.texture;
  renderer.setRenderTarget(built.mirror);
  const forPictures = renderer.compileAsync(scene, camera);
  renderer.setRenderTarget(null);
  await Promise.all([forPictures, renderer.compileAsync(scene, camera)]);
  let around: THREE.WebGLRenderTarget = blank;
  const mirrorHall = () => {
    const old = around;
    around = pmrem.fromScene(scene, 0, 0.05, 40, { position: new THREE.Vector3(0, 0.6, -1.1) });
    scene.environment = around.texture;
    old.dispose();
  };
  mirrorHall();
  hall = built;
  busy = false;
  render(false);
  watchContext(canvas);
  wake();

  /* ---------- What the pointer means ---------- */

  const ring = new THREE.Raycaster();
  const cast = (e: PointerEvent) => {
    ring.setFromCamera(new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2), camera);
    return ring.ray;
  };
  const pickAt = (e: PointerEvent): Pick | null => {
    const ray = cast(e);
    let limit = 10;
    for (const box of solid) {
      const at = ray.intersectBox(box, new THREE.Vector3());
      if (at) limit = Math.min(limit, at.distanceTo(ray.origin));
    }
    return picks.hit(ray, e.pointerType !== 'mouse', limit)?.pick ?? null;
  };
  /** The lamp or the clock, if it is within arm's reach and in front of everything else. */
  const thingAt = (e: PointerEvent): 'lamp' | 'clock' | null => {
    const ray = cast(e);
    let near = Math.min(3.2, picks.hit(ray, false)?.far ?? Infinity);
    let found: 'lamp' | 'clock' | null = null;
    for (const what of ['lamp', 'clock'] as const) {
      const { at, reach } = built.useful[what];
      const local = ray.clone().applyMatrix4(at.clone().invert());
      for (const box of reach) {
        const far = local.intersectBox(box, new THREE.Vector3())?.distanceTo(local.origin) ?? Infinity;
        if (far < near) { near = far; found = what; }
      }
    }
    return found;
  };
  /** Where a click on the floor leads: that way, up to the first thing in between. */
  const spotAt = (e: PointerEvent): THREE.Vector2 => {
    const ray = cast(e);
    const { neck } = walker;
    const p = ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -FLOOR), new THREE.Vector3()) ?? ray.at(6, new THREE.Vector3());
    const way = new THREE.Vector2(p.x - neck.x, p.z - neck.z);
    if (way.length() > 12) way.setLength(12);
    const at = new THREE.Vector2(neck.x, neck.z);
    const stride = way.clone().setLength(0.08);
    for (let i = 0; i < way.length() / 0.08; i++) {
      const next = at.clone().add(stride);
      const stopped = keepClear(next.clone(), at, 0.02).distanceTo(next) > 0.001;
      const atDesk = at.y > -0.95 && Math.abs(at.x) < 1.25;
      if (stopped && !atDesk) break;
      at.copy(next);
    }
    return at;
  };
  const onDesk = (e: PointerEvent) => {
    const at = cast(e).intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3());
    return !!at && Math.abs(at.x) < 0.95 && at.z > -0.62;
  };

  /* ---------- Looking around ---------- */

  const within = (e: Event, what: string) => e.target instanceof Element && e.target.closest(what) !== null;
  const overText = (e: Event) => within(e, '.text');
  const overPanel = (e: Event) => within(e, 'button, dialog, #card');
  let drag: { id: number; x: number; y: number; far: number } | null = null;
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
    if (drag || e.button !== 0 || overPanel(e) || (e.pointerType === 'mouse' && overText(e))) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, far: 0 };
    if (e.pointerType === 'mouse') {
      e.preventDefault();
      getSelection()?.empty();
    }
  });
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
  });
  const release = (e: PointerEvent) => {
    if (drag?.id !== e.pointerId) return;
    const click = drag.far < 6 && e.type === 'pointerup';
    drag = null;
    document.body.classList.remove('dragging');
    walker.settle();
    wake();
    if (!click || busy) return;
    const k = pickAt(e);
    if (holding) {
      if (k !== holding) void putBack();
      return;
    }
    const thing = thingAt(e);
    if (thing) { host.touch(thing); return; }
    pending = null;
    if (k) void choose(k);
    else if (!walker.seated || !onDesk(e)) {
      const at = spotAt(e);
      void go(at.x, at.y);
    }
  };
  addEventListener('pointerup', release);
  addEventListener('pointercancel', release);

  addEventListener(
    'wheel',
    (e) => {
      if (e.ctrlKey || within(e, 'dialog')) return; // pinch or browser zoom
      e.preventDefault();
      const px = e.deltaMode === WheelEvent.DOM_DELTA_LINE ? 30 : 1;
      walker.turn(-e.deltaX * px * 0.0012, -e.deltaY * px * 0.0012);
      wake();
    },
    { passive: false },
  );
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || within(e, 'dialog')) return;
    const key = e.key.toLowerCase();
    if (key === 'tab') {
      if (keys?.tab(e.shiftKey)) e.preventDefault();
      return;
    }
    if (key in ARROWS || WALK_KEYS.includes(key)) keyed = true;
    if (key === 'escape' || key === 'home') {
      if (busy) return;
      if (holding) void putBack();
      else if (!walker.seated) void sitDown();
      else walker.lookAt(0, READING);
    } else if (WALK_KEYS.includes(key) || (key in ARROWS && !walker.seated)) {
      if (busy) return;
      pending = null;
      keys?.leave();
      walker.keys.add(key);
      if (holding) void putBack();
    } else if (key in ARROWS && !e.shiftKey) walker.turn(...ARROWS[key]);
    else return;
    e.preventDefault();
    wake();
  });
  addEventListener('keyup', (e) => walker.keys.delete(e.key.toLowerCase()));
  addEventListener('blur', () => walker.keys.clear());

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
  const go = async (x: number, z: number) => {
    walker.walkTo(x, z);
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
      if (walker.reading) walker.lookAt(0, DESK_VIEW);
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
    const out = new THREE.Vector3(0, 0, 1).applyQuaternion(k.home.q);
    const from = new THREE.Vector3(walker.neck.x - k.home.p.x, 0, walker.neck.z - k.home.p.z);
    if (!walker.seated && from.dot(out) > 0.4 && from.length() < 1.6) { void reach(k); return; }
    await go(k.home.p.x + out.x * 0.92, k.home.p.z + out.z * 0.92);
    pending = k;
    wake();
  };

  const reach = async (k: Pick) => {
    busy = true;
    const { title, line, bring: verb } = host.about(k.volume.id);
    if (verb) void host.ready(k.volume.id);
    hint.classList.remove('on');
    walker.halt();
    walker.face(k.home.p.clone().add(new THREE.Vector3(0, k.size.y / 2, 0)));
    wake();
    host.heard('take');
    await picks.take(k);
    holding = k;
    busy = false;
    card.querySelector('b')!.textContent = title;
    card.querySelector('span')!.textContent = line;
    card.lang = k.volume.lang;
    card.hidden = false;
    const button = card.querySelector<HTMLButtonElement>('.bring')!;
    button.textContent = verb;
    button.hidden = !verb;
    (verb ? button : card.querySelector<HTMLButtonElement>('.back')!).focus({ preventScroll: true });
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
    walker.sitDown(DESK_VIEW);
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
    const k = holding;
    if (!k || busy) return;
    busy = true;
    card.hidden = true;
    if (host.turnTo(k.volume.id)) { await consult(k); return; }
    await Promise.all([cover(true), host.ready(k.volume.id)]);
    holding = null;
    const gone = host.place(k.volume.id).map(byId);
    picks.makeRoom(gone);
    walker.sitDown(DESK_VIEW);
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
    if (gone.length) say(`桌上放不下了，${host.about(gone[0].volume.id).title}已放回书架`);
    wake();
  };
  card.querySelector('.bring')!.addEventListener('click', () => void bring());
  card.querySelector('.back')!.addEventListener('click', () => void putBack());
  look.addEventListener('click', (e) => {
    if (busy) return;
    keyed = e.detail === 0;
    if (!walker.seated) void sitDown();
    else walker.lookAt(0, walker.reading ? AHEAD : READING);
    wake();
  });

  let taught = false;
  keys = byKeys(host.shelf, {
    camera,
    list: picks.list,
    stock: host.books.length,
    about: host.about,
    onFocus(k) {
      if (!k) { point(null); return; }
      keyed = true;
      // Another one after all.
      if (pending) { pending = null; walker.halt(); }
      point(k);
      walker.face(middle(k));
      wake();
      if (!taught) say('← → 换一本 · 回车取书', 6000);
      taught = true;
    },
    onChoose(k, byKey) {
      if (busy || holding) return;
      keyed = byKey;
      pending = null;
      void choose(k);
    },
  });

  if (import.meta.env.DEV) Object.assign(window, { stillpage: { renderer, scene, camera, walker, picks, hall: built, solid, wake, choose, bring, putBack, state: () => ({ busy, holding: holding?.volume.id ?? null, pending: pending?.volume.id ?? null }) } });

  return {
    get free() { return !busy && !holding; },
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
      walker.sitDown(read ? DESK_VIEW : AHEAD);
      picks.tick(0);
      wake();
      await cover(false);
      if (read) walker.lookAt(0, READING);
      busy = false;
      wake();
    },
  };
}
