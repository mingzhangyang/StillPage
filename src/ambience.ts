/* Where the reader sits, and light and sound as they like them, kept in this browser. */

const KEY = 'stillpage-ambience';

/** Hours that can be asked for, instead of the one the clock shows. */
export const TIMES = { dawn: 6.8, day: 9.5, dusk: 17.2, night: 22 };
export type Time = 'auto' | keyof typeof TIMES;
/** What there is to hear, place by place. */
export const HERE = {
  hall: ['rain', 'fire', 'clock', 'pages'],
  shore: ['waves', 'breeze', 'gulls', 'pages'],
  woods: ['brook', 'birds', 'leaves', 'pages'],
  summit: ['wind', 'pines', 'chimes', 'pages'],
} as const;
export type Where = keyof typeof HERE;
export type Sound = typeof HERE[Where][number];
export const SOUNDS: readonly Sound[] = [...new Set(Object.values(HERE).flat())];
export const isPlace = (name: unknown): name is Where => typeof name === 'string' && Object.hasOwn(HERE, name);

export class Ambience {
  place: Where = 'hall';
  time: Time = 'auto';
  lamp = true;
  volume = 0.6;
  /** Never kept: every visit begins in silence. */
  on = false;
  private readonly liked: Record<Where, Sound[]> = { hall: ['rain', 'pages'], shore: ['waves', 'gulls', 'pages'], woods: ['brook', 'birds', 'pages'], summit: ['wind', 'chimes', 'pages'] };

  constructor(private readonly store: Storage | null) {
    try {
      const kept: unknown = JSON.parse(store?.getItem(KEY) ?? 'null');
      if (!kept || typeof kept !== 'object') return;
      const { place, time, lamp, sounds, shore, woods, summit, volume } = kept as Record<string, unknown>;
      if (isPlace(place)) this.place = place;
      if (time === 'auto' || (typeof time === 'string' && Object.hasOwn(TIMES, time))) this.time = time as Time;
      if (typeof lamp === 'boolean') this.lamp = lamp;
      for (const [where, list] of [['hall', sounds], ['shore', shore], ['woods', woods], ['summit', summit]] as const) if (Array.isArray(list)) this.liked[where] = HERE[where].filter((s) => list.includes(s));
      if (typeof volume === 'number' && volume >= 0 && volume <= 1) this.volume = volume;
    } catch { /* then as it was meant to be */ }
  }

  save(): void {
    const { place, time, lamp, liked, volume } = this;
    try {
      this.store?.setItem(KEY, JSON.stringify({ place, time, lamp, sounds: liked.hall, shore: liked.shore, woods: liked.woods, summit: liked.summit, volume }));
    } catch { /* then only for now */ }
  }

  /** What is to be heard here once sound is on. */
  get sounds(): readonly Sound[] {
    return this.liked[this.place];
  }

  /** The hour whose light there is, with minutes as a fraction. */
  hour(now: Date): number {
    return this.time === 'auto' ? now.getHours() + now.getMinutes() / 60 : TIMES[this.time];
  }

  /** Switch sound on or off; there is always something to hear when it is on. */
  play(on: boolean): void {
    this.on = on;
    if (on && !this.sounds.length) this.liked[this.place] = [HERE[this.place][0]];
  }

  /** Add or take away one sound. Asking for one is asking to hear it. */
  choose(sound: Sound, yes: boolean): void {
    this.liked[this.place] = HERE[this.place].filter((s) => (s === sound ? yes : this.sounds.includes(s)));
    this.on = this.sounds.length > 0 && (yes || this.on);
  }
}
