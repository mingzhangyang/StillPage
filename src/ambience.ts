/* Light and sound as the reader likes them, kept in this browser. */

const KEY = 'stillpage-ambience';

/** Hours that can be asked for, instead of the one the clock shows. */
export const TIMES = { dawn: 6.8, day: 9.5, dusk: 17.2, night: 22 };
export type Time = 'auto' | keyof typeof TIMES;
export const SOUNDS = ['rain', 'fire', 'clock', 'pages'] as const;
export type Sound = typeof SOUNDS[number];

export class Ambience {
  time: Time = 'auto';
  lamp = true;
  /** What there is to hear once sound is on. */
  sounds: Sound[] = ['rain', 'pages'];
  volume = 0.6;
  /** Never kept: every visit begins in silence. */
  on = false;

  constructor(private readonly store: Storage | null) {
    try {
      const kept: unknown = JSON.parse(store?.getItem(KEY) ?? 'null');
      if (!kept || typeof kept !== 'object') return;
      const { time, lamp, sounds, volume } = kept as Record<string, unknown>;
      if (time === 'auto' || (typeof time === 'string' && Object.hasOwn(TIMES, time))) this.time = time as Time;
      if (typeof lamp === 'boolean') this.lamp = lamp;
      if (Array.isArray(sounds)) this.sounds = SOUNDS.filter((s) => sounds.includes(s));
      if (typeof volume === 'number' && volume >= 0 && volume <= 1) this.volume = volume;
    } catch { /* then as it was meant to be */ }
  }

  save(): void {
    const { time, lamp, sounds, volume } = this;
    try {
      this.store?.setItem(KEY, JSON.stringify({ time, lamp, sounds, volume }));
    } catch { /* then only for now */ }
  }

  /** The hour whose light fills the hall, with minutes as a fraction. */
  hour(now: Date): number {
    return this.time === 'auto' ? now.getHours() + now.getMinutes() / 60 : TIMES[this.time];
  }

  /** Switch sound on or off; there is always something to hear when it is on. */
  play(on: boolean): void {
    this.on = on;
    if (on && !this.sounds.length) this.sounds = ['rain'];
  }

  /** Add or take away one sound. Asking for one is asking to hear it. */
  choose(sound: Sound, yes: boolean): void {
    this.sounds = SOUNDS.filter((s) => (s === sound ? yes : this.sounds.includes(s)));
    this.on = this.sounds.length > 0 && (yes || this.on);
  }
}
