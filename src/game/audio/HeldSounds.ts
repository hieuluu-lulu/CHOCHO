import type { AudioEngine, AudioNodeLike, BufferLike, GainLike, PannerLike } from './audioEngine';

/** How loud a held sound is wanted right now, and on which side. */
export interface Hold {
  /** From 0 to 1, against the loudness of the recording. */
  readonly gain: number;
  /** Left and right, from -1 to 1. */
  readonly pan: number;
  /** How far into it whoever hears it should be, in seconds; from its start if left out. */
  readonly from?: number | undefined;
  /** It is a tune of its own, which does not go together with another. */
  readonly solo?: boolean | undefined;
}

interface Held {
  readonly source: ReturnType<AudioEngine['createBufferSource']>;
  readonly gain: GainLike;
  readonly panner: PannerLike;
  /** When its first sample sounded, or would have. */
  begun: number;
  /** What was asked for last, and when. */
  wanted: number;
  askedAt: number;
  solo: boolean;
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
  /** Asked for again after a pause and off by more than this, it begins anew where it belongs. */
  astray: 0.06,
} as const;

/**
 * Recordings that go round and round for as long as somebody asks for them, a few times a second,
 * each time with how loud and on which side: a monk who chants while one walks up to him. Whoever
 * stops asking need not say so: the sound fades by itself. What others keep time to, like a tune
 * that people dance to, is asked for with where it should be.
 */
export class HeldSounds {
  readonly #held = new Map<string, Held>();

  /** How present the loudest of those is that want to be heard by themselves, from 0 to 1. */
  get presence(): number {
    let most = 0;
    for (const { wanted, solo } of this.#held.values()) if (solo) most = Math.max(most, wanted);
    return most;
  }

  /** How loud one of them is wanted right now, from 0 to 1. */
  wanted(name: string): number {
    return this.#held.get(name)?.wanted ?? 0;
  }

  /** Asks for a recording, which plays at `level` when it is as loud as it gets. */
  ask(
    name: string,
    recording: { readonly buffer: BufferLike; readonly level: number },
    engine: AudioEngine,
    out: AudioNodeLike,
    { gain, pan, from, solo = false }: Hold,
  ): void {
    const now = engine.currentTime;
    let held = this.#held.get(name);
    if (held?.wanted === 0 && isAstray(held, recording.buffer, now, from)) {
      held.source.stop();
      held = undefined;
    }
    if (!held) {
      held = start(recording.buffer, engine, out, now, from);
      this.#held.set(name, held);
    }
    held.wanted = Math.min(Math.max(gain, 0), 1);
    held.askedAt = now;
    held.solo = solo;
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

/** Whether a recording is somewhere else than it should be. */
function isAstray(held: Held, { duration }: BufferLike, now: number, from?: number): boolean {
  if (from === undefined) return false;
  const off = (((now - held.begun - from) % duration) + duration) % duration;
  return Math.min(off, duration - off) > HOLDING.astray;
}

/** Sets a recording going, unheard yet. */
function start(
  buffer: BufferLike,
  engine: AudioEngine,
  out: AudioNodeLike,
  now: number,
  from = 0,
): Held {
  const source = engine.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  const [gain, panner] = [engine.createGain(), engine.createStereoPanner()];
  gain.gain.value = 0;
  source.connect(gain);
  gain.connect(panner);
  panner.connect(out);
  source.start(now, from % buffer.duration);
  return { source, gain, panner, begun: now - from, wanted: 0, askedAt: now, solo: false };
}
