import type { SoundCue } from '../../game/audio/soundCues';
import type { PastimeEvent } from '../../game/pastimes/Pastime';
import type { PastimeId } from '../../data/pastimes';

interface Noise {
  readonly cue: SoundCue;
  readonly gain?: number;
  readonly rate?: number;
}

/**
 * What is heard of the things in the player's hands, and of a pig in their arms. Grain, bran, water,
 * lather and mud are heard by themselves as they fly (`StuffSounds`), and animals have their voices.
 */
const NOISES: Partial<Record<PastimeEvent, readonly Noise[]>> = {
  uncage: [
    { cue: 'creak', gain: 0.55, rate: 1.25 },
    { cue: 'step-wood', gain: 0.5, rate: 1.35 },
  ],
  strew: [],
  ladle: [{ cue: 'bucket', gain: 0.9 }],
  bran: [{ cue: 'bucket', gain: 0.6, rate: 0.8 }],
  egg: [{ cue: 'egg' }],
  scrub: [],
  scratch: [{ cue: 'scrub', gain: 0.6, rate: 1.35 }],
  shakeOff: [
    { cue: 'flap', gain: 0.8, rate: 2.1 },
    { cue: 'splash', gain: 0.5, rate: 1.3 },
  ],
  // The gate of the sty gives.
  breakOut: [
    { cue: 'step-wood', rate: 0.75 },
    { cue: 'slap', gain: 0.7, rate: 0.6 },
  ],
  lunge: [{ cue: 'whoosh', gain: 0.6, rate: 0.8 }],
  slip: [{ cue: 'slap', gain: 0.8, rate: 0.75 }],
  hold: [
    { cue: 'land', gain: 0.6, rate: 1.1 },
    { cue: 'rustle', gain: 0.7, rate: 1.2 },
  ],
  penned: [
    { cue: 'step-wood', gain: 0.9, rate: 0.8 },
    { cue: 'chime', gain: 0.7 },
  ],
};
const OURS: ReadonlySet<PastimeId> = new Set(['stock-shop', 'yard', 'flock', 'runaway']);

/** The noises that go with something about the animals; null for what sounds as it does elsewhere. */
export function yardNoises(event: PastimeEvent, id: PastimeId): readonly Noise[] | null {
  if (!OURS.has(id)) return null;
  // All of them home for the night: that is worth a cheer, as is a pig that is back.
  if (event === 'done' && id === 'flock') return NOISES.penned ?? null;
  return NOISES[event] ?? null;
}
