import { BARKS, type BarkKind } from '../audio/recordings';
import type { SoundCue } from '../audio/soundCues';
import type { Spot } from '../navigation/Spot';

/** One sound to play: which, on which side, how loud and at which pitch. */
export interface SoundRequest {
  readonly cue: SoundCue;
  /** Left and right, from -1 to 1. */
  readonly pan: number;
  /** How much of its loudness is left, from 0 to 1. */
  readonly gain: number;
  /** Its pitch against the one it is written in. */
  readonly rate: number;
  /** It goes on for as long as it is asked for, a few times a second. */
  readonly held?: boolean;
  /** How far into its recording it is, in seconds, for whoever keeps time to it. */
  readonly from?: number;
}

/** How a sound is varied, and how often it may come. */
export interface SoundChoice {
  readonly gain?: number;
  readonly rate?: number;
  /** Nothing with the same key sounds again within `every` seconds. */
  readonly key?: string;
  readonly every?: number;
  /** A recording that goes on for as long as this is asked for, a few times a second. */
  readonly held?: boolean;
  readonly from?: number;
  /** How far it carries, if not as far as everything else. */
  readonly reach?: { readonly near: number; readonly far: number };
}

/** Who barks: a dog's id and its voice. */
export interface Barker {
  readonly id: string;
  readonly voice: {
    readonly bark: BarkKind;
    readonly pitch: number;
    readonly loudness: number;
  };
}

/** Distances in meters: full loudness within `near`, nothing beyond `far`, full to a side at `side`. */
export const HEARING = { near: 5, far: 42, side: 4, widest: 0.85 } as const;
/** A dog does not bark again sooner than this, whatever asks it to, in seconds. */
const BARK_GAP = 0.3;

/**
 * Decides what is heard of the play: where a sound is against whoever listens, how loud that
 * makes it, which of its variants comes, and whether it comes at all, since nothing may repeat
 * faster than it is told to. It makes no sound itself: it hands requests to a sink. Its chance
 * comes from the random source it is given, so that a seeded one makes every visit sound alike.
 */
export class SoundDirector {
  readonly #sink: (sound: SoundRequest) => void;
  readonly #random: () => number;
  /** When each key may sound again, on the director's own clock. */
  readonly #ready = new Map<string, number>();
  /** The bark each dog gave last, so that it does not give the same one again. */
  readonly #lastBark = new Map<string, number>();
  #time = 0;
  #x = 0;
  #z = 0;
  #yaw = 0;
  #hereX = 0;
  #hereZ = 0;

  constructor(sink: (sound: SoundRequest) => void, random: () => number) {
    this.#sink = sink;
    this.#random = random;
  }

  /**
   * Who listens. The side a sound comes from is told from where the camera is and the way it
   * looks, so that left is left on the screen; how far away it is, from where the player stands
   * (`hereX`, `hereZ`), so that a dog at the player's heels is as loud as a dog gets. Without
   * the second place, both are the first.
   */
  listen(x: number, z: number, yaw: number, hereX = x, hereZ = z): void {
    this.#x = x;
    this.#z = z;
    this.#yaw = yaw;
    this.#hereX = hereX;
    this.#hereZ = hereZ;
  }

  /** One simulation step. */
  step(dt: number): void {
    this.#time += dt;
  }

  /** Something that sounds where the player is: in the middle, as loud as it is. */
  near(cue: SoundCue, choice: SoundChoice = {}): boolean {
    if (!this.#allow(choice)) return false;
    this.#sink({ cue, pan: 0, gain: choice.gain ?? 1, rate: choice.rate ?? 1 });
    return true;
  }

  /** Something that sounds at a place: quieter with distance, and to the side it is on. */
  at(cue: SoundCue, spot: Spot, choice: SoundChoice = {}): boolean {
    const distance = Math.hypot(spot.x - this.#hereX, spot.z - this.#hereZ);
    const { side, widest } = HEARING;
    const { near, far } = choice.reach ?? HEARING;
    if (distance >= far) return false;
    if (!this.#allow(choice)) return false;
    const closeness = 1 - Math.max(distance - near, 0) / (far - near);
    // The way to it from the eye against the way the eye looks: positive is to the left.
    const [dx, dz] = [spot.x - this.#x, spot.z - this.#z];
    const bearing = Math.atan2(-dx, -dz) - this.#yaw;
    const pan = -Math.sin(bearing) * Math.min(Math.hypot(dx, dz) / side, 1) * widest;
    this.#sink({
      cue,
      pan,
      gain: (choice.gain ?? 1) * closeness * closeness,
      rate: choice.rate ?? 1,
      ...(choice.held && { held: true }),
      ...(choice.from !== undefined && { from: choice.from }),
    });
    return true;
  }

  /**
   * A dog barks: one of the barks of its kind, never the one it gave last, at its own pitch
   * with a little chance in it. Returns whether it did; a dog that has only just barked does not.
   */
  bark(dog: Barker, spot: Spot, loudness = 1): boolean {
    const key = `bark:${dog.id}`;
    if (!this.#allow({ key, every: BARK_GAP })) return false;
    const last = this.#lastBark.get(dog.id) ?? -1;
    const barks = BARKS[dog.voice.bark];
    // One of the others: at least a step on from the last, and never all the way round to it.
    const next = (last + 1 + Math.floor(this.#random() * (barks.length - 1))) % barks.length;
    this.#lastBark.set(dog.id, next);
    return this.at(barks[next] ?? barks[0], spot, {
      gain: dog.voice.loudness * loudness,
      rate: dog.voice.pitch * (0.95 + this.#random() * 0.1),
    });
  }

  /**
   * Whether something that may happen only every so often is due; if so, its time starts
   * again. For what goes with a sound without being one, e.g. the dust that paws raise.
   */
  due(key: string, every: number): boolean {
    return this.#allow({ key, every });
  }

  /** A little chance in a pitch, so that the same thing twice is not the same sound twice. */
  vary(spread: number): number {
    return 1 - spread / 2 + this.#random() * spread;
  }

  /** Whether a key's time has come; if so, its next time is set. */
  #allow({ key, every }: SoundChoice): boolean {
    if (key === undefined || every === undefined) return true;
    if ((this.#ready.get(key) ?? -Infinity) > this.#time) return false;
    this.#ready.set(key, this.#time + every);
    return true;
  }
}
