import type * as THREE from 'three';
import type { Volume } from './books';
import type { Pick, pickable, Print } from './picks';
import type { Grounds } from './walk';

/* What a place to read in has to offer, whether it is a hall full of books, a beach, the woods or a mountain. */

export interface Kit {
  renderer: THREE.WebGLRenderer;
  camera: THREE.PerspectiveCamera;
  /** Every book that can be taken in the hand, in the order they stand. */
  books: Volume[];
  /** Room for that many of the reader's own. */
  own: number;
  notebook: Volume;
  /** What a book shows when it is opened. */
  print: (volume: Volume) => Print;
  /** The reader does not want things to move by themselves. */
  calm: () => boolean;
}

/** Something that can be used, as boxes about its place. */
export interface Thing {
  at: THREE.Matrix4;
  reach: THREE.Box3[];
  /** Where to stand to use it; without this it has to be within arm's reach already. */
  stand?: THREE.Vector2;
  /** What it does by itself when it is used, and what is heard of that. */
  use?: () => Sound | null;
}
export type Sound = 'take' | 'put' | 'open' | 'turn' | 'sip' | 'pour' | 'bell';

/** A wave that breaks: how many seconds from now, how big (about 1), and how far to the right (-1 to 1). */
export interface Breaker { after: number; size: number; side: number }

/** The place once it is built. */
export interface Stage {
  scene: THREE.Scene;
  picks: ReturnType<typeof pickable>;
  /** What hides books from a pointer. */
  solid: THREE.Box3[];
  /** The way round the books for somebody who uses the keyboard. */
  order: (k: Pick) => number;
  /** The light at an hour, with the lamp out (0) or lit (1). */
  setLight: (hour: number, lamp: number) => void;
  /** The light has come to rest. */
  settled?: () => void;
  /** Get the shaders ready, in the background. */
  prepare: () => Promise<unknown>;
  /** Called before every picture; `over`: the open book fills the view. */
  before: (over: boolean, neck: THREE.Vector3) => void;
  /** Set out the reader's own books. `noted`: the notebook is about, too. */
  shelve: (mine: Volume[], noted: boolean) => void;
  useful: () => Partial<Record<'lamp' | 'clock' | 'basket' | 'bottle' | 'cup' | 'pot' | 'bell', Thing>>;
  /** Where a click on the ground leads. */
  spotAt: (ray: THREE.Ray, neck: THREE.Vector3) => THREE.Vector2;
  /** What there is to look at on getting there, if anything in particular. */
  seenFrom?: (spot: THREE.Vector2) => THREE.Vector3 | null;
  /** Whether a click there means nothing to somebody who sits. */
  atSeat: (ray: THREE.Ray) => boolean;
  /** Where to stand to take a book from its shelf; null if it can be had from here. */
  standFor: (k: Pick, neck: THREE.Vector3, seated: boolean) => THREE.Vector2 | null;
  /** Everything that moves by itself goes on by `dt` seconds. Without this, or if it answers false, nothing does. */
  live?: (dt: number, neck: THREE.Vector3, afoot: boolean, over: boolean) => boolean;
  /** Waves that will break within the next seconds, each told only once. */
  waves?: (seconds: number, neck: THREE.Vector3) => Breaker[];
  /** The bottle has been thrown back; the sea will bring another. */
  castOff?: () => void;
}

export interface Place {
  id: 'hall' | 'shore' | 'woods' | 'summit';
  /** The frame in which the open book lies at the origin, its pages up and their feet towards the reader. */
  rest: THREE.Matrix4;
  grounds: Grounds;
  far: number;
  tone: THREE.ToneMapping;
  words: {
    /** On the one button: lead back, raise the head, bend over the book. */
    back: string; up: string; down: string;
    /** Hints for the first time the head is raised, with and without a pointer. */
    around: string; keyed: string;
    /** Said of a book that lies on the table. */
    near: string;
    /** Take a book from its shelf to the table, or put it back; and what is said of one that had to make room. Not where there are no shelves. */
    bring?: string; away?: string;
    full?: (title: string) => string;
  };
  build: (kit: Kit) => Promise<Stage>;
}
