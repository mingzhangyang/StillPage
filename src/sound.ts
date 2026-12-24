import type { Sound } from './ambience';

/*
 * What can be heard: sounds that go on and on, and those of books, waves and gulls. Nothing
 * is loaded, and no sound is made, before the reader asks for it. Tabs out of sight are silent.
 */

/** Seconds a loop takes, as printed by scripts/sound.py and scripts/shore/sound.py, and how loud it is beside the others. */
const LOOPS = {
  rain: { length: 44.4, gain: 0.9 },
  fire: { length: 28.6635, gain: 1.1 },
  clock: { length: 8, gain: 0.55 },
  sea: { length: 42, gain: 0.8 },
  breeze: { length: 36, gain: 0.8 },
  crickets: { length: 10.1, gain: 0.7 },
};
type Loop = keyof typeof LOOPS;
/** The files go on for a little longer than the loop: from here on it can go round. */
const LEAD = 0.2;
/** Where in pages.mp3 a sound begins, and how long it is. */
const PAGES = {
  open: [[0, 1.21], [1.4, 1.19], [2.8, 1.04], [4, 1.1]],
  put: [[5.3, 0.38], [5.9, 0.45]],
  take: [[6.6, 0.33]],
};
export type Deed = keyof typeof PAGES;
/** The same for single waves in waves.mp3, and for the calls in gulls.mp3. */
const WAVES = [[0, 7.4], [7.7, 7], [15, 6.6], [21.9, 6.4]];
const CALLS = [[0, 5.49], [5.69, 6.42], [12.32, 3.16], [15.67, 3.05], [18.92, 2.73]];
/** How far into its recording a wave falls. */
const FALL = 1.1;
export interface Breaker { after: number; size: number; side: number }

type File = Loop | 'pages' | 'waves' | 'gulls';
/** What has to be fetched for a sound. Gulls sleep at night, and crickets sing. */
const filesFor = (sound: Sound, night: boolean): File[] => (sound === 'waves' ? ['sea', 'waves'] : sound === 'gulls' && night ? ['crickets'] : [sound]);
const isLoop = (file: File): file is Loop => Object.hasOwn(LOOPS, file);
const any = <T>(list: T[]) => list[Math.floor(Math.random() * list.length)];

export class Player {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private readonly files = new Map<File, Promise<AudioBuffer>>();
  private readonly playing = new Map<Loop, { source: AudioBufferSourceNode; gain: GainNode }>();
  private wanted: readonly File[] = [];
  private resting = 0;
  private calling = 0;

  /** `base`: the folder with the recordings. */
  constructor(private readonly base: string) {
    document.addEventListener('visibilitychange', () => this.rest());
  }

  /** Let these be heard, and nothing else. False if one of them could not be loaded. */
  async play(what: readonly Sound[], volume: number, night = false): Promise<boolean> {
    const sounds = what.flatMap((sound) => filesFor(sound, night));
    this.wanted = sounds;
    if (!sounds.length && !this.context) return true;
    this.context ??= new AudioContext({ latencyHint: 'playback' });
    if (!this.master) {
      this.master = this.context.createGain();
      this.master.gain.value = 0;
      this.master.connect(this.context.destination);
    }
    // Ears take loudness by its square, more or less.
    this.fade(this.master.gain, sounds.length ? volume * volume : 0, 0.25);
    for (const [sound, { source, gain }] of this.playing) {
      if (sounds.includes(sound)) continue;
      this.playing.delete(sound);
      this.fade(gain.gain, 0, 0.3);
      source.stop(this.context.currentTime + 1.5);
    }
    this.rest();
    clearTimeout(this.calling);
    if (sounds.includes('gulls')) this.calling = window.setTimeout(() => this.call(), 1200 + Math.random() * 3000);
    const loaded = await Promise.allSettled(sounds.map(async (sound) => {
      const buffer = await this.load(sound);
      if (isLoop(sound) && this.wanted.includes(sound) && !this.playing.has(sound)) this.begin(sound, buffer);
    }));
    return loaded.every((l) => l.status === 'fulfilled');
  }

  /** Something was done with a book. */
  hear(deed: Deed): void {
    this.once('pages', any(PAGES[deed]));
  }

  /** Waves are about to break. */
  waves(all: Breaker[]): void {
    for (const { after, size, side } of all) this.once('waves', any(WAVES), Math.max(0, after - FALL), size, side);
  }

  /** A gull calls, now here, now there; and then another. */
  private call(): void {
    this.once('gulls', any(CALLS), 0, 0.35 + Math.random() * 0.65, Math.random() * 1.6 - 0.8);
    this.calling = window.setTimeout(() => this.call(), 7000 + Math.random() * 24_000);
  }

  /** Play a part of a file once: where it begins and how long it is, in how many seconds, how loud, and from which side. */
  private once(file: File, [at, length]: number[], after = 0, loud = 1, side = 0): void {
    const { context, master } = this;
    if (!context || !master || context.state !== 'running' || !this.wanted.includes(file)) return;
    const due = context.currentTime + after;
    void this.load(file).then((buffer) => {
      const source = context.createBufferSource();
      const gain = context.createGain();
      const pan = context.createStereoPanner();
      source.buffer = buffer;
      source.playbackRate.value = 0.94 + Math.random() * 0.12;
      gain.gain.value = loud;
      pan.pan.value = side;
      source.connect(gain).connect(pan).connect(master);
      source.start(Math.max(due, context.currentTime), at, length);
    }, () => { /* then without it */ });
  }

  private load(sound: File): Promise<AudioBuffer> {
    let file = this.files.get(sound);
    if (!file) {
      file = fetch(`${this.base}${sound}.mp3`).then(async (answer) => {
        if (!answer.ok) throw new Error(`${sound}: ${answer.status}`);
        return this.context!.decodeAudioData(await answer.arrayBuffer());
      });
      file.catch(() => this.files.delete(sound)); // to be tried again
      this.files.set(sound, file);
    }
    return file;
  }

  private begin(sound: Loop, buffer: AudioBuffer): void {
    const context = this.context!;
    const { length, gain: loud } = LOOPS[sound];
    const source = context.createBufferSource();
    const gain = context.createGain();
    source.buffer = buffer;
    source.loop = true;
    source.loopStart = LEAD;
    source.loopEnd = LEAD + length;
    gain.gain.value = 0;
    source.connect(gain).connect(this.master!);
    // Not always the same drops first.
    source.start(0, LEAD + (sound === 'clock' ? 0 : Math.random() * length));
    this.fade(gain.gain, loud, 0.5);
    this.playing.set(sound, { source, gain });
  }

  private fade(value: AudioParam, to: number, slowness: number): void {
    const now = this.context!.currentTime;
    value.cancelScheduledValues(now);
    value.setValueAtTime(value.value, now);
    value.setTargetAtTime(to, now, slowness);
  }

  /** Stop the clockwork of sound altogether while there is nothing to hear or nobody to see. */
  private rest(): void {
    const { context } = this;
    if (!context) return;
    clearTimeout(this.resting);
    if (document.hidden) void context.suspend();
    else if (this.wanted.length) void context.resume();
    else this.resting = window.setTimeout(() => void context.suspend(), 1600);
  }
}
