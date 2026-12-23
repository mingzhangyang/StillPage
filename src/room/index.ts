import * as THREE from 'three';
import { Head, READING_PITCH, SHELF_PITCH } from './head';
import { placePrint, printScale } from './print';
import { buildRoom } from './room';

/**
 * Browsers keep only a limited number of 3D contexts and drop the oldest, which
 * happens when many new tabs are open. Rebuild the room once its tab is seen again.
 */
function watchContext(canvas: HTMLCanvasElement): void {
  canvas.addEventListener('webglcontextlost', () => {
    if (!document.hidden) {
      document.body.classList.add('flat');
      return;
    }
    document.addEventListener('visibilitychange', () => location.reload(), { once: true });
  });
}

export async function enterRoom(canvas: HTMLCanvasElement, print: HTMLElement, button: HTMLButtonElement): Promise<void> {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.toneMappingExposure = 1.5;
  renderer.shadowMap.enabled = true;

  const camera = new THREE.PerspectiveCamera(40, 1, 0.03, 20);
  const head = new Head(camera);
  let scene: THREE.Scene | null = null;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------- Drawing: only while something moves ---------- */

  let frame = 0;
  let last = 0;
  const draw = (now: number) => {
    const dt = last ? Math.min((now - last) / 1000, 0.1) : 1 / 60;
    const moving = head.update(calm.matches ? Infinity : dt);
    if (scene) renderer.render(scene, camera);
    placePrint(print, camera, innerWidth, innerHeight);
    last = moving ? now : 0;
    frame = moving ? requestAnimationFrame(draw) : 0;
  };
  const wake = () => {
    button.textContent = head.isReading ? '抬头' : '看书';
    frame ||= requestAnimationFrame(draw);
  };

  const resize = () => {
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(innerWidth, innerHeight, false);
    head.resize(innerWidth, innerHeight);
    head.update(0);
    // Small screens show the book smaller, so its type is set larger.
    if (head.isReading) {
      const size = Math.max(20, 16 / printScale(camera, innerWidth, innerHeight));
      print.style.setProperty('--type', `${Math.min(size, 34).toFixed(1)}px`);
    }
    wake();
  };
  addEventListener('resize', resize);
  // The text takes its place at once, so it can be read while the room loads.
  resize();
  document.body.classList.add('placed');
  const room = await buildRoom(renderer);
  if (import.meta.env.DEV && new URLSearchParams(location.search).has('bake')) {
    const { bakeLight } = await import('./bake');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([bakeLight(renderer, room)]));
    link.download = 'light.bin';
    link.click();
  }
  // Prepare the shaders in the background, so that the page never freezes.
  await renderer.compileAsync(room, camera);
  scene = room;
  renderer.render(scene, camera);
  watchContext(canvas);

  /* ---------- Looking around ---------- */

  const toBook = () => head.lookAt(0, READING_PITCH);
  const overText = (e: Event) => e.target instanceof Element && e.target.closest('.text') !== null;
  let drag: { id: number; x: number; y: number } | null = null;

  addEventListener('pointerdown', (e) => {
    // A mouse over the text selects it; anywhere else, and with touch, it moves the view.
    if (drag || e.button !== 0 || e.target === button || (e.pointerType === 'mouse' && overText(e))) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
    if (e.pointerType === 'mouse') {
      e.preventDefault();
      getSelection()?.empty();
      document.body.classList.add('dragging');
    }
  });
  addEventListener('pointermove', (e) => {
    if (drag?.id === e.pointerId) {
      const perPixel = THREE.MathUtils.degToRad(70) / innerHeight;
      head.turn((e.clientX - drag.x) * perPixel, (e.clientY - drag.y) * perPixel);
      drag.x = e.clientX;
      drag.y = e.clientY;
      wake();
    } else if (!drag && e.pointerType === 'mouse' && !calm.matches) {
      // The head drifts with the pointer, but keeps still while it is on the text.
      const still = overText(e);
      head.lean(still ? 0 : (e.clientX / innerWidth - 0.5) * 0.16, still ? 0 : (0.5 - e.clientY / innerHeight) * 0.05);
      wake();
    }
  });
  const release = (e: PointerEvent) => {
    if (drag?.id !== e.pointerId) return;
    drag = null;
    document.body.classList.remove('dragging');
    head.settle();
    wake();
  };
  addEventListener('pointerup', release);
  addEventListener('pointercancel', release);

  addEventListener(
    'wheel',
    (e) => {
      if (e.ctrlKey) return; // pinch or browser zoom
      e.preventDefault();
      const unit = e.deltaMode === WheelEvent.DOM_DELTA_LINE ? 30 : 1;
      head.turn(-e.deltaX * unit * 0.0012, -e.deltaY * unit * 0.0012);
      wake();
    },
    { passive: false },
  );
  addEventListener('dblclick', (e) => {
    if (overText(e) || e.target === button) return;
    toBook();
    wake();
  });
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
    const step = 0.16;
    const turns: Record<string, [number, number]> = {
      ArrowLeft: [step, 0],
      ArrowRight: [-step, 0],
      ArrowUp: [0, step],
      ArrowDown: [0, -step],
    };
    if (e.key in turns) head.turn(...turns[e.key]);
    else if (e.key === 'Escape' || e.key === 'Home') toBook();
    else return;
    e.preventDefault();
    wake();
  });
  button.addEventListener('click', () => {
    if (head.isReading) head.lookAt(0, SHELF_PITCH);
    else toBook();
    wake();
  });
}
