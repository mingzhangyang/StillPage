import * as THREE from 'three';
import type { Pick } from './picks';

/*
 * For readers without a pointer: every book that can be taken has a button. Tab finds the
 * one in front of the reader, the arrows go on from there. The room shows which book is
 * meant, and the button, unseen until then, tells its name.
 */

const STEPS: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

/** Where to look for a book: the middle of its spine on a shelf, of its cover on the desk. `rest`: the frame of the books. */
export function middle(k: Pick, rest: THREE.Matrix4): THREE.Vector3 {
  const flat = k.where === 'desk';
  const { p, q } = flat ? k : k.home;
  return new THREE.Vector3(0, k.size.y / 2, flat ? -k.size.z / 2 : 0).applyQuaternion(q).add(p).applyMatrix4(rest);
}

interface Wishes {
  camera: THREE.PerspectiveCamera;
  list: Pick[];
  /** The first so many of the list are the library's, the others the reader's own. */
  stock: number;
  about: (id: string) => { title: string; line: string };
  /** The frame of the books, what hides them, the way round them, and a word for those within reach. */
  rest: THREE.Matrix4;
  solid: THREE.Box3[];
  order: (k: Pick) => number;
  near: string;
  signal: AbortSignal;
  /** A book has the reader's attention, or none has any more. */
  onFocus: (k: Pick | null) => void;
  /** `keyed`: without a pointer. */
  onChoose: (k: Pick, keyed: boolean) => void;
}

export function byKeys(bar: HTMLElement, { camera, list, stock, about, rest, solid, order, near, signal, onFocus, onChoose }: Wishes) {
  let books: Pick[] = [];
  const buttons = () => [...bar.children] as HTMLButtonElement[];
  const has = (e: EventTarget | null) => e instanceof Node && bar.contains(e);
  const of = (e: Event) => books[buttons().findIndex((b) => b.contains(e.target as Node))];

  /** The one that Tab stops at. */
  const stopAt = (k: Pick) => buttons().forEach((b, i) => { b.tabIndex = books[i] === k ? 0 : -1; });
  const focus = (k: Pick) => buttons()[books.indexOf(k)]?.focus({ preventScroll: true });

  /** The closed books on the desk, those on the shelves of this place, and the reader's own. */
  const fill = () => {
    const closed = list.filter((k) => k.where === 'desk').sort((a, b) => a.p.x - b.p.x);
    const standing = list.filter((k) => !k.away && (k.where === 'shelf' || k.where === 'moving'));
    const [theirs, own] = [true, false].map((yes) => standing.filter((k) => k.index < stock === yes));
    books = [...closed, ...theirs.sort((a, b) => order(a) - order(b)), ...own];
    bar.replaceChildren(...books.map((k) => {
      const button = document.createElement('button');
      const title = document.createElement('b');
      const line = document.createElement('span');
      const told = about(k.volume.id);
      button.type = 'button';
      button.lang = k.volume.lang;
      title.textContent = told.title;
      line.textContent = [told.line, k.where === 'desk' && near].filter(Boolean).join(' · ');
      button.append(title, ' ', line);
      return button;
    }));
    if (books.length) stopAt(books[0]);
  };

  /** The book somebody here would mean: in plain view, near, and not far from the middle. */
  const before = (): Pick | undefined => {
    const ahead = camera.getWorldDirection(new THREE.Vector3());
    const ray = new THREE.Ray(camera.position.clone());
    const hit = new THREE.Vector3();
    const effort = (k: Pick) => {
      const at = middle(k, rest);
      const far = at.distanceTo(ray.origin);
      ray.direction.copy(at).sub(ray.origin).normalize();
      const { x, y, z } = at.project(camera);
      const seen = Math.abs(x) < 0.95 && Math.abs(y) < 0.95 && z < 1
        && !solid.some((box) => (ray.intersectBox(box, hit)?.distanceTo(ray.origin) ?? Infinity) < far);
      return far * 0.15 + ray.direction.angleTo(ahead) + (seen ? 0 : 100);
    };
    return books.map((k) => [effort(k), k] as const).sort((a, b) => a[0] - b[0])[0]?.[1];
  };

  bar.addEventListener('keydown', (e) => {
    const step = STEPS[e.key];
    if (!step || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    e.stopPropagation(); // here they do not turn the head
    focus(books[(books.indexOf(of(e)) + step + books.length) % books.length]);
  }, { signal });
  bar.addEventListener('focusin', (e) => {
    stopAt(of(e));
    onFocus(of(e));
  }, { signal });
  bar.addEventListener('focusout', (e) => { if (!has(e.relatedTarget)) onFocus(null); }, { signal });
  bar.addEventListener('click', (e) => { if (of(e)) onChoose(of(e), e.detail === 0); }, { signal });

  return {
    focus,
    /** Whether books are within reach at all. */
    show(yes: boolean): void {
      if (bar.hidden !== yes) return;
      if (yes) fill();
      else if (has(document.activeElement)) onFocus(null);
      bar.hidden = !yes;
    },
    /** Tab was pressed. Coming from nowhere it leads straight to a book; true if it did. */
    tab(back: boolean): boolean {
      if (bar.hidden || has(document.activeElement)) return false;
      const k = before();
      if (!k) return false;
      stopAt(k);
      if (back || (document.activeElement && document.activeElement !== document.body)) return false;
      focus(k);
      return true;
    },
    leave(): void {
      if (has(document.activeElement)) (document.activeElement as HTMLElement).blur();
    },
  };
}
