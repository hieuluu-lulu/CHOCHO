import type { AudioEngine, AudioNodeLike, BufferLike, GainLike, PannerLike } from './audioEngine';

/** How loud a held sound is wanted right now, and on which side. */
export interface Hold {
  /** From 0 to 1, against the loudness of the recording. */
  readonly gain: number;
  /** Left and right, from -1 to 1. */
  readonly pan: number;
}

interface Held {
  readonly source: ReturnType<AudioEngine['createBufferSource']>;
  readonly gain: GainLike;
  readonly panner: PannerLike;
  /** What was asked for last, and when. */
  wanted: number;
  askedAt: number;
}

/** Times in seconds; the glides are time constants. */
const HOLDING = {
  /** How fast it follows whoever listens as they walk and turn. */
  follow: 0.15,
  /** Not asked for again within this, it is no longer wanted, e.g. because the game is paused. */
  patience: 0.5,
  fade: 0.4,
  /** Unwanted for this long it is given up; before that it goes on unheard, not from its start. */
  forget: 20,
} as const;

/**
 * Recordings that go round and round for as long as somebody asks for them, a few times a second,
 * each time with how loud and on which side: a monk who chants while one walks up to him. Whoever
 * stops asking need not say so: the sound fades by itself.
 */
export class HeldSounds {
  readonly #held = new Map<string, Held>();

  /** How present the loudest of them is, from 0 to 1. */
  get presence(): number {
    let most = 0;
    for (const { wanted } of this.#held.values()) most = Math.max(most, wanted);
    return most;
  }

  /** Asks for a recording, which plays at `level` when it is as loud as it gets. */
  ask(
    name: string,
    recording: { readonly buffer: BufferLike; readonly level: number },
    engine: AudioEngine,
    out: AudioNodeLike,
    { gain, pan }: Hold,
  ): void {
    const now = engine.currentTime;
    let held = this.#held.get(name);
    if (!held) {
      held = start(recording.buffer, engine, out, now);
      this.#held.set(name, held);
    }
    held.wanted = Math.min(Math.max(gain, 0), 1);
    held.askedAt = now;
    held.gain.gain.setTargetAtTime(held.wanted * recording.level, now, HOLDING.follow);
    held.panner.pan.setTargetAtTime(Math.min(Math.max(pan, -1), 1), now, HOLDING.follow);
  }

  /** Fades what nobody asks for any more. Call it a few times a second. */
  update(now: number): void {
    for (const [name, held] of this.#held) {
      const unasked = now - held.askedAt;
      if (unasked > HOLDING.patience && held.wanted > 0) {
        held.wanted = 0;
        held.gain.gain.setTargetAtTime(0, now, HOLDING.fade);
      }
      if (unasked > HOLDING.forget) {
        held.source.stop();
        this.#held.delete(name);
      }
    }
  }

  clear(): void {
    this.#held.clear();
  }
}

/** Sets a recording going, unheard yet. */
function start(buffer: BufferLike, engine: AudioEngine, out: AudioNodeLike, now: number): Held {
  const source = engine.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  const [gain, panner] = [engine.createGain(), engine.createStereoPanner()];
  gain.gain.value = 0;
  source.connect(gain);
  gain.connect(panner);
  panner.connect(out);
  source.start(now);
  return { source, gain, panner, wanted: 0, askedAt: now };
}
