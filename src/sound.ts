import type { Sound } from './ambience';

/*
 * What can be heard: sounds that go on and on, and those of books, tea, waves and birds. Nothing
 * is loaded, and no sound is made, before the reader asks for it. Tabs out of sight are silent.
 */

/** Seconds a loop takes, as printed by scripts/sound.py, scripts/shore/sound.py, scripts/woods/sound.py and scripts/summit/sound.py, and how loud it is beside the others. */
const LOOPS = {
  rain: { length: 44.4, gain: 0.9 },
  fire: { length: 28.6635, gain: 1.1 },
  clock: { length: 8, gain: 0.55 },
  sea: { length: 42, gain: 0.8 },
  breeze: { length: 36, gain: 0.8 },
  crickets: { length: 10.1, gain: 0.7 },
  brook: { length: 36, gain: 0.8 },
  leaves: { length: 38, gain: 0.8 },
  wind: { length: 46, gain: 0.8 },
  chimes: { length: 58, gain: 0.7 },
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
/** The same for tea.mp3. */
const TEA = { sip: [[0, 3.6]], pour: [[3.8, 5]] };
/** The bell on the summit, how long it takes to come back from the mountains and die away, and how long the beam takes to reach it. */
const BELL = [0, 15.5], REACHED = 0.8;
export type Deed = keyof typeof PAGES | 'turn' | keyof typeof TEA | 'bell';
/** The same for single waves in waves.mp3, and for the calls in gulls.mp3 and birds.mp3: the owls' come last. */
const WAVES = [[0, 7.4], [7.7, 7], [15, 6.6], [21.9, 6.4]];
const CALLS = [[0, 5.49], [5.69, 6.42], [12.32, 3.16], [15.67, 3.05], [18.92, 2.73]];
const SONGS = [[0, 5.45], [5.65, 2.7], [8.55, 4.7], [13.45, 4.8], [18.45, 2.02], [20.67, 2.27]];
const OWLS = [[23.14, 6.65], [29.99, 2.3]];
/** How far into its recording a wave falls. */
const FALL = 1.1;
export interface Breaker { after: number; size: number; side: number }

type File = Loop | 'pages' | 'tea' | 'waves' | 'gulls' | 'birds' | 'bell';
/** What has to be fetched for a sound. Gulls sleep at night, and crickets sing; in the woods an owl calls. */
const filesFor = (sound: Sound, night: boolean): File[] => {
  if (sound === 'waves') return ['sea', 'waves'];
  if (sound === 'gulls' && night) return ['crickets'];
  if (sound === 'birds' && night) return ['crickets', 'birds'];
  // The same wind goes through every wood.
  if (sound === 'pines') return ['leaves'];
  // Who wants to hear the pages hears the cup and the bell as well.
  if (sound === 'pages') return ['pages', 'tea', 'bell'];
  return [sound];
};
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
  private night = false;

  /** `base`: the folder with the recordings. */
  constructor(private readonly base: string) {
    document.addEventListener('visibilitychange', () => this.rest());
  }

  /** Let these be heard, and nothing else. False if one of them could not be loaded. */
  async play(what: readonly Sound[], volume: number, night = false): Promise<boolean> {
    const sounds = what.flatMap((sound) => filesFor(sound, night));
    this.wanted = sounds;
    this.night = night;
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
    if (sounds.includes('gulls') || sounds.includes('birds')) this.calling = window.setTimeout(() => this.call(), 1200 + Math.random() * 3000);
    // Tea is only had in the woods, and there is but one bell: those files can wait until then.
    const loaded = await Promise.allSettled(sounds.filter((sound) => sound !== 'tea' && sound !== 'bell').map(async (sound) => {
      const buffer = await this.load(sound);
      if (isLoop(sound) && this.wanted.includes(sound) && !this.playing.has(sound)) this.begin(sound, buffer);
    }));
    return loaded.every((l) => l.status === 'fulfilled');
  }

  /** Something was done with a book, with the tea or the bell. */
  hear(deed: Deed): void {
    if (deed === 'sip' || deed === 'pour') this.once('tea', TEA[deed][0], 0, 1, 0.25, 0);
    else if (deed === 'bell') this.once('bell', BELL, REACHED, 1, 0.2, 0.01);
    // A single leaf is turned more quietly than a book is opened.
    else if (deed === 'turn') this.once('pages', any(PAGES.open), 0, 0.6);
    else this.once('pages', any(PAGES[deed]));
  }

  /** Waves are about to break. */
  waves(all: Breaker[]): void {
    for (const { after, size, side } of all) this.once('waves', any(WAVES), Math.max(0, after - FALL), size, side);
  }

  /** A bird calls, now here, now there; and then another. At night there are few. */
  private call(): void {
    const { night } = this;
    if (this.wanted.includes('gulls')) this.once('gulls', any(CALLS), 0, 0.35 + Math.random() * 0.65, Math.random() * 1.6 - 0.8);
    else this.once('birds', any(night ? OWLS : SONGS), 0, 0.3 + Math.random() * 0.7, Math.random() * 1.7 - 0.85);
    const pause = !this.wanted.includes('birds') ? 7000 + Math.random() * 24_000 : night ? 20_000 + Math.random() * 45_000 : 3500 + Math.random() * 13_000;
    this.calling = window.setTimeout(() => this.call(), pause);
  }

  /** Play a part of a file once: where it begins and how long it is, in how many seconds, how loud, from which side, and how much its pitch may vary. */
  private once(file: File, [at, length]: number[], after = 0, loud = 1, side = 0, varied = 0.12): void {
    const { context, master } = this;
    if (!context || !master || context.state !== 'running' || !this.wanted.includes(file)) return;
    const due = context.currentTime + after;
    void this.load(file).then((buffer) => {
      const source = context.createBufferSource();
      const gain = context.createGain();
      const pan = context.createStereoPanner();
      source.buffer = buffer;
      source.playbackRate.value = 1 + (Math.random() - 0.5) * varied;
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
