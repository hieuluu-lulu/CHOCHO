import type { SoundCue } from '../../audio/soundCues';
import type { Spot } from '../../navigation/Spot';
import type { StuffId } from './Scatter';

interface Noise {
  readonly cue: SoundCue;
  readonly gain: number;
  /** While it goes on it is heard again every so many seconds. */
  readonly every: number;
}

/** What each of them sounds like as it falls, runs or is rubbed on. */
const NOISES: Readonly<Record<StuffId, Noise>> = {
  grain: { cue: 'grain', gain: 0.9, every: 0.12 },
  bran: { cue: 'slop', gain: 0.8, every: 0.36 },
  water: { cue: 'trickle', gain: 0.9, every: 0.3 },
  lather: { cue: 'scrub', gain: 0.8, every: 0.36 },
  mud: { cue: 'squelch', gain: 1, every: 0.4 },
  straw: { cue: 'rustle', gain: 0.55, every: 0.62 },
  down: { cue: 'flutter', gain: 0.4, every: 0.5 },
  dust: { cue: 'rustle', gain: 0.3, every: 0.7 },
};

/**
 * What flies about while somebody looks after animals is heard where it does, whoever it is: friends
 * tell of their gestures, and not of their noises. Of each kind a noise at a time.
 */
export class StuffSounds {
  readonly #hear: (cue: SoundCue, spot: Spot, gain?: number) => void;
  readonly #quiet = new Map<StuffId, number>();
  #time = 0;

  constructor(hear: (cue: SoundCue, spot: Spot, gain?: number) => void) {
    this.#hear = hear;
  }

  step(dt: number): void {
    this.#time += dt;
  }

  /** Some of it has just been thrown there. */
  flies(what: StuffId, from: Spot): void {
    if ((this.#quiet.get(what) ?? 0) > this.#time) return;
    const { cue, gain, every } = NOISES[what];
    this.#quiet.set(what, this.#time + every);
    this.#hear(cue, from, gain);
  }
}
